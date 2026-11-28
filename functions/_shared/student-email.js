import {canonicalEmail,signEmail,verifyEmail,emailServiceAuth} from './student-email-signature.js';
import {stagingOrigin} from './staging-policy.js';
import {check,digest,now,randomToken,rate,readJSON} from './student-security.js';

const FROM = 'info@planteenboom.nu';
const RETRY_SECONDS = 600;
const MAX_ATTEMPTS = 3;
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

export function emailReady(env) {
 check(env.STUDENT_EMAIL_ENABLED === 'true', 'Registration verification and password recovery are temporarily unavailable because student email is disabled. Existing sign-in remains available.',503);
 check(env.STUDENT_STAGING!=='true'||env.STUDENT_EMAIL_ORIGIN===stagingOrigin(env),'Staging email origin must match the isolated application.',503);
 let hook,origin,key,signing;
 try {hook=new URL(env.STUDENT_ZAPIER_HOOK_URL);origin=new URL(env.STUDENT_EMAIL_ORIGIN);key=decode(env.STUDENT_EMAIL_ENCRYPTION_KEY);signing=decode(env.STUDENT_EMAIL_SIGNING_KEY);}
 catch {check(false,'Student email configuration is incomplete.',503);}
 check(hook.protocol==='https:' && hook.hostname==='hooks.zapier.com' && hook.pathname.startsWith('/hooks/catch/') && !hook.username && !hook.password,'Student email configuration is invalid.',503);
 check(origin.protocol==='https:' && origin.origin===env.STUDENT_EMAIL_ORIGIN && key.length===32 && signing.length===32 && typeof env.STUDENT_EMAIL_CALLBACK_SECRET==='string' && env.STUDENT_EMAIL_CALLBACK_SECRET.length>=43,'Student email configuration is invalid.',503);
}
async function encryptionKey(env) {
 return crypto.subtle.importKey('raw',decode(env.STUDENT_EMAIL_ENCRYPTION_KEY),'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(env,id,value) {
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(id)},await encryptionKey(env),new TextEncoder().encode(JSON.stringify(value)));
 return encode(iv)+'.'+encode(data);
}
async function open(env,row) {
 const [iv,data]=row.payload.split('.');
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv),additionalData:new TextEncoder().encode(row.id)},await encryptionKey(env),decode(data));
 return JSON.parse(new TextDecoder().decode(plain));
}
export async function queueEmail(env,a,purpose) {
 emailReady(env);
 const id=crypto.randomUUID(),receipt=randomToken(),token=a?randomToken():null;
 const expires=now()+(purpose==='reset'?1800:86400),hash=token?await digest(token):null;
 const payload=a?{to:a.email,subject:purpose==='verify'?'Verify your KETSO email':'Reset your KETSO password',text:`Open this link to ${purpose==='verify'?'verify your email and confirm your name and chosen password':'choose a new password'}:\n${env.STUDENT_EMAIL_ORIGIN}/student-account/#${purpose}=${token}\nThis link expires in ${purpose==='reset'?'30 minutes':'24 hours'} and can be used once. If you did not request this, ignore this message.`}:{};
 const statements=[];
 if(a)statements.push(env.STUDENT_DB.prepare('INSERT INTO student_tokens(hash,account_id,purpose,expires) VALUES (?,?,?,?)').bind(hash,a.id,purpose,expires));
 statements.push(env.STUDENT_DB.prepare('INSERT INTO student_email_outbox(id,receipt_hash,account_id,purpose,token_hash,payload,created_at,expires) VALUES (?,?,?,?,?,?,?,?)').bind(id,await digest(receipt),a?.id||null,purpose,hash,await seal(env,id,payload),now(),expires));
 await env.STUDENT_DB.batch(statements);
 return {id,receipt};
}
export async function dispatchEmail(env,id) {
 emailReady(env); // Recheck the explicit enable gate before any outbox claim or network request.
 const db=env.STUDENT_DB,attempt=crypto.randomUUID();
 // Only fixed categories and internal IDs enter logs; never serialize exceptions.
 const diagnostic=(category,httpStatus)=>console.warn(JSON.stringify({event:'student_email_dispatch',request_id:id,attempt_id:attempt,category,...(httpStatus===undefined?{}:{http_status:httpStatus})}));
 try {
 // An atomic claim prevents parallel retries. No dispatch can rotate a link or change its owner.
 const row=await db.prepare(`UPDATE student_email_outbox SET status='pending',attempts=attempts+1,current_attempt=?,retry_after=?
 WHERE id=? AND status IN ('pending','failed') AND attempts<? AND retry_after<=? AND expires>?
 AND NOT EXISTS (SELECT 1 FROM student_email_attempts a WHERE a.outbox_id=student_email_outbox.id AND a.status IN ('authorized','sent','skipped'))
 RETURNING *`).bind(attempt,now()+RETRY_SECONDS,id,MAX_ATTEMPTS,now(),now()).first();
 if(!row)return;
 const attemptCreated=now();
 await db.prepare('INSERT INTO student_email_attempts(id,outbox_id,created_at) VALUES (?,?,?)').bind(attempt,id,attemptCreated).run();
 if(row.token_hash && !await db.prepare('SELECT hash FROM student_tokens WHERE hash=? AND account_id=? AND expires>?').bind(row.token_hash,row.account_id,now()).first()){
  await db.prepare("UPDATE student_email_outbox SET status='expired' WHERE id=? AND status NOT IN ('sent','skipped')").bind(id).run();return;
 }
 let message;
 try { message=await open(env,row); }
 catch {
  // No request was sent: distinguish unreadable local data from an ambiguous transport failure.
  await db.batch([
   db.prepare("UPDATE student_email_attempts SET status='failed',error_code='payload_unreadable' WHERE id=?").bind(attempt),
   db.prepare("UPDATE student_email_outbox SET status='failed' WHERE id=? AND current_attempt=? AND status NOT IN ('sent','skipped')").bind(id,attempt)]);
  return;
 }
 const envelope=emailEnvelope(env,row,{id:attempt,created_at:attemptCreated},message);
 envelope.signature=await signEmail(env,envelope);
 let result;
 try {
  // Workers supports manual, not error. Never forward a sensitive payload on redirects.
  result=await fetch(env.STUDENT_ZAPIER_HOOK_URL,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify(envelope)});
 } catch {
  diagnostic('transport_failure');
  // Delivery is ambiguous; a later authenticated callback can still confirm it.
  await db.prepare("UPDATE student_email_attempts SET error_code='dispatch_unconfirmed' WHERE id=? AND status='pending'").bind(attempt).run();
  return;
 }
 if(!result.ok){
  diagnostic('http_rejection',result.status);
  await db.prepare("UPDATE student_email_attempts SET error_code='hook_rejected' WHERE id=? AND status='pending'").bind(attempt).run();
  await db.prepare("UPDATE student_email_outbox SET status='failed' WHERE id=? AND current_attempt=? AND status NOT IN ('sent','skipped')").bind(id,attempt).run();
 }
 // A 2xx only acknowledges the hook. The durable state remains pending until callback.
 } catch {
  // Database failures must not be mislabeled as transport errors or leak raw D1 errors.
  diagnostic('database_failure');
 }
}
export async function emailReceipt(env,receipt) {
 check(typeof receipt==='string'&&/^[a-f0-9]{64}$/.test(receipt),'Invalid email request receipt.',404);
 const row=await env.STUDENT_DB.prepare("SELECT o.*,EXISTS(SELECT 1 FROM student_email_attempts a WHERE a.outbox_id=o.id AND a.status IN ('authorized','sent','skipped')) AS authorized FROM student_email_outbox o WHERE receipt_hash=?").bind(await digest(receipt)).first();
 check(row,'Email request not found.',404);return row;
}
export function receiptStatus(row) {
 // Never disclose account eligibility, recipient, purpose, token, link, or provider metadata.
 const processed=['sent','skipped'].includes(row.status);
 const expired=row.expires<=now()||row.status==='expired';
 return {status:expired?'expired':processed?'processed':row.status,
 retry_allowed:!row.authorized&&!processed&&!expired&&row.attempts<MAX_ATTEMPTS&&row.retry_after<=now(),
 retry_after:Math.max(0,row.retry_after-now()),
 message:row.authorized&&!processed?'Delivery authorization was issued. Check your inbox or contact staff; this request cannot be resent safely.':expired?'This request has expired. Request a new email.':processed?'Request processed. If eligible, check your inbox. Provider acceptance does not guarantee inbox delivery.':row.attempts>=MAX_ATTEMPTS?'No confirmation yet and this request has reached its retry limit. Check your inbox or request a new email through the form.':row.status==='failed'?'Email processing failed. You can retry when the cooldown ends.':'Email confirmation is pending. Check your inbox; if confirmation does not arrive, a retry becomes available after ten minutes.'};
}
export async function emailCallback(request,env) {
 await emailServiceAuth(request,env);
 const body=await readJSON(request,2000);
 check(['sent','failed','skipped'].includes(body.status)&&typeof body.request_id==='string'&&typeof body.attempt_id==='string','Invalid callback.');
 const row=await env.STUDENT_DB.prepare('SELECT o.*,a.status AS attempt_status FROM student_email_outbox o JOIN student_email_attempts a ON a.outbox_id=o.id WHERE o.id=? AND a.id=?').bind(body.request_id,body.attempt_id).first();
 check(row,'Unknown attempt.',404);
 check(['authorized','sent','skipped'].includes(row.attempt_status),'Attempt was not authorized.',409);
 check(body.status!=='sent'||(row.account_id&&typeof body.provider_message_id==='string'&&body.provider_message_id.length>0&&body.provider_message_id.length<=256),'A successful Zoho response and message ID are required.');
 check(body.status!=='skipped'||!row.account_id,'Cannot skip an eligible request.');
 if(body.status==='sent'||body.status==='skipped'){
  await env.STUDENT_DB.batch([
   env.STUDENT_DB.prepare('UPDATE student_email_attempts SET status=?,error_code=NULL WHERE id=?').bind(body.status,body.attempt_id),
   env.STUDENT_DB.prepare("UPDATE student_email_outbox SET status=?,confirmed_at=?,provider_message_id=? WHERE id=? AND status NOT IN ('sent','skipped')").bind(body.status,now(),body.status==='sent'?body.provider_message_id:null,row.id)]);
 }else{
  await env.STUDENT_DB.batch([
   env.STUDENT_DB.prepare("UPDATE student_email_attempts SET error_code='delivery_uncertain' WHERE id=? AND status='authorized'").bind(body.attempt_id),
   env.STUDENT_DB.prepare("UPDATE student_email_outbox SET status='failed' WHERE id=? AND current_attempt=? AND status NOT IN ('sent','skipped')").bind(row.id,body.attempt_id)]);
 }
 return {ok:true};
}
export async function emailRequest(request,env,action,context) {
 emailReady(env);
 await rate(env.STUDENT_DB,'email-receipt-ip:'+await digest(request.headers.get('CF-Connecting-IP')||'local'),60);
 const body=await readJSON(request,1000),row=await emailReceipt(env,body.receipt);
 if(action==='retry'){
  await rate(env.STUDENT_DB,'email-retry:'+row.id,3,3600);
  const status=receiptStatus(row);check(status.retry_allowed,'Retry unavailable. Wait for the cooldown, or start a new request after expiry.',429);
  context.waitUntil(dispatchEmail(env,row.id));
  return {status:'pending',retry_allowed:false,retry_after:RETRY_SECONDS,message:'Retry requested. Waiting for email confirmation.'};
 }
 check(action==='status','Not found.',404);return receiptStatus(row);
}

function emailEnvelope(env,row,attempt,message){
 return {version:2,request_id:row.id,attempt_id:attempt.id,eligible:!!row.account_id,from:FROM,...message,purpose:row.purpose,expires_at:row.expires,authorization_expires_at:Math.min(row.expires,attempt.created_at+600),callback_url:env.STUDENT_EMAIL_ORIGIN+'/api/student/email/callback'};
}
export async function authorizeEmail(request,env){
 await emailServiceAuth(request,env);
 emailReady(env); // Kill switch also blocks already queued Zap runs.
 const p=await readJSON(request,16000);
 await verifyEmail(env,p);
 check(p.authorization_expires_at>now()&&p.expires_at>now(),'Email authorization expired.',410);
 const db=env.STUDENT_DB;
 const row=await db.prepare('SELECT * FROM student_email_outbox WHERE id=?').bind(p.request_id).first();
 const attempt=await db.prepare('SELECT * FROM student_email_attempts WHERE id=? AND outbox_id=?').bind(p.attempt_id,p.request_id).first();
 check(row&&attempt,'Unknown email attempt.',404);
 let expected;try{expected=emailEnvelope(env,row,attempt,await open(env,row));}catch{check(false,'Email authorization unavailable.',503);}
 check(canonicalEmail(expected)===canonicalEmail(p),'Email registry mismatch.',403);
 // Single D1 write is the linearization point. A stale read, parallel retry or second
 // connection cannot grant a second authorization for this outbox. Never release it.
 const claim=await db.prepare(`UPDATE student_email_attempts SET status='authorized',error_code=NULL
 WHERE id=? AND outbox_id=? AND status='pending'
 AND NOT EXISTS (SELECT 1 FROM student_email_attempts prior WHERE prior.outbox_id=? AND prior.status IN ('authorized','sent','skipped'))
 AND EXISTS (SELECT 1 FROM student_email_outbox o WHERE o.id=? AND o.current_attempt=?
 AND o.status IN ('pending','failed') AND o.expires>? AND ? > ?
 AND (o.account_id IS NULL OR EXISTS (
 SELECT 1 FROM student_accounts a JOIN student_tokens t ON t.account_id=a.id
 WHERE a.id=o.account_id AND a.email=? AND t.hash=o.token_hash AND t.purpose=o.purpose AND t.expires>?
 AND ((o.purpose='reset' AND a.verified=1) OR (o.purpose='verify' AND a.verified=0)))))
 RETURNING id`).bind(p.attempt_id,p.request_id,p.request_id,p.request_id,p.attempt_id,now(),p.authorization_expires_at,now(),p.to||'',now()).first();
 check(claim,'Email authorization unavailable or already consumed.',409);
 // No sensitive message fields are echoed. Only a fresh 200 allows one downstream action.
 return {authorized:true,action:p.eligible?'send':'skip',request_id:p.request_id,attempt_id:p.attempt_id};
}
