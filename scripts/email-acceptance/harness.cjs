'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const {stripTypeScriptTypes}=require('node:module');
const STAGING_ORIGIN='https://student-staging.ketso-uploader.pages.dev';
const HOOK='https://hooks.zapier.com/hooks/catch/stage4-simulated-only/';
const SOURCE=fs.readFileSync(path.join(__dirname,'../../docs/zapier/student-email-production-v2.ts'),'utf8');

function loadWorkflow(sdk) {
 // Explicit staging-only adaptation in memory. Never alter/publish production source.
 assert.equal(SOURCE.split('https://ketso-uploader.pages.dev').length-1,3,'Review workflow origin changes before running harness');
 const adapted=SOURCE.replaceAll('https://ketso-uploader.pages.dev',STAGING_ORIGIN)
  .replaceAll('production_callback_auth','stage4_simulated_callback').replaceAll('"zoho_mail"','"stage4_simulated_mail"');
 const js=stripTypeScriptTypes(adapted).replace(/^import .*;\n/gm,'').replace('export default defineDurable','return defineDurable');
 const z={unknown:()=>({optional(){return this;}}),object:()=>({passthrough:()=>({parse:x=>x})})};
 return new Function('createZapierSdk','defineDurable','z',js)(options=>{assert.equal(options.maxNetworkRetries,0);return sdk;},v=>v,z);
}
function journal({loseResult=false}={}) {
 const saved=new Map();
 return {saved,async step(arg,fn){
  const spec=typeof arg==='string'?{name:arg,run:fn}:arg;
  if(typeof arg!=='string')assert.equal(spec.maxAttempts,1);
  if(saved.has(spec.name))return structuredClone(saved.get(spec.name));
  const value=await spec.run();
  if(loseResult&&spec.name==='send-zoho-mail'){loseResult=false;throw Error('Simulated checkpoint loss');}
  saved.set(spec.name,structuredClone(value));return value;
 }};
}
function validateSink(options,input) {
 assert.equal(options.connection,'stage4_simulated_mail');
 assert.equal(options.app,'zoho-mail');assert.equal(options.action,'sendMail');assert.equal(options.actionType,'write');
 assert.match(input.to,/^stage4-[a-f0-9-]+@example\.invalid$/);
 assert.deepEqual(options.inputs,{toAddress:[input.to],fromAddress:'Info Plant N Boom<info@planteenboom.nu>',subject:input.subject,mailFormat:'plaintext',content:input.text});
}

async function runAcceptance(db,{mode='local',onRecord=()=>{}}={}) {
 assert.ok(['local','staging-d1'].includes(mode));
 loadWorkflow({}); // Fail source-adaptation checks before writing any fixture rows.
 const runId=randomUUID(),results=[],records=[];
 let evidence;
 const report={runId,mode,startedAt:new Date().toISOString(),sourceSha256:createHash('sha256').update(SOURCE).digest('hex'),delivery:'simulated; no real mail',results,records};
 const record=value=>{records.push(value);onRecord(report);};
 const {queueEmail,dispatchEmail,emailReceipt,receiptStatus}=await import('../../functions/_shared/student-email.js');
 const {signEmail}=await import('../../functions/_shared/student-email-signature.js');
 const {onRequest}=await import('../../functions/api/student/[[path]].js');
 const {onRequest:middleware}=await import('../../functions/_middleware.js');
 let capture=null;
 const previousFetch=globalThis.fetch;
 // No real hook/provider/Pages/Render request can leave through application fetch.
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,HOOK,'Application network destination denied');assert.ok(capture,'Unexpected dispatch');
  assert.equal(options.method,'POST');assert.equal(options.redirect,'manual');
  capture(JSON.parse(options.body));return Response.json({});
 };
 try {
  async function fixture({eligible=true,purpose='verify'}={}) {
   const account={id:randomUUID(),email:`stage4-${randomUUID()}@example.invalid`};
   record({accountId:eligible?account.id:null,purpose});
   if(eligible)await db.prepare('INSERT INTO student_accounts(id,email,name,password_hash,salt,verified,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(account.id,account.email,`stage4:${runId}`,'stage4-no-login',randomUUID(),purpose==='reset'?1:0,Math.floor(Date.now()/1000)).run();
   // Never read process.env or reuse deployed credentials/flags. These keys are ephemeral.
   const env={STUDENT_DB:db,STUDENT_STAGING:'true',CF_PAGES_BRANCH:'student-staging',STUDENT_STAGING_ORIGIN:STAGING_ORIGIN,
    STUDENT_EMAIL_ENABLED:'true',ACADEMY_PORTAL_ENABLED:'false',STUDENT_EMAIL_ORIGIN:STAGING_ORIGIN,STUDENT_ZAPIER_HOOK_URL:HOOK,
    STUDENT_EMAIL_CALLBACK_SECRET:randomBytes(48).toString('base64'),STUDENT_EMAIL_SIGNING_KEY:randomBytes(32).toString('base64'),STUDENT_EMAIL_ENCRYPTION_KEY:randomBytes(32).toString('base64')};
   const queued=await queueEmail(env,eligible?account:null,purpose);record({outboxId:queued.id});
   let input;capture=value=>{input=value;};
   try{await dispatchEmail(env,queued.id);}finally{capture=null;}
   assert.ok(input,'Dispatch did not produce a synthetic envelope');record({attemptId:input.attempt_id});
   const counts={authorize:0,send:0,callback:0};
   const state={credential:true,authLost:false,sendFailure:false,missingId:false,callbackFailures:0,authStatus:0};
   async function request(route,body,{credential=state.credential}={}) {
    const request=new Request(STAGING_ORIGIN+'/api/student/email/'+route,{method:'POST',headers:{'Content-Type':'application/json',...(credential?{Authorization:'Bearer '+env.STUDENT_EMAIL_CALLBACK_SECRET}:{})},body:JSON.stringify(body)});
    const context={env,request,waitUntil(){throw Error('Unexpected background work');}};
    const response=await middleware({...context,next:()=>onRequest(context)});
    evidence[route==='authorize'?'authorizationStatuses':'callbackStatuses'].push(response.status);
    return response;
   }
   const sdk={async fetch(url,options){
    assert.ok([STAGING_ORIGIN+'/api/student/email/authorize',STAGING_ORIGIN+'/api/student/email/callback'].includes(url));
    assert.equal(options.connection,'stage4_simulated_callback');assert.equal(options.redirect,'manual');assert.equal(options.method,'POST');
    assert.equal(options.idempotencyKey,undefined);assert.equal(options.headers.Authorization,undefined);
    const auth=url.endsWith('/authorize');counts[auth?'authorize':'callback']++;
    if(auth&&state.authStatus){evidence.authorizationStatuses.push(state.authStatus);return Response.json({}, {status:state.authStatus});}
    if(!auth&&state.callbackFailures-->0){evidence.callbackStatuses.push(503);return Response.json({}, {status:503});}
    const response=await request(auth?'authorize':'callback',JSON.parse(options.body));
    if(auth&&state.authLost)throw Error('Simulated lost permit response');
    return response;
   },async runAction(options){
    validateSink(options,input);counts.send++;evidence.simulatedSends++;
    if(state.sendFailure)throw Error('Simulated provider ambiguity');
    return state.missingId?{}:{data:{messageId:'stage4-simulated-'+input.attempt_id}};
   }};
   const workflow=loadWorkflow(sdk);
   return {env,input,state,counts,request,run:(j=journal(),value=input)=>workflow.run(j,value),
    async snapshot(){const row=await db.prepare('SELECT status FROM student_email_outbox WHERE id=?').bind(queued.id).first();evidence.outboxStatus=row.status;return row.status;},
    async retryAllowed(){return receiptStatus(await emailReceipt(env,queued.receipt)).retry_allowed;}};
  }
  async function scenario(name,fn) {
   evidence={authorizationStatuses:[],callbackStatuses:[],simulatedSends:0,outboxStatus:null};
   try {await fn();results.push({case:name,status:'passed',evidence});}
   catch {results.push({case:name,status:'failed',evidence});onRecord(report);throw Error(`Stage 4 failed: ${name}; inspect restricted report, do not replay uncertain sends`);}
   onRecord(report);
  }
  for(const purpose of ['verify','reset'])await scenario(purpose+'-send-and-replay',async()=>{
   const f=await fixture({purpose});assert.equal((await f.run()).path,'sent');assert.equal(await f.snapshot(),'sent');
   await assert.rejects(()=>f.run(),/409/);assert.deepEqual(f.counts,{authorize:2,send:1,callback:1});assert.equal(await f.retryAllowed(),false);
   const body={request_id:f.input.request_id,attempt_id:f.input.attempt_id,status:'sent',provider_message_id:'stage4-simulated-'+f.input.attempt_id};
   assert.equal((await f.request('callback',body)).status,200);
   assert.equal((await f.request('callback',{...body,status:'failed'})).status,200);assert.equal(await f.snapshot(),'sent');
  });
  await scenario('skip-with-empty-trigger-metadata',async()=>{
   const f=await fixture({eligible:false});assert.equal((await f.run(journal(),{...f.input,querystring:{}})).path,'skipped');
   assert.deepEqual(f.counts,{authorize:1,send:0,callback:1});assert.equal(await f.snapshot(),'skipped');
  });
  for(const fault of ['signature','credential','disabled','metadata','unknown-field','expired'])await scenario('reject-'+fault,async()=>{
   const f=await fixture();let input={...f.input};
   if(fault==='signature')input.signature='0'.repeat(64);
   if(fault==='credential')f.state.credential=false;
   if(fault==='disabled')f.env.STUDENT_EMAIL_ENABLED='false';
   if(fault==='metadata')input.querystring={untrusted:true};
   if(fault==='unknown-field')input.extra=true;
   if(fault==='expired'){input.authorization_expires_at=1;input.signature=await signEmail(f.env,input);}
   await assert.rejects(()=>f.run(journal(),input));assert.equal(f.counts.send,0);assert.equal(f.counts.callback,0);assert.equal(await f.snapshot(),'pending');
  });
  await scenario('concurrent-persistent-claim',async()=>{
   const f=await fixture();const replies=await Promise.all(Array.from({length:12},()=>f.request('authorize',f.input)));
   assert.equal(replies.filter(r=>r.status===200).length,1);assert.equal(replies.filter(r=>r.status===409).length,11);
   await assert.rejects(()=>f.run(),/409/);assert.equal(f.counts.send,0);assert.equal(await f.retryAllowed(),false);
  });
  for(const fault of ['response-loss','provider-timeout','missing-message-id','checkpoint-loss'])await scenario(fault,async()=>{
   const f=await fixture();f.state.authLost=fault==='response-loss';f.state.sendFailure=fault==='provider-timeout';f.state.missingId=fault==='missing-message-id';
   const j=journal({loseResult:fault==='checkpoint-loss'});await assert.rejects(()=>f.run(j));f.state.authLost=false;
   await assert.rejects(()=>f.run(j),/409/);assert.equal(f.counts.send,fault==='response-loss'?0:1);assert.equal(f.counts.callback,0);assert.equal(await f.retryAllowed(),false);
  });
  await scenario('callback-only-recovery',async()=>{
   const f=await fixture();f.state.callbackFailures=1;const j=journal();await assert.rejects(()=>f.run(j),/503/);
   assert.equal((await f.run(j)).path,'sent');assert.deepEqual(f.counts,{authorize:1,send:1,callback:2});
  });
  await scenario('redirect-denied',async()=>{
   const f=await fixture();f.state.authStatus=302;await assert.rejects(()=>f.run());assert.equal(f.counts.send,0);assert.equal(f.counts.callback,0);
  });
  report.completedAt=new Date().toISOString();onRecord(report);return report;
 } finally {globalThis.fetch=previousFetch;}
}
module.exports={runAcceptance,loadWorkflow,journal,validateSink,STAGING_ORIGIN};
