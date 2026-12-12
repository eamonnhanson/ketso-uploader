'use strict';
const $=id=>document.getElementById(id),W=KetsoWriting;
let state,area='motivation',drafts={},timer,queue=Promise.resolve(),dirty=false,pendingSubmission=null,accountVersion=0,suspendedDraft=null,navigationBusy=false;
const donorAreas=['motivation','report','proposal'];
const fragment=new URLSearchParams(location.hash.slice(1));
let requestedWork=['donors',...Object.keys(W.labels)].includes(fragment.get('work'))?fragment.get('work'):null;
const linkAction=fragment.has('verify')?'verify':fragment.has('reset')?'reset':null;
const linkToken=linkAction?fragment.get(linkAction):null;
if(linkAction)history.replaceState(null,'',location.pathname);
async function api(path,body,method='POST'){
 const version=accountVersion;
 const r=await fetch('/api/student/'+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
 const data=await r.json();checkAccountVersion(version);if(!r.ok){const error=new Error(data.error||'Request failed.');error.status=r.status;error.retry_after=Number(data.retry_after||r.headers.get('Retry-After')||0);error.remaining_attempts=data.remaining_attempts;if(r.status===401&&state)clearAccount({preserveDraft:true});throw error;}return data;
}
function checkAccountVersion(version){if(version!==accountVersion)throw Object.assign(Error('Account changed.'),{stale:true});}
function renderIdentity(){
 $('accountName').textContent=state.account.name;
 $('accountName').hidden=false;$('accountProfileName').hidden=true;
 $('accountEmail').textContent=state.account.email||'Temporarily unavailable';
 $('accountStudentNumber').textContent=state.account.legacy_student_id||'Loading Academy profile…';
 $('accountProfileName').textContent='Loading Academy profile…';
}
document.addEventListener('ketso:profile-state',({detail})=>{
 if(!state)return;
 if(detail.status==='ready'){
  state.account.legacy_student_id=String(detail.student.id);
  $('accountStudentNumber').textContent=String(detail.student.id);
  $('accountProfileName').textContent=detail.student.full_name;
  $('accountProfileName').hidden=false;$('accountName').hidden=true;
 }else{
  const label={loading:'Loading Academy profile…',pending:'Registration pending',unlinked:'Not linked yet',unavailable:'Temporarily unavailable'}[detail.status];
  $('accountStudentNumber').textContent=state.account.legacy_student_id||label;
  $('accountProfileName').textContent=label;
  $('accountProfileName').hidden=true;$('accountName').hidden=false;
 }
});
function clearAccount({preserveDraft=false}={}){
 if(!preserveDraft)suspendedDraft=null;
 else if(state&&dirty){capture();suspendedDraft={accountId:state.account.id,area,draft:structuredClone(current())};}
 accountVersion++;clearTimeout(timer);state=null;drafts={};dirty=false;pendingSubmission=null;navigationBusy=false;
 for(const id of ['accountName','accountEmail','accountStudentNumber','accountProfileName','draftText','answer']){const el=$(id);if('value' in el)el.value='';else el.textContent='';}
 $('submissions').replaceChildren();$('attachments').replaceChildren();$('printOutput').replaceChildren();$('profileLink').removeAttribute('href');$('attachment').value='';$('attachment').disabled=false;$('publicConsent').checked=false;
 $('workspace').hidden=true;$('auth').hidden=false;
 $('writingWorkspace').hidden=true;$('workTools').hidden=true;$('workNavigation').hidden=true;$('workspaceHome').hidden=false;
 document.dispatchEvent(new CustomEvent('ketso:account-cleared'));
}
document.addEventListener('ketso:session-expired',()=>{clearAccount({preserveDraft:true});message('Your session has ended. Please sign in again.');});
let retryTimer;
function message(error){if(error.stale)return;const status=$('workspace').hidden||$('writingWorkspace').hidden?$('status'):$('submissionStatus');status.textContent=(error.message||error)+(error.remaining_attempts!==undefined?' Remaining sign-in attempts: '+error.remaining_attempts+'.':'')+(suspendedDraft?' Your unsaved draft is held on this page. Sign in to the same account to recover it.':'');
 if(error.retry_after){clearInterval(retryTimer);const end=Date.now()+error.retry_after*1000;const update=()=>{const seconds=Math.max(0,Math.ceil((end-Date.now())/1000));$('authRetry').textContent=seconds?'Try this action again in '+Math.floor(seconds/60)+'m '+seconds%60+'s. Password recovery is independent of sign-in lockouts.':'You can try this action again.';if(!seconds)clearInterval(retryTimer);};update();retryTimer=setInterval(update,1000);}
}
function actionFields(){const action=linkAction||$('authAction').value;
 $('nameLabel').hidden=!['register','verify'].includes(action);$('name').required=!$('nameLabel').hidden;
 $('passwordLabel').hidden=['forgot','resend'].includes(action);$('password').required=!$('passwordLabel').hidden;
 $('password').autocomplete=action==='login'?'current-password':'new-password';
 $('emailLabel').hidden=!!linkAction;$('email').required=!linkAction;$('authAction').hidden=!!linkAction;$('verifyNote').hidden=action!=='verify';}
$('authAction').onchange=actionFields;actionFields();
$('authForm').onsubmit=async e=>{e.preventDefault();$('authSubmit').disabled=true;try{
 const action=linkAction||$('authAction').value;
 const data=await api('auth/'+action,{email:$('email').value,password:$('password').value,name:$('name').value,token:linkToken});
 $('password').value='';message(data.message||'Signed in.');
 if(data.email_receipt){emailReceipt=data.email_receipt;$('emailDelivery').hidden=false;$('emailDeliveryStatus').textContent=data.message;$('retryEmailDelivery').disabled=true;}
 if(action==='login')await load();
 if(linkAction){$('authForm').hidden=true;const a=document.createElement('a');a.href='/student-account/';a.textContent='Continue to sign in';$('auth').append(a);}
 }catch(e){message(e);}finally{$('authSubmit').disabled=false;}};
function current(){return drafts[area]||(drafts[area]={revision:0,content:{text:'',answers:[],files:[],step:0,templateVersion:W.templateVersion}});}
function capture(){const d=current().content;d.text=$('draftText').value;if(W.prompts[area])d.answers[d.step]=$('answer').value;return d;}
function changed(){capture();dirty=true;pendingSubmission=null;$('saveStatus').textContent='Unsaved changes…';clearTimeout(timer);timer=setTimeout(()=>save().catch(message),1200);}
function save(){clearTimeout(timer);capture();const selected=area,content=structuredClone(current().content),version=accountVersion;
 const task=queue.catch(()=>{}).then(async()=>{if(version!==accountVersion||!state)return;const draft=drafts[selected];const result=await api('drafts/'+selected,{content,revision:draft.revision},'PUT');if(version!==accountVersion)return;draft.revision=result.revision;
 if(selected===area&&JSON.stringify(current().content)===JSON.stringify(content)){dirty=false;$('saveStatus').textContent='Private draft saved.';}return result;});queue=task;return task;}
function renderEditor(){$('writingWorkspace').dataset.writingArea=area;const d=current().content;$('areaTitle').textContent=area==='question'?'Ask my tutor':W.labels[area];$('draftText').value=d.text;
 const prompts=W.prompts[area];$('guided').hidden=!prompts;if(prompts){d.step=Math.min(d.step,prompts.length-1);$('promptLabel').textContent=prompts[d.step];$('answer').value=d.answers[d.step]||'';$('stepCount').textContent=`Question ${d.step+1} of ${prompts.length}`;$('previous').disabled=d.step===0;$('next').disabled=d.step===prompts.length-1;}
 const question=area==='question';
 $('publicConsent').checked=false;$('publicWarning').hidden=true;$('submissionStatus').textContent='';
 $('draftLabel').textContent=question?'Your question':'Your text';
 $('draftNote').textContent=question?'Drafts save automatically. Nothing is sent until you choose Send question.':'Drafts save automatically and stay private until you publish.';
 $('disclosure').textContent=question?'Private by default. When AI is enabled, it processes your question text, not attachments. Avoid sensitive information.':'Submitting this work makes it public. To keep it private, save a draft.';
 $('consentLabel').textContent=question?'Make my question, attachments and AI/staff replies public (optional).':'Publish this text, guided answers and attachments on my public profile.';
 $('saveHint').textContent=question?'Saves privately without sending.':'Saves privately without publishing.';
 $('questionInformation').hidden=!question;
 $('submit').textContent=area==='question'?'Send question':'Publish submitted work';$('saveStatus').textContent=current().revision?'Private draft loaded.':'New private draft.';
 document.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.area===area)));renderFiles();renderSubmissions();}
function renderFiles(){$('attachments').replaceChildren();for(const id of current().content.files){const li=document.createElement('li'),a=document.createElement('a'),b=document.createElement('button');a.href='/api/student/files/'+id;a.textContent=state.files.find(f=>f.id===id)?.name||'Attachment';b.textContent='Remove from draft';b.className='secondary-action';b.onclick=()=>{current().content.files=current().content.files.filter(x=>x!==id);changed();renderFiles();};li.append(a,' ',b);$('attachments').append(li);}}
function showAccount(data){
 const recovered=suspendedDraft?.accountId===data.account.id?suspendedDraft:null;suspendedDraft=null;
 accountVersion++;clearTimeout(timer);dirty=false;pendingSubmission=null;state=data;drafts=Object.fromEntries(state.drafts.map(x=>[x.area,{...x,content:W.upgradeDraft(x.area,x.content)}]));
 // Keep the original revision so recovery cannot overwrite a newer saved draft.
 area=recovered?.area||'motivation';
 if(recovered)drafts[area]=recovered.draft;
 const destination=recovered?.area||requestedWork||'home';requestedWork=null;navigationBusy=false;
 $('auth').hidden=true;$('workspace').hidden=false;renderIdentity();$('profileLink').hidden=true;renderEditor();showWork(destination,false);
 if(recovered){dirty=true;$('saveStatus').textContent='Unsaved draft restored. Review it and choose Save draft.';}
 document.dispatchEvent(new CustomEvent('ketso:account-ready'));
}
async function load(){const version=accountVersion,data=await api('me',undefined,'GET');checkAccountVersion(version);showAccount(data);}
// Navigation reuses existing persisted area keys; changing a destination never creates a new draft.
function showWork(destination,focus=true){
 const home=destination==='home',donors=destination==='donors'||donorAreas.includes(destination);
 $('workspaceHome').hidden=!home;$('workNavigation').hidden=home;$('workTools').hidden=!donors;
 $('writingWorkspace').hidden=home||destination==='donors';
 $('workGroupTitle').textContent=donors?'Donors and investors':destination==='business'?'Business case development':'Help';
 if(!home&&destination!=='donors'){area=destination;renderEditor();}
 else document.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-current','false'));
 if(focus){const target=home?$('workTitle'):destination==='donors'?$('workGroupTitle'):$('areaTitle');target.focus();}
}
async function openWork(destination){
 if(!state||navigationBusy)return;
 const version=accountVersion;navigationBusy=true;
 try{
  // Stay in the editor with its text if the current save fails.
  if(dirty)await save();else await queue.catch(()=>{});
  checkAccountVersion(version);if(!state)return;
  // New input during a slow save still belongs to the source activity.
  if(dirty){message('Your latest changes are still being saved. Try opening the other task again once they are saved.');return;}
  pendingSubmission=null;showWork(destination);
 }catch(e){message(e);}finally{if(version===accountVersion)navigationBusy=false;}
}
for(const key of donorAreas){
 const b=document.createElement('button');b.type='button';b.textContent=W.labels[key];b.dataset.area=key;b.setAttribute('aria-controls','writingPanel');
 const marker=document.createElement('span');marker.className='current-section-label';marker.textContent='Current';marker.setAttribute('aria-hidden','true');b.append(marker);
 b.onclick=()=>openWork(key);$('areas').append(b);
}
$('openDonorWork').onclick=()=>openWork('donors');
$('openBusinessWork').onclick=()=>openWork('business');
$('openTutorHelp').onclick=()=>openWork('question');
$('workBack').onclick=()=>openWork('home');
$('draftText').oninput=changed;$('answer').oninput=changed;
for(const [id,delta]of [['previous',-1],['next',1]])$(id).onclick=async()=>{const oldStep=current().content.step;$('previous').disabled=true;$('next').disabled=true;try{capture();current().content.step=Math.max(0,Math.min(W.prompts[area].length-1,oldStep+delta));await saveStep();renderEditor();}catch(e){current().content.step=oldStep;renderEditor();message(e);}};
// Capture the old answer before changing steps; do not overwrite the new step with the old input.
async function saveStep(){$('answer').value=current().content.answers[current().content.step]||'';dirty=true;await save();}
$('save').onclick=()=>save().catch(message);
$('publicConsent').onchange=()=>{$('publicWarning').hidden=!$('publicConsent').checked;};
$('attachment').onchange=async()=>{const file=$('attachment').files[0];if(!file)return;const selected=area,version=accountVersion;try{
 if(current().content.files.length>=5)throw Error('Each draft can contain up to five attachments.');
 if(file.size>5*1024*1024)throw Error('Choose a file of at most 5 MB.');
 $('attachment').disabled=true;const form=new FormData();form.append('file',file);
 const r=await fetch('/api/student/files',{method:'POST',body:form}),data=await r.json();checkAccountVersion(version);if(!r.ok){if(r.status===401)clearAccount({preserveDraft:true});throw Error(data.error);}
 state.files.push(data);drafts[selected].content.files.push(data.id);
 if(area===selected){changed();renderFiles();await save();}else{const d=drafts[selected];const result=await api('drafts/'+selected,{content:d.content,revision:d.revision},'PUT');d.revision=result.revision;}
 }catch(e){message(e);}finally{if(version===accountVersion){$('attachment').disabled=false;$('attachment').value='';}}};
$('download').onclick=()=>{capture();const url=URL.createObjectURL(W.odt(area,current().content)),a=document.createElement('a');a.href=url;a.download=`KETSO-${area}.odt`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('print').onclick=()=>{capture();$('printOutput').replaceChildren();for(const line of W.paragraphs(area,current().content)){const p=document.createElement('p');p.className='writing';p.textContent=line;$('printOutput').append(p);}window.print();};
$('submit').onclick=async()=>{try{if(area!=='question'&&!$('publicConsent').checked)throw Error('Please confirm public visibility, or save a private draft.');$('submit').disabled=true;const submittedArea=area;const consent=$('publicConsent').checked;await save();pendingSubmission||=crypto.randomUUID();await api('submit',{id:pendingSubmission,area:submittedArea,revision:drafts[submittedArea].revision,publish:consent,publicConsent:consent});pendingSubmission=null;message(area==='question'?'Question saved in the staff queue. Refresh answers to check for a response.':'Submitted work is now public.');await refreshSubmissions();}catch(e){message(e);}finally{$('submit').disabled=false;}};
function renderSubmissions(){
 const expanded=new Set(Array.from($('submissions').querySelectorAll('details')).filter(el=>el.open).map(el=>el.dataset.submissionId));
 $('submissions').replaceChildren();
 $('historyTitle').textContent=area==='question'?'My questions and answers':W.labels[area]+' history';
 $('refresh').textContent=area==='question'?'Refresh answers':'Refresh history';
 const entries=state.submissions.filter(s=>s.area===area);
 if(!entries.length){const p=document.createElement('p');p.textContent=area==='question'?'Your sent questions and replies will appear here.':'Your submitted work will appear here.';$('submissions').append(p);return;}
 for(const s of entries){
  const article=document.createElement('details'),summary=document.createElement('summary');article.className='submission-history';article.dataset.submissionId=s.id;article.open=expanded.has(s.id);
  summary.textContent=(area==='question'?'Question':W.labels[s.area])+' · '+(s.public?'Public':'Private')+' · '+new Date(s.created_at*1000).toLocaleString();
  article.append(summary);
  for(const line of W.paragraphs(s.area,s.content).slice(1)){const p=document.createElement('p');p.className='writing';p.textContent=line;article.append(p);}
  for(const id of s.content.files){const a=document.createElement('a');a.href='/api/student/files/'+id;a.textContent=state.files.find(f=>f.id===id)?.name||'Download attachment';article.append(a,document.createElement('br'));}
  if(s.area==='question'){
   const ai=s.ai_answer?'AI guidance: '+s.ai_answer:({pending:'AI guidance is pending.',unavailable:'AI guidance is not configured. Your question is in the staff queue.',failed:'AI answer failed. Your question remains saved for staff review. A staff response is not guaranteed.'}[s.ai_status]||'Awaiting guidance.');
   for(const line of [ai,s.staff_answer?'KETSO staff: '+s.staff_answer:'Awaiting staff review.']){const p=document.createElement('p');p.className='writing';p.textContent=line;article.append(p);}
  }
  const b=document.createElement('button');b.type='button';b.textContent=s.public?'Make private':'Publish this submission';
  b.onclick=async()=>{if(!s.public&&!confirm('Publish this submission, attached files, AI answer and any staff replies so anyone with your profile link can read them? Your account email is not published. Remove personal details from text and files first.'))return;try{await api('visibility',{id:s.id,publish:!s.public,publicConsent:true});await refreshSubmissions();}catch(e){message(e);}};
  article.append(b);$('submissions').append(article);
 }
}
async function refreshSubmissions(){const version=accountVersion,latest=await api('me',undefined,'GET');checkAccountVersion(version);if(!state||latest.account.id!==state.account.id){showAccount(latest);return;}state.submissions=latest.submissions;$('accountName').textContent=latest.account.name;$('accountEmail').textContent=latest.account.email||'Temporarily unavailable';renderSubmissions();}
$('refresh').onclick=()=>refreshSubmissions().catch(message);
$('logout').onclick=async()=>{$('logout').disabled=true;try{if(dirty)await save();else await queue.catch(()=>{});await api('auth/logout',{});clearAccount();location.replace('/student-account/');}catch(e){message(e);}finally{$('logout').disabled=false;}};
if($('linkForm'))$('linkForm').onsubmit=async e=>{e.preventDefault();try{await save();await api('link',{token:$('courseToken').value.trim()});$('courseToken').value='';await load();message('Your existing course profile is connected.');}catch(e){message(e);}};
window.addEventListener('beforeunload',e=>{if(dirty||suspendedDraft){e.preventDefault();e.returnValue='';}});
if(!linkAction)load().catch(e=>{if(!/sign in/i.test(e.message))message(e);});

// Opaque delivery receipt is memory-only. It is not an account/session or reset token.
let emailReceipt=null;
async function checkEmailRequest(action){
 if(!emailReceipt)return;
 $('checkEmailDelivery').disabled=true;$('retryEmailDelivery').disabled=true;
 try{const data=await api('email/'+action,{receipt:emailReceipt});$('emailDeliveryStatus').textContent=data.message+(data.retry_after?' Retry cooldown: '+data.retry_after+' seconds.':'');$('retryEmailDelivery').disabled=!data.retry_allowed;}
 catch(e){$('emailDeliveryStatus').textContent=e.message;}
 finally{$('checkEmailDelivery').disabled=false;}
}
$('checkEmailDelivery').onclick=()=>checkEmailRequest('status');
$('retryEmailDelivery').onclick=()=>checkEmailRequest('retry');
