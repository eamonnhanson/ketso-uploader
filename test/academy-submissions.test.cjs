const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const {createHash,createHmac}=require('node:crypto');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const secret='synthetic-academy-secret-0000000000000000000000';
const digest=s=>createHash('sha256').update(s).digest('hex');
async function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync(path.join(__dirname,'../docs/sql/001_student_workspace.sql'),'utf8'));
 for(const [id,token]of [[A,'alice'],[B,'bob']]){
  sqlite.prepare('INSERT INTO student_accounts(id,email,name,password_hash,salt,verified,created_at) VALUES(?,?,?,?,?,1,0)').run(id,id+'@example.invalid','Synthetic','hash','salt');
  sqlite.prepare('INSERT INTO student_sessions(hash,account_id,password_version,expires) VALUES(?,?,0,?)').run(digest(token),id,Math.floor(Date.now()/1000)+3600);
 }
 const db={prepare(sql){let values=[];return{bind(...v){values=v;return this;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},async run(){return sqlite.prepare(sql).run(...values);}};}};
 const objects=new Map(),calls=[],gets=[];let failMetadata=false,publish=false,allow=true;
 const wrapped={prepare(sql){if(failMetadata&&sql.startsWith('INSERT INTO student_files'))throw Error('synthetic metadata failure');return db.prepare(sql);}};
 const env={STUDENT_DB:wrapped,ACADEMY_PORTAL_ENABLED:'true',ACADEMY_PORTAL_SECRET:secret,ACADEMY_PORTAL_ISSUER:'test',STUDENT_PRIVATE_FILES:{async put(id,bytes){objects.set(id,bytes);},async get(id){gets.push(id);return objects.has(id)?{body:objects.get(id)}:null;},async delete(id){objects.delete(id);}}};
 const {onRequest}=await import('../functions/api/student/[[path]].js');
 const previous=global.fetch;
 global.fetch=async(url,options)=>{
  assert.match(String(url),/^https:\/\/ptb-tree-map.onrender.com\/api\/academy-portal\//);const action=String(url).split('/').pop(),b=JSON.parse(options.body);calls.push({action,b});
  assert.equal(options.headers['X-Academy-Signature'],createHmac('sha256',secret).update(`${options.headers['X-Academy-Timestamp']}\nPOST\n/api/academy-portal/${action}\n${options.body}`).digest('hex'));
  if(!allow)return Response.json({error:'not enrolled'},{status:403});
  if(action==='public-lesson-file')return Response.json(publish?{private_file_key:[...objects.keys()][0]}:{error:'private'},{status:publish?200:404});
  if(action==='lesson-file')return Response.json(b.subject===A?{private_file_key:[...objects.keys()][0]}:{error:'not owned'},{status:b.subject===A?200:404});
  return Response.json({ok:true,id:'17',lessons:[]});
 };
 async function call(route,{token='alice',body,method=body?'POST':'GET',headers={},origin='https://ketso.test'}={}){
  const h={Origin:origin,...headers};if(token)h.Cookie='__Host-ketso_student='+token;
  let raw=body;
  if(body instanceof FormData){const r=new Request('https://ketso.test',{method:'POST',body});raw=await r.arrayBuffer();h['Content-Type']=r.headers.get('Content-Type');h['Content-Length']=String(raw.byteLength);}
  else if(body!==undefined&&typeof body!=='string'){raw=JSON.stringify(body);h['Content-Type']='application/json';}
  return onRequest({env,request:new Request('https://ketso.test/api/student/'+route,{method,headers:h,body:raw}),waitUntil(){assert.fail('no email or AI');}});
 }
 function upload(token='alice',data=Uint8Array.from([137,80,78,71,13,10,26,10]),name='tree.png'){
  const body=new FormData();body.append('file',new Blob([data]),name);return call('portal/lesson-upload?lesson=lesson_3_tree_health',{token,body});
 }
 return {env,sqlite,calls,objects,gets,call,upload,setFail(v){failMetadata=v;},setPublic(v){publish=v;},setAllowed(v){allow=v;},close(){global.fetch=previous;sqlite.close();}};
}
test('verified session, same origin and enrolment deny uploads before private writes',async()=>{
 const p=await fixture();try{
  assert.equal((await p.upload(null)).status,401);assert.equal(p.objects.size,0);
  p.sqlite.prepare('UPDATE student_sessions SET expires=0 WHERE account_id=?').run(B);
  assert.equal((await p.call('portal/lesson-progress',{token:'bob'})).status,401);
  p.sqlite.prepare('UPDATE student_accounts SET verified=0 WHERE id=?').run(A);
  assert.equal((await p.upload()).status,401);p.sqlite.prepare('UPDATE student_accounts SET verified=1 WHERE id=?').run(A);
  assert.equal((await p.call('portal/lesson-submit',{body:{},origin:'https://evil.test'})).status,403);
  p.setAllowed(false);assert.equal((await p.upload()).status,403);assert.equal(p.objects.size,0);
  assert.equal(p.sqlite.prepare('SELECT count(*) n FROM student_files').get().n,0);
 }finally{p.close();}
});
test('file limits, signatures, metadata failure cleanup and private workspace separation',async()=>{
 const p=await fixture();try{
  assert.equal((await p.upload('alice','fake','image.png')).status,400);
  assert.equal((await p.upload('alice','text','script.html')).status,400);
  assert.equal((await p.upload('alice',new Uint8Array(2*1024*1024+1),'large.txt')).status,413);
  p.setFail(true);assert.equal((await p.upload()).status,503);assert.equal(p.objects.size,0);p.setFail(false);
  const r=await p.upload();assert.equal(r.status,200,await r.clone().text());const f=await r.json();assert.ok(f.id.startsWith('academy/'+A+'/'));
  const me=await p.call('me');assert.equal((await me.json()).files.length,0);
  assert.equal((await p.call('files/'+encodeURIComponent(f.id),{token:'bob'})).status,404);
  assert.equal((await p.call('files/'+f.id,{token:null})).status,404);
  const draft={revision:0,content:{text:'public copy',files:[f.id]}};
  assert.equal((await p.call('drafts/report',{body:draft,method:'PUT'})).status,400);
 }finally{p.close();}
});
test('submission resolves file ownership and whitelists session-derived fields; downloads respect withdrawal',async()=>{
 const p=await fixture();try{
  const f=await (await p.upload()).json();
  const body={request_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',lesson_key:'lesson_3_tree_health',reflection:'Synthetic reflection',publish:false,file_id:f.id,subject:B,academy_student_id:2,course_key:'other',points:99,public_gallery_status:'public'};
  const before=p.calls.length;assert.equal((await p.call('portal/lesson-submit',{token:'bob',body})).status,404);assert.equal(p.calls.length,before);
  assert.equal((await p.call('portal/lesson-submit',{body})).status,200);
  const sent=p.calls.at(-1).b;assert.equal(sent.subject,A);assert.equal(sent.file.key,f.id);assert.equal(sent.academy_student_id,undefined);assert.equal(sent.points,undefined);assert.equal(sent.course_key,undefined);assert.equal(sent.publish,false);
  assert.equal((await p.call('portal/lesson-file?review_id=17',{token:'bob'})).status,404);
  assert.equal((await p.call('portal/lesson-file?review_id=17')).status,200);
  const first=await p.call('academy-public-file/17',{token:null});assert.equal(first.status,404);
  p.setPublic(true);const publicFile=await p.call('academy-public-file/17',{token:null});assert.equal(publicFile.status,200);assert.equal(publicFile.headers.get('Cache-Control'),'no-store');assert.equal(publicFile.headers.get('Content-Security-Policy'),'sandbox');assert.match(publicFile.headers.get('Content-Disposition'),/^attachment/);assert.match(publicFile.headers.get('Content-Disposition'),/academy-attachment.png/);assert.doesNotMatch(publicFile.headers.get('Content-Disposition'),/tree.png/);
  p.setPublic(false);assert.equal((await p.call('academy-public-file/17',{token:null})).status,404);
  assert.equal((await p.call('portal/lesson-file?review_id=17')).status,200);
  p.setPublic(true);p.setAllowed(false);const beforeGets=p.gets.length;
  assert.equal((await p.call('academy-public-file/17',{token:null})).status,403);assert.equal(p.gets.length,beforeGets);
 }finally{p.close();}
});
test('reverse reviewer bridge denies unsigned, tampered, stale and wrong-issuer requests before reading R2',async()=>{
 const p=await fixture();try{
  const f=await (await p.upload()).json();p.gets.length=0;
  const raw=JSON.stringify({issuer:'test',key:f.id}),timestamp=String(Date.now()),sign=(raw,t=timestamp)=>createHmac('sha256',secret).update(`${t}\nPOST\n/api/student/academy-file-service\n${raw}`).digest('hex');
  const signed=(body=raw,t=timestamp,sig=sign(body,t))=>p.call('academy-file-service',{token:null,body,headers:{'Content-Type':'application/json','X-Academy-Timestamp':t,'X-Academy-Signature':sig},origin:''});
  assert.equal((await p.call('academy-file-service',{token:null,body:{key:f.id}})).status,401);
  assert.equal((await signed(raw+' ',timestamp,sign(raw))).status,401);
  assert.equal((await signed(raw,String(Date.now()-61000))).status,401);
  assert.equal((await signed(JSON.stringify({issuer:'wrong',key:f.id}))).status,401);
  assert.equal(p.gets.length,0);
  assert.equal((await signed()).status,200);
  p.env.ACADEMY_PORTAL_ENABLED='false';assert.equal((await signed()).status,503);
 }finally{p.close();}
});

test('anonymous legacy search cannot proxy contacts or credentials',async()=>{
 const {onRequestGet}=await import('../functions/api/academy-student-search.js');
 const prior=global.fetch;global.fetch=()=>assert.fail('search must not contact legacy backend');
 try{const r=await onRequestGet({request:new Request('https://ketso.test/api/academy-student-search?q=Synthetic')});assert.equal(r.status,410);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.match((await r.json()).error,/personal course link/);}finally{global.fetch=prior;}
});
test('workspace public file and staff access require a submission owned by the file owner',async()=>{
 const p=await fixture();try{
  const id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';p.objects.set(id,new Uint8Array([1]));
  p.sqlite.prepare('INSERT INTO student_files VALUES(?,?,?,?,?)').run(id,A,'private-name.txt',1,0);
  p.sqlite.prepare('INSERT INTO student_submissions(id,account_id,area,content,public,created_at) VALUES(?,?,?,?,1,0)').run('synthetic',B,'question',JSON.stringify({text:'Synthetic',files:[id],answers:[]}));
  assert.equal((await p.call('files/'+id,{token:null})).status,401);
  assert.equal((await p.call('files/'+id,{token:'bob'})).status,404);
  assert.equal((await p.call('files/'+id)).status,200);
  const pub=await (await p.call('public/'+B,{token:null})).json();assert.deepEqual(pub.submissions[0].attachments,[]);assert.equal(pub.account.id,undefined);
 }finally{p.close();}
});
