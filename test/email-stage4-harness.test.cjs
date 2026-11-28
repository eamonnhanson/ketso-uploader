const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {localDatabase,stagingDatabase}=require('../scripts/email-acceptance/database.cjs');
const {runAcceptance,validateSink}=require('../scripts/email-acceptance/harness.cjs');
const config={accountId:'a'.repeat(32),databaseId:'11111111-1111-4111-8111-111111111111',token:'synthetic-api-token',allowStagingWrites:true};
const metadata={name:'ketso-student-staging',uuid:config.databaseId};
const ok=result=>Response.json({success:true,result});

test('Stage 4 runs real handlers through staging middleware with zero native fetch calls and redacted evidence',async()=>{
 const db=localDatabase(),previous=global.fetch;let network=0;
 global.fetch=async()=>{network++;throw Error('Native network forbidden');};
 try {
  const report=await runAcceptance(db);
  assert.equal(report.results.length,16);assert.ok(report.results.every(r=>r.status==='passed'));
  assert.equal(network,0);assert.ok(report.records.length>0);
  const encoded=JSON.stringify(report);
  assert.doesNotMatch(encoded,/@|Bearer|"signature":|authorization_expires_at|#verify=|#reset=|password|"payload":/);
  assert.match(report.sourceSha256,/^[a-f0-9]{64}$/);
 }finally{db.close();global.fetch=previous;}
});

test('D1 adapter refuses missing approval or malformed configuration before network access',async()=>{
 let requests=0;const fetch=async()=>{requests++;throw Error('Should not execute');};
 for(const bad of [{...config,allowStagingWrites:false},{...config,accountId:'../production'},{...config,databaseId:'wrong'},{...config,token:''}])await assert.rejects(()=>stagingDatabase(bad,fetch));
 assert.equal(requests,0);
});

test('D1 adapter verifies metadata before any SQL and refuses production or mismatched ID',async()=>{
 for(const value of [{...metadata,name:'ketso-student-production'},{...metadata,name:'ketso-student-staging-copy'},{...metadata,uuid:'other'}]){
  const calls=[];await assert.rejects(()=>stagingDatabase(config,async(url,options)=>{calls.push({url,options});return ok(value);}),/Refusing/);
  assert.equal(calls.length,1);assert.equal(calls[0].options.method,'GET');assert.equal(calls[0].options.body,undefined);
 }
});

test('D1 adapter pins API endpoint, denies redirects, checks schema without migrations and uses REST batch contract',async()=>{
 const calls=[];
 const db=await stagingDatabase(config,async(url,options)=>{
  calls.push({url,options});assert.match(url,new RegExp('^https://api\\.cloudflare\\.com/client/v4/accounts/'+config.accountId+'/d1/database/'+config.databaseId+'(?:/query)?$'));
  assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,'Bearer synthetic-api-token');
  if(options.method==='GET')return ok(metadata);
  const {batch}=JSON.parse(options.body);assert.ok(Array.isArray(batch));
  return ok(batch.map(()=>({success:true,results:[{answer:42}]})));
 });
 assert.equal(calls.length,5);
 for(const call of calls.slice(1))assert.match(JSON.parse(call.options.body).batch[0].sql,/^SELECT \* FROM student_\w+ WHERE 0$/);
 assert.deepEqual(await db.prepare('SELECT ? AS answer').bind(42).first(),{answer:42});
 await db.batch([db.prepare('SELECT ?').bind('one'),db.prepare('SELECT ?').bind('two')]);
 assert.deepEqual(JSON.parse(calls.at(-1).options.body),{batch:[{sql:'SELECT ?',params:['one']},{sql:'SELECT ?',params:['two']}]});
});

test('D1 rejects redirects, transport loss and partial responses without retry or leaking provider errors',async()=>{
 let calls=0;
 await assert.rejects(()=>stagingDatabase(config,async()=>{calls++;throw Error('secret credential');}),error=>!error.message.includes('secret credential'));
 assert.equal(calls,1);
 await assert.rejects(()=>stagingDatabase(config,async()=>new Response(null,{status:302,headers:{Location:'https://evil.invalid'}})));
 await assert.rejects(()=>stagingDatabase(config,async(_url,options)=>options.method==='GET'?ok(metadata):ok([{success:false,results:[],error:'private data'}])));
});

test('local batch failure rolls back preceding writes',async()=>{
 const db=localDatabase();try{
  await assert.rejects(()=>db.batch([db.prepare("INSERT INTO student_rate_limits VALUES ('synthetic',1,1)"),db.prepare('INSERT INTO missing_table VALUES (1)')]));
  assert.equal(await db.prepare("SELECT * FROM student_rate_limits WHERE key='synthetic'").first(),null);
 }finally{db.close();}
});

test('simulated sink rejects deliverable recipients and production connection aliases',()=>{
 const input={to:'stage4-11111111-1111-4111-8111-111111111111@example.invalid',subject:'Synthetic',text:'Synthetic'};
 const options={connection:'stage4_simulated_mail',app:'zoho-mail',action:'sendMail',actionType:'write',inputs:{toAddress:[input.to],fromAddress:'Info Plant N Boom<info@planteenboom.nu>',subject:input.subject,mailFormat:'plaintext',content:input.text}};
 assert.doesNotThrow(()=>validateSink(options,input));
 assert.throws(()=>validateSink({...options,connection:'zoho_mail'},input));
 assert.throws(()=>validateSink({...options,inputs:{...options.inputs,toAddress:['real@example.com']}},{...input,to:'real@example.com'}));
});

test('CLI defaults local and refuses incomplete remote invocation',()=>{
 const result=spawnSync(process.execPath,['scripts/check-email-stage4.cjs','--staging-d1'],{cwd:require('node:path').join(__dirname,'..'),encoding:'utf8',env:{}});
 assert.equal(result.status,1);assert.doesNotMatch(result.stdout+result.stderr,/Bearer|api_token/i);
});
