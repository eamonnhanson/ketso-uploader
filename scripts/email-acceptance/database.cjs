'use strict';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');
const STAGING_DATABASE='ketso-student-staging';

function binding(execute,close=()=>{}) {
 const prepare=(sql)=>{
  const statement={sql,params:[],bind(...params){return {...statement,params,first:async()=>((await execute([{sql,params}]))[0].results[0]||null),run:async()=>(await execute([{sql,params}]))[0]};},
   first:async()=>((await execute([{sql,params:[]}]))[0].results[0]||null),run:async()=>(await execute([{sql,params:[]}]))[0]};
  return statement;
 };
 return {prepare,batch:statements=>execute(statements.map(({sql,params})=>({sql,params}))),close};
}
function localDatabase() {
 const sql=new DatabaseSync(':memory:');
 for(const name of ['001_student_workspace.sql','002_student_email_outbox.sql'])sql.exec(fs.readFileSync(path.join(__dirname,'../../docs/sql',name),'utf8'));
 return binding(async statements=>{
  sql.exec('BEGIN');
  try {const results=statements.map(s=>({success:true,results:sql.prepare(s.sql).all(...s.params)}));sql.exec('COMMIT');return results;}
  catch(error){sql.exec('ROLLBACK');throw error;}
 },()=>sql.close());
}

// Native fetch is captured before the runner blocks application network access.
// This adapter can contact ONLY the Cloudflare API and ONLY the verified staging DB.
async function stagingDatabase({accountId,databaseId,token,allowStagingWrites=false},transport=globalThis.fetch) {
 if(allowStagingWrites!==true)throw Error('Explicit staging-write approval required');
 if(!/^[a-f0-9]{32}$/.test(accountId||'')||! /^[a-f0-9-]{36}$/.test(databaseId||'')||typeof token!=='string'||!token.trim())throw Error('Missing or invalid staging D1 configuration');
 const base=`https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}`;
 async function api(url,method,body) {
  let response;
  try {response=await transport(url,{method,redirect:'error',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});}
  catch {throw Error('Staging D1 transport failed; do not retry automatically');}
  if(response.redirected||!response.ok)throw Error('Staging D1 request rejected');
  let data;try{data=await response.json();}catch{throw Error('Invalid staging D1 response');}
  if(data.success!==true)throw Error('Staging D1 operation failed');
  return data.result;
 }
 const metadata=await api(base,'GET');
 if(metadata?.name!==STAGING_DATABASE||metadata?.uuid!==databaseId)throw Error('Refusing database other than verified ketso-student-staging');
 const db=binding(async statements=>{
  const results=await api(base+'/query','POST',{batch:statements});
  if(!Array.isArray(results)||results.length!==statements.length||results.some(r=>r.success!==true||!Array.isArray(r.results)))throw Error('Staging D1 query failed; preserve partial-run evidence');
  return results;
 });
 // Read-only schema check. No migration, table creation or broad record query.
 for(const table of ['student_accounts','student_tokens','student_email_outbox','student_email_attempts'])await db.prepare(`SELECT * FROM ${table} WHERE 0`).run();
 return db;
}
module.exports={localDatabase,stagingDatabase,STAGING_DATABASE};
