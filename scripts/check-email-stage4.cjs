#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {localDatabase,stagingDatabase}=require('./email-acceptance/database.cjs');
const {runAcceptance}=require('./email-acceptance/harness.cjs');
async function main(args=process.argv.slice(2)) {
 if(args.includes('--help')){console.log('Default: local SQLite and simulated delivery.\nRemote (separate approval): --staging-d1 --allow-staging-writes --report /absolute/new/private-report.json\nRemote requires KETSO_STAGE4_ACCOUNT_ID, KETSO_STAGE4_DATABASE_ID and KETSO_STAGE4_API_TOKEN; only ketso-student-staging is allowed.');return;}
 const remote=args.includes('--staging-d1');const reportIndex=args.indexOf('--report');
 const reportPath=reportIndex<0?null:args[reportIndex+1];
 const allowed=new Set(['--staging-d1','--allow-staging-writes','--report',...(reportPath?[reportPath]:[])]);
 if(args.some(a=>!allowed.has(a))||(reportIndex>=0&&(!reportPath||!path.isAbsolute(reportPath))))throw Error('Invalid arguments');
 if(remote&&(!args.includes('--allow-staging-writes')||!reportPath))throw Error('Remote mode requires explicit staging-write approval and private report path');
 if(!remote&&args.includes('--allow-staging-writes'))throw Error('Staging acknowledgement requires --staging-d1');
 // Reserve evidence file before any remote request/write; never overwrite old reports.
 const fd=reportPath?fs.openSync(reportPath,'wx',0o600):null;
 let db;
 try {
  db=remote?await stagingDatabase({accountId:process.env.KETSO_STAGE4_ACCOUNT_ID,databaseId:process.env.KETSO_STAGE4_DATABASE_ID,token:process.env.KETSO_STAGE4_API_TOKEN,allowStagingWrites:true}):localDatabase();
  const report=await runAcceptance(db,{mode:remote?'staging-d1':'local',onRecord:report=>{if(fd!==null){fs.ftruncateSync(fd,0);fs.writeSync(fd,JSON.stringify(report,null,2),0,'utf8');fs.fsyncSync(fd);}}});
  console.log(JSON.stringify({mode:report.mode,passed:report.results.length,delivery:report.delivery,hostedZapierTested:false,productionChanged:false}));
 } finally {db?.close();if(fd!==null)fs.closeSync(fd);}
}
if(require.main===module)main().catch(()=>{console.error('Stage 4 stopped. Check configuration or restricted case report; do not automatically rerun remote writes.');process.exitCode=1;});
module.exports={main};
