import {check,now,readJSON} from './student-security.js';
import {academyCall} from './academy-portal.js';
const types={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf',txt:'text/plain'};
const keyPattern=/^academy\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/;
const typeFor=name=>types[name.split('.').pop().toLowerCase()];
export async function privateLessonFile(env,key,{publicDownload=false}={}){
 check(keyPattern.test(key||''),'File not found.',404);
 const file=await env.STUDENT_DB.prepare('SELECT * FROM student_files WHERE id=?').bind(key).first();
 check(file&&file.id.startsWith(`academy/${file.account_id}/`),'File not found.',404);
 check(env.STUDENT_PRIVATE_FILES,'Private file storage is unavailable.',503);
 const object=await env.STUDENT_PRIVATE_FILES.get(key);check(object,'File not found.',404);
 const extension={'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf','text/plain':'txt'}[typeFor(file.name)];
 const name=publicDownload?`academy-attachment${extension?'.'+extension:''}`:file.name;
 return new Response(object.body,{headers:{'Content-Type':typeFor(file.name)||'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16))}`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':'sandbox','Referrer-Policy':'no-referrer'}});
}
// Reverse bridge: reviewer is authenticated in Render; no admin credentials or bearer URL in the browser.
export async function reviewerFileService(request,env){
 check(request.method==='POST','Method not allowed.',405);
 const timestamp=request.headers.get('X-Academy-Timestamp')||'',signature=request.headers.get('X-Academy-Signature')||'';
 check(/^\d{13}$/.test(timestamp)&&Math.abs(Date.now()-Number(timestamp))<=60000&&/^[a-f0-9]{64}$/.test(signature),'Invalid service authentication.',401);
 const length=Number(request.headers.get('Content-Length')||0);check(length<=2000,'Request too large.',413);
 const reader=request.body?.getReader();check(reader,'Missing request body.');
 const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000){await reader.cancel();check(false,'Request too large.',413);}chunks.push(value);}
 const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 const raw=new TextDecoder().decode(data);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.ACADEMY_PORTAL_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const bytes=Uint8Array.from(signature.match(/../g),x=>parseInt(x,16));
 check(await crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(`${timestamp}\nPOST\n/api/student/academy-file-service\n${raw}`)),'Invalid service authentication.',401);
 let body;try{body=JSON.parse(raw);}catch{check(false,'Invalid request.');}
 check(body.issuer===env.ACADEMY_PORTAL_ISSUER,'Invalid service identity.',401);
 return privateLessonFile(env,body.key);
}
export async function lessonAccount(request,env,a,action){
 const db=env.STUDENT_DB,method=request.method,url=new URL(request.url);
 if(action==='lesson-progress'&&method==='GET')return academyCall(env,a.id,action);
 if(action==='lesson-file'&&method==='GET'){
  const data=await academyCall(env,a.id,action,{review_id:url.searchParams.get('review_id')});
  check(data.private_file_key?.startsWith(`academy/${a.id}/`),'File not found.',404);
  return privateLessonFile(env,data.private_file_key);
 }
 if(action==='lesson-upload'&&method==='POST'){
  await academyCall(env,a.id,'lesson-access',{lesson_key:url.searchParams.get('lesson')});
  check(env.STUDENT_PRIVATE_FILES,'Private storage is unavailable.',503);
  const count=await db.prepare('SELECT COUNT(*) AS n FROM student_files WHERE account_id=?').bind(a.id).first();check(count.n<100,'Attachment limit reached. Contact staff.',413);
  const length=Number(request.headers.get('Content-Length'));check(length>0&&length<=2*1024*1024+10000,'Use a file up to 2 MB.',413);
  const form=await request.formData(),file=form.get('file');check(file&&typeof file!=='string'&&file.size>0&&file.size<=2*1024*1024,'Use a file up to 2 MB.',413);
  const type=typeFor(file.name);check(type,'Use JPG, PNG, PDF or TXT.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const valid=type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
   type==='image/png'?[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v):
   type==='application/pdf'?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':!bytes.includes(0);
  check(valid,'The file contents do not match its format.');
  if(type==='text/plain'){try{new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{check(false,'Use a UTF-8 text file.');}}
  const name=file.name.replace(/[\x00-\x1f\x7f/\\]/g,'');check(name.length>0&&name.length<=180,'Use a shorter filename.');
  const id=`academy/${a.id}/${crypto.randomUUID()}`;
  await env.STUDENT_PRIVATE_FILES.put(id,bytes,{httpMetadata:{contentType:type}});
  try{await db.prepare('INSERT INTO student_files(id,account_id,name,size,created_at) VALUES(?,?,?,?,?)').bind(id,a.id,name,file.size,now()).run();}
  catch(e){await env.STUDENT_PRIVATE_FILES.delete(id);throw e;}
  return {ok:true,id,name};
 }
 if(action==='lesson-submit'&&method==='POST'){
  const b=await readJSON(request,50000);let file=null;
  if(b.file_id){
   check(typeof b.file_id==='string'&&b.file_id.startsWith(`academy/${a.id}/`)&&keyPattern.test(b.file_id),'Attachment not found.',404);
   const f=await db.prepare('SELECT * FROM student_files WHERE id=? AND account_id=?').bind(b.file_id,a.id).first();check(f,'Attachment not found.',404);
   check(env.STUDENT_PRIVATE_FILES,'Private storage is unavailable.',503);
   check(await env.STUDENT_PRIVATE_FILES.get(f.id),'Attachment is unavailable. Upload it again.',409);
   file={key:f.id,name:f.name,size:f.size,type:typeFor(f.name)};
  }
  return academyCall(env,a.id,action,{request_id:b.request_id,lesson_key:b.lesson_key,reflection:b.reflection,publish:b.publish,publicConsent:b.publicConsent,file});
 }
 if(action==='lesson-visibility'&&method==='POST'){
  const b=await readJSON(request,2000);return academyCall(env,a.id,action,{review_id:b.review_id,publish:b.publish,publicConsent:b.publicConsent});
 }
 check(false,'Unknown lesson operation.',404);
}
