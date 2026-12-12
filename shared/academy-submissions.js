/* Session-only Academy work. No tokens, browser identity or points sent to the server. */
(function(global){
 const api='/api/student/portal/';
 async function request(action,options={}){
  const response=await fetch(api+action,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(options.body instanceof FormData?120000:25000),...options});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error||'The request could not complete.'),{status:response.status});
  return data;
 }
 const post=(action,body)=>request(action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let progress;
 const mounts=[];
 function el(tag,text){const node=document.createElement(tag);if(text)node.textContent=text;return node;}
 function guidance(host,error){
  const p=el('p',error.status===401?'Sign in to submit work and see your personal progress.':error.status===404?'Link your Academy profile in My profile and support, then return here.':'Personal progress is unavailable. Your entries are retained; try again later.');
  const a=el('a','My profile and support');a.href='/student-account/';p.append(' ',a);host.append(p);
 }
 async function refresh(){
  progress=await request('lesson-progress');
  for(const entry of mounts)entry.update(progress);
  return progress;
 }
 function mount(host,key){
  const section=el('section');section.className='lesson-submission';host.append(section);
  const state=el('p','Loading your personal progress…');state.setAttribute('role','status');section.append(state);
  const history=el('div');section.append(history);
  const form=el('form');form.hidden=true;
  const textLabel=el('label','Your reflection (up to 10,000 characters)');
  const text=el('textarea');text.maxLength=10000;text.rows=5;textLabel.append(text);
  const fileLabel=el('label','Optional evidence: JPG, PNG, PDF or TXT, up to 2 MB');
  const file=el('input');file.type='file';file.accept='.jpg,.jpeg,.png,.pdf,.txt';fileLabel.append(file);
  const consentLabel=el('label');const consent=el('input');consent.type='checkbox';
  consentLabel.append(consent,' Optional: I consent to public display of this reflection, attachment and name after staff approval. My account email is not published. Remove personal details from my text and files before publishing. Downloaded copies cannot be recalled.');
  const note=el('p','Private by default: only you and authorized reviewers can access this work. Views and quiz openings do not earn points.');
  const button=el('button','Submit for review');button.type='submit';
  const result=el('p');result.setAttribute('role','status');
  form.append(textLabel,fileLabel,consentLabel,note,button,result);section.append(form);
  let requestId=null,uploaded=null,snapshot=null,busy=false;
  function update(data){
   const lesson=data.lessons.find(x=>x.lesson_key===key);if(!lesson)return;
   state.textContent=`Your lesson: ${lesson.status.replaceAll('_',' ')}. Approved required lessons: ${data.approved_required} of ${data.required_count}.`;
   form.hidden=false;history.replaceChildren();
   for(const submission of lesson.submissions){
    const row=el('p',`Submission ${submission.id}: ${submission.review_status}; ${submission.points_awarded||0} points. ${submission.rejected_reason||''}`);
    if(submission.portal_submission_id){
     row.append(' ',el('span',submission.caption||''));
     if(submission.has_private_file){const a=el('a','Download your evidence');a.href=api+'lesson-file?review_id='+encodeURIComponent(submission.id);row.append(' ',a);}
     if(submission.consent_given){
      const withdraw=el('button','Withdraw publication consent');withdraw.type='button';
      withdraw.addEventListener('click',async()=>{withdraw.disabled=true;try{await post('lesson-visibility',{review_id:submission.id,publish:false});await refresh();}catch(e){result.textContent=e.message;withdraw.disabled=false;}});row.append(' ',withdraw);
     }
    }
    history.append(row);
   }
  }
  file.addEventListener('change',()=>{uploaded=null;});
  mounts.push({update});
  // One progress read for all lesson forms; requests remain independent of the private AI workspace.
  if(!progress)progress=request('lesson-progress');
  Promise.resolve(progress).then(update).catch(error=>{state.textContent='';guidance(section,error);});
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(busy)return;
   if(!text.value.trim()&&!file.files[0]){result.textContent='Add a reflection or a file.';return;}
   if(file.files[0]?.size>2*1024*1024){result.textContent='Use a file up to 2 MB.';return;}
   busy=true;button.disabled=true;text.disabled=true;file.disabled=true;consent.disabled=true;
   result.textContent=file.files[0]&&!uploaded?'Uploading evidence and submitting for review…':'Submitting for review…';
   requestId ||= crypto.randomUUID();
   snapshot ||= {request_id:requestId,lesson_key:key,reflection:text.value,publish:consent.checked,publicConsent:consent.checked};
   try{
    if(file.files[0]&&!uploaded){const body=new FormData();body.append('file',file.files[0]);uploaded=await request('lesson-upload?lesson='+encodeURIComponent(key),{method:'POST',body});}
    const receipt=await post('lesson-submit',{...snapshot,file_id:uploaded?.id||null});
    result.textContent=`Submission ${receipt.id} received for review. You do not need to submit it again.`;
    text.value='';file.value='';consent.checked=false;requestId=null;uploaded=null;snapshot=null;
    text.disabled=false;file.disabled=false;consent.disabled=false;button.textContent='Submit for review';
    try{await refresh();}catch{result.textContent+=' Progress refresh failed; reload to check status.';}
   }catch(error){
    result.textContent=error.message+' Your entries are retained. Retry sends the same submission; copy your reflection before reloading to check history or start different work.';
    button.textContent='Retry same submission';
    if([400,413,415].includes(error.status)){
     text.disabled=false;file.disabled=false;consent.disabled=false;requestId=null;snapshot=null;
     result.textContent=error.message+' Correct the entries and submit again.';button.textContent='Submit for review';
    }
   }finally{busy=false;button.disabled=false;}
  });
 }
 global.KetsoAcademySubmissions={mount};
})(window);
