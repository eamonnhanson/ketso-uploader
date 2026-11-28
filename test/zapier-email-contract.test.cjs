const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {stripTypeScriptTypes}=require('node:module');
const {DatabaseSync}=require('node:sqlite');
const workflowPath=path.join(__dirname,'../docs/zapier/student-email-production-v2.ts');
const source=fs.readFileSync(workflowPath,'utf8');
// Only the SDK transport and durable journal are mocked. Requests run through the
// actual Pages handler and D1 SQL; no network, Zapier account or real email is used.
// z.unknown fields have no validation of their own; exact input checks live in workflow code.
const z={unknown:()=>({optional(){return this;}}),object:()=>({passthrough:()=>({parse:x=>x})})};
function load(sdk){
 const js=stripTypeScriptTypes(source).replace(/^import .*;\n/gm,'').replace('export default defineDurable','return defineDurable');
 return new Function('createZapierSdk','defineDurable','z',js)(options=>{assert.equal(options.maxNetworkRetries,0);return sdk;},v=>v,z);
}
function journal({loseResult=false}={}){
 const saved=new Map(),steps=[];
 return {saved,steps,async step(arg,fn){
  const spec=typeof arg==='string'?{name:arg,run:fn}:arg;steps.push({name:spec.name,maxAttempts:spec.maxAttempts});
  if(saved.has(spec.name))return structuredClone(saved.get(spec.name));
  const value=await spec.run();
  if(loseResult&&spec.name==='send-zoho-mail'){loseResult=false;throw Error('simulated lost checkpoint');}
  saved.set(spec.name,structuredClone(value));return value;
 }};
}
async function fixture({eligible=true,purpose='verify'}={}){
 const sql=new DatabaseSync(':memory:');
 for(const name of ['001_student_workspace.sql','002_student_email_outbox.sql'])sql.exec(fs.readFileSync(path.join(__dirname,'../docs/sql',name),'utf8'));
 const db={prepare(query){let args=[];return {bind(...a){args=a;return this;},async first(){return sql.prepare(query).get(...args)||null;},async run(){return sql.prepare(query).run(...args);}};},async batch(statements){sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const env={STUDENT_DB:db,STUDENT_EMAIL_ENABLED:'true',STUDENT_EMAIL_ORIGIN:'https://ketso-uploader.pages.dev',STUDENT_ZAPIER_HOOK_URL:'https://hooks.zapier.com/hooks/catch/synthetic-only/',STUDENT_EMAIL_CALLBACK_SECRET:'synthetic-only-callback-credential-000000000000000',STUDENT_EMAIL_ENCRYPTION_KEY:Buffer.alloc(32,3).toString('base64'),STUDENT_EMAIL_SIGNING_KEY:Buffer.alloc(32,5).toString('base64')};
 const account={id:crypto.randomUUID(),email:'synthetic@example.invalid'};
 if(eligible)sql.prepare('INSERT INTO student_accounts(id,email,name,password_hash,salt,verified,created_at) VALUES (?,?,?,?,?,?,?)').run(account.id,account.email,'Synthetic','unused','unused',purpose==='reset'?1:0,1);
 const {queueEmail,dispatchEmail}=await import('../functions/_shared/student-email.js');
 const {onRequest}=await import('../functions/api/student/[[path]].js');
 const queued=await queueEmail(env,eligible?account:null,purpose);let input;
 const previous=global.fetch;global.fetch=async(url,options)=>{assert.equal(url,env.STUDENT_ZAPIER_HOOK_URL);input=JSON.parse(options.body);return Response.json({});};
 try{await dispatchEmail(env,queued.id);}finally{global.fetch=previous;}
 const calls=[],state={sendResult:{data:{messageId:'synthetic-zoho-id'}},authStatus:0,badPermit:null,callbackFailures:0,sendFailure:false,authLost:false,credential:true};
 const sdk={async fetch(url,options){
  assert.equal(options.connection,'production_callback_auth');assert.equal(options.redirect,'manual');assert.equal(options.method,'POST');assert.equal(options.headers.Authorization,undefined);
  assert.ok(['https://ketso-uploader.pages.dev/api/student/email/authorize','https://ketso-uploader.pages.dev/api/student/email/callback'].includes(url));
  calls.push({url,options});const auth=url.endsWith('/authorize');
  if(auth){assert.equal(options.idempotencyKey,undefined);assert.deepEqual(JSON.parse(options.body),input);if(state.authStatus)return Response.json({}, {status:state.authStatus});}
  else if(state.callbackFailures-->0)return Response.json({}, {status:503});
  const headers={...options.headers,...(state.credential?{Authorization:'Bearer '+env.STUDENT_EMAIL_CALLBACK_SECRET}:{})};
  const result=await onRequest({env,request:new Request(url,{...options,headers}),waitUntil(){assert.fail('Unexpected async work');}});
  if(auth&&state.authLost)throw Error('simulated authorization response loss');
  return auth&&state.badPermit?Response.json(state.badPermit):result;
 },async runAction(options){calls.push({action:options});if(state.sendFailure)throw Error('private provider detail');return state.sendResult;}};
 return {sql,env,input,calls,state,workflow:load(sdk),journal:journal(),close:()=>sql.close()};
}
const sends=f=>f.calls.filter(c=>c.action),callbacks=f=>f.calls.filter(c=>c.url?.endsWith('/callback')),authorizations=f=>f.calls.filter(c=>c.url?.endsWith('/authorize'));

test('complete production workflow preserves Zoho settings and signed authorize/send/callback ordering',async()=>{
 for(const purpose of ['verify','reset']){
  const f=await fixture({purpose});try{
   const result=await f.workflow.run(f.journal,f.input);
   assert.equal(result.path,'sent');assert.equal(f.calls[0].url.endsWith('/authorize'),true);assert.equal(f.calls[1].action.connection,'zoho_mail');assert.equal(f.calls[2].url.endsWith('/callback'),true);
   assert.deepEqual(sends(f)[0].action,{app:'zoho-mail',action:'sendMail',actionType:'write',connection:'zoho_mail',inputs:{toAddress:[f.input.to],fromAddress:'Info Plant N Boom<info@planteenboom.nu>',subject:f.input.subject,mailFormat:'plaintext',content:f.input.text}});
   assert.equal(f.journal.steps[0].maxAttempts,1);assert.equal(f.sql.prepare('SELECT status FROM student_email_outbox').get().status,'sent');
   assert.deepEqual(JSON.parse(callbacks(f)[0].options.body),{request_id:f.input.request_id,attempt_id:f.input.attempt_id,status:'sent',provider_message_id:'synthetic-zoho-id'});
  }finally{f.close();}
 }
});
test('skipped requests require signed authorization and never reach Zoho',async()=>{
 const f=await fixture({eligible:false});try{assert.equal((await f.workflow.run(f.journal,f.input)).path,'skipped');assert.equal(sends(f).length,0);assert.equal(authorizations(f).length,1);assert.equal(callbacks(f).length,1);assert.equal(f.sql.prepare('SELECT status FROM student_email_outbox').get().status,'skipped');}finally{f.close();}
});
test('missing credentials, invalid signature, changed text, disabled gate and replay prevent both downstream actions',async()=>{
 for(const change of [f=>{f.state.credential=false;},f=>{f.input.signature='0'.repeat(64);},f=>{f.input.text+='changed';},f=>{f.env.STUDENT_EMAIL_ENABLED='false';}]){
  const f=await fixture();try{change(f);await assert.rejects(()=>f.workflow.run(f.journal,f.input));assert.equal(sends(f).length,0);assert.equal(callbacks(f).length,0);}finally{f.close();}
 }
 const f=await fixture();try{await f.workflow.run(f.journal,f.input);await assert.rejects(()=>f.workflow.run(journal(),f.input),/409/);assert.equal(sends(f).length,1);assert.equal(callbacks(f).length,1);}finally{f.close();}
});
test('malformed or expired envelopes stop before authorization, email and callback',async()=>{
 for(const change of [p=>delete p.signature,p=>{p.version=1;},p=>{p.eligible='true';},p=>{p.callback_url='https://wrong.invalid';},p=>{p.expires_at=1;p.authorization_expires_at=1;},p=>{p.authorization_expires_at=1;},p=>{p.to='a@example.invalid,b@example.invalid';},p=>{p.subject='injected\nheader';},p=>{p.unexpected=true;}]){
  const f=await fixture();try{change(f.input);await assert.rejects(()=>f.workflow.run(f.journal,f.input));assert.equal(f.calls.length,0);}finally{f.close();}
 }
});
test('HTTP redirects, wrong permit and authorization response loss fail closed',async()=>{
 for(const status of [301,302,307,308,401,409,410,503]){const f=await fixture();try{f.state.authStatus=status;await assert.rejects(()=>f.workflow.run(f.journal,f.input));assert.equal(sends(f).length,0);assert.equal(callbacks(f).length,0);}finally{f.close();}}
 for(const change of [f=>{f.state.badPermit={authorized:true,request_id:f.input.request_id,attempt_id:f.input.attempt_id,action:'skip'};},f=>{f.state.authLost=true;}]){
  const f=await fixture();try{change(f);await assert.rejects(()=>f.workflow.run(f.journal,f.input));assert.equal(sends(f).length,0);assert.equal(callbacks(f).length,0);
   f.state.badPermit=null;f.state.authLost=false;await assert.rejects(()=>f.workflow.run(journal(),f.input),/409/);
  }finally{f.close();}
 }
});
test('durable completed-send replay retries callback only, even after authorization expiry',async()=>{
 const f=await fixture();try{
  f.state.callbackFailures=1;await assert.rejects(()=>f.workflow.run(f.journal,f.input),/503/);
  const original=Date.now;Date.now=()=> (f.input.expires_at+1)*1000;
  try{assert.equal((await f.workflow.run(f.journal,f.input)).path,'sent');}finally{Date.now=original;}
  assert.equal(authorizations(f).length,1);assert.equal(sends(f).length,1);assert.equal(callbacks(f).length,2);
 }finally{f.close();}
});
test('lost checkpoint or Zoho transport failure cannot resend on a restarted step',async()=>{
 for(const failure of ['checkpoint','provider']){
  const f=await fixture();try{f.state.sendFailure=failure==='provider';const j=journal({loseResult:failure==='checkpoint'});
   await assert.rejects(()=>f.workflow.run(j,f.input));assert.equal(sends(f).length,1);assert.equal(callbacks(f).length,0);
   await assert.rejects(()=>f.workflow.run(j,f.input),/409/);assert.equal(sends(f).length,1);
  }finally{f.close();}
 }
});
test('message ID extraction preserves wrapper/array/numeric support without generic ID fallback',async()=>{
 for(const [value,want] of [[{results:[{result:{message_id:123}}]},'123'],[{data:{messageId:'unchanged ID'}},'unchanged ID'],[{id:'zap-run-id'},null],[{data:{messageId:''}},null]]){
  const f=await fixture();try{f.state.sendResult=value;if(want){const r=await f.workflow.run(f.journal,f.input);assert.equal(r.provider_message_id,want);}else{await assert.rejects(()=>f.workflow.run(f.journal,f.input),/message ID/);assert.equal(callbacks(f).length,0);await assert.rejects(()=>f.workflow.run(journal(),f.input),/409/);assert.equal(sends(f).length,1);}}finally{f.close();}
 }
});
test('stale pre-authorization durable outcomes cannot post callbacks',async()=>{
 const f=await fixture();try{f.journal.saved.set('send-zoho-mail',{data:{messageId:'v1-untrusted'}});await assert.rejects(()=>f.workflow.run(f.journal,f.input),/Invalid durable/);assert.equal(f.calls.length,0);}finally{f.close();}
});

// Optional extra validation against an independently installed official durable runtime.
// Normal npm test has no dependency on SDK installation or a Zapier account.
if(process.env.KETSO_ZAPIER_DURABLE_MODULE)test('official durable MemoryClient replays callbacks without repeating authorization or Zoho',async()=>{
 const {defineDurable,MemoryClient}=require(process.env.KETSO_ZAPIER_DURABLE_MODULE);
 const f=await fixture();try{
  let time=Date.now();const clock={now:()=>time};const client=new MemoryClient({clock});
  const workflow=defineDurable({name:f.workflow.name,run:f.workflow.run});
  f.state.callbackFailures=1;
  const first=await workflow(f.input,{client,clock,logging:false});
  assert.equal(first.done,false);assert.ok(first.executionId);assert.equal(sends(f).length,1);
  time+=3600000;
  const resumed=await workflow(first.executionId,{client,clock,logging:false});
  assert.equal(resumed.done,true);assert.equal(resumed.result.path,'sent');
  assert.equal(authorizations(f).length,1);assert.equal(sends(f).length,1);assert.equal(callbacks(f).length,2);
  const duplicate=await workflow(f.input,{client,clock,logging:false});
  assert.ok(duplicate.error);assert.equal(sends(f).length,1);
 }finally{f.close();}
});

// Hosted revision 3: static step names and single-attempt delivery branches.
test('hosted draft uses static step names and no unsupported action idempotency key',()=>{
 assert.deepEqual([...source.matchAll(/ctx\.step\(\{\s*name: "([^"]+)",\s*maxAttempts: 1,\s*run: async \(\) => (\w+)\(input\)/g)].map(m=>[m[1],m[2]]),[['send-zoho-mail','authorizeAndSendEmail'],['authorize-skipped-request-v2','authorizeSkippedRequest']]);
 assert.deepEqual([...source.matchAll(/ctx\.step\("([^"]+)", async \(\) => postCallback\(body\)\)/g)].map(m=>m[1]),['post-sent-callback','post-skipped-callback']);
 assert.equal((source.match(/sdk\.runAction\(/g)||[]).length,1);
 // Ignore full-line explanatory comments; the integration test also checks actual SDK arguments.
 assert.doesNotMatch(source.replace(/^\s*\/\/[^\r\n]*/gm,''),/idempotencyKey\s*:/);
});

test('Catch Hook empty querystring is stripped before signed authorization',async()=>{
 for(const eligible of [true,false]){
  const f=await fixture({eligible});try{
   const incoming={...f.input,querystring:{}};
   const result=await f.workflow.run(f.journal,incoming);
   assert.equal(result.path,eligible?'sent':'skipped');
   assert.deepEqual(JSON.parse(authorizations(f)[0].options.body),f.input);
   assert.equal(Object.hasOwn(JSON.parse(authorizations(f)[0].options.body),'querystring'),false);
   assert.deepEqual(incoming.querystring,{});
   assert.equal(sends(f).length,eligible?1:0);
  }finally{f.close();}
 }
});
test('malformed or nonempty Catch Hook metadata fails before any side effect',async()=>{
 for(const querystring of [{a:'b'},[],null,'','x=1',new Date(),42]){
  const f=await fixture();try{
   await assert.rejects(()=>f.workflow.run(f.journal,{...f.input,querystring}),/Invalid trigger metadata/);
   assert.equal(f.calls.length,0);
  }finally{f.close();}
 }
});
test('Catch Hook metadata does not bypass signature or unknown field checks',async()=>{
 for(const extra of [{foo:'unexpected'},{body:{}},{text:'tampered message'}]){
  const f=await fixture();try{
   await assert.rejects(()=>f.workflow.run(f.journal,{...f.input,querystring:{},...extra}));
   assert.equal(sends(f).length,0);assert.equal(callbacks(f).length,0);
  }finally{f.close();}
 }
});
