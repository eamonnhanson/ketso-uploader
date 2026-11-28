import {check,digest} from './student-security.js';

// Version 2: UTF-8 JSON array in this exact order. Strings are not normalized.
const fields=['version','request_id','attempt_id','eligible','from','to','subject','text','purpose','expires_at','authorization_expires_at','callback_url'];
export function canonicalEmail(p){
 check(p&&typeof p==='object'&&!Array.isArray(p),'Invalid email envelope.');
 check(Object.keys(p).every(k=>fields.includes(k)||k==='signature'),'Unknown email field.');
 check(p.version===2&&typeof p.eligible==='boolean'&&['verify','reset'].includes(p.purpose),'Invalid email envelope.');
 for(const k of ['request_id','attempt_id','from','callback_url'])check(typeof p[k]==='string'&&p[k].length>0,'Invalid email envelope.');
 for(const k of ['to','subject','text'])check(p.eligible?typeof p[k]==='string'&&p[k].length>0:p[k]===undefined,'Invalid email message.');
 for(const k of ['expires_at','authorization_expires_at'])check(Number.isSafeInteger(p[k])&&p[k]>0,'Invalid email expiry.');
 return JSON.stringify(fields.map(k=>p[k]===undefined?null:p[k]));
}
export async function signingKey(env){
 let bytes;try{bytes=Uint8Array.from(atob(env.STUDENT_EMAIL_SIGNING_KEY),c=>c.charCodeAt(0));}catch{}
 check(bytes?.length===32,'Email signing is not configured.',503);
 return crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
export async function signEmail(env,p){
 const bytes=await crypto.subtle.sign('HMAC',await signingKey(env),new TextEncoder().encode(canonicalEmail(p)));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function verifyEmail(env,p){
 check(typeof p.signature==='string'&&/^[0-9a-f]{64}$/.test(p.signature),'Invalid email signature.',401);
 const bytes=Uint8Array.from(p.signature.match(/../g),v=>parseInt(v,16));
 check(await crypto.subtle.verify('HMAC',await signingKey(env),bytes,new TextEncoder().encode(canonicalEmail(p))),'Invalid email signature.',401);
}
export async function emailServiceAuth(request,env){
 check(request.method==='POST','Method not allowed.',405);
 check(typeof env.STUDENT_EMAIL_CALLBACK_SECRET==='string'&&env.STUDENT_EMAIL_CALLBACK_SECRET.length>=43,'Callback not configured.',503);
 const got=await digest(request.headers.get('Authorization')||''),want=await digest('Bearer '+env.STUDENT_EMAIL_CALLBACK_SECRET);
 let difference=0;for(let i=0;i<want.length;i++)difference|=want.charCodeAt(i)^got.charCodeAt(i);
 check(difference===0,'Unauthorized callback.',401);
}
