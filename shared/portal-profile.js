(()=>{
 const $=id=>document.getElementById(id);
 let revision,accountVersion=0,loading=false,savedProfile=null,settingsReturnFocus=null;
 const identity=(status,student)=>document.dispatchEvent(new CustomEvent('ketso:profile-state',{detail:{status,student}}));
 const courseInfo=key=>KetsoPortal.entries.find(entry=>entry.course===key);
 const courseName=key=>courseInfo(key)?.title||key;
 const node=(tag,text,className)=>{const element=document.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;};
 function settingsEnabled(enabled){$('openProfileSettings').disabled=!enabled;$('editProfilePhoto').disabled=!enabled;}
 function resetSettings(){
  $('editAcademy').elements.name.value=savedProfile?.student.full_name||'';
  $('editAcademy').elements.consent.checked=savedProfile?.public_profile===true;
  replacement.reset();
 }
 function closeSettings(restoreFocus=true){
  resetSettings();$('profileSettings').hidden=true;$('openProfileSettings').setAttribute('aria-expanded','false');
  if(restoreFocus&&settingsReturnFocus&&!settingsReturnFocus.disabled)settingsReturnFocus.focus();
  settingsReturnFocus=null;
 }
 function openSettings(photo=false){
  if(!savedProfile)return;
  if($('profileSettings').hidden){resetSettings();$('profileSettingsStatus').textContent='';}
  settingsReturnFocus=photo?$('editProfilePhoto'):$('openProfileSettings');
  $('profileSettings').hidden=false;$('editAcademy').hidden=false;$('openProfileSettings').setAttribute('aria-expanded','true');
  if(photo){$('replacePhoto').focus();$('replacePhoto').click();}else $('editAcademy').elements.name.focus();
 }
 function failure(error){
  if(error.stale)return;
  identity('unavailable');$('academyStatus').textContent=error.message;$('loadAcademy').hidden=false;
  if($('workspaceHome').hidden)$('profileSettingsStatus').textContent=error.message+' Return to My workspace to try loading your courses again.';
 }
 function clearProfile(){
  revision=undefined;savedProfile=null;settingsReturnFocus=null;settingsEnabled(false);
  $('profileSettings').hidden=true;$('openProfileSettings').setAttribute('aria-expanded','false');$('profileSettingsStatus').textContent='';
  $('editAcademy').hidden=true;$('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;
  // Pending mutations belong to the previous account; its disabled controls must not carry over.
  for(const [form,selector] of [['editAcademy','button[type=submit]'],['completeAcademy','button:last-child']]){
   const button=$(form).querySelector(selector);if(button)button.disabled=false;
  }
  $('editAcademy').elements.name.value='';$('editAcademy').elements.consent.checked=false;
  $('completeAcademy').elements.confirm.checked=false;$('completeAcademy').elements.consent.checked=false;
  $('pendingCourses').textContent='';$('prepareCourses').querySelectorAll('input').forEach(input=>input.checked=false);
  $('academyEnrolments').replaceChildren();$('academyProgress').replaceChildren();
  for(const id of ['academyPhoto','accountPhoto','pendingPhoto']){$(id).removeAttribute('src');$(id).hidden=true;}
  $('accountPhotoFallback').textContent='Photo';$('accountPhotoFallback').hidden=false;
  $('profileLink').hidden=true;$('loadAcademy').hidden=true;prepared.reset();replacement.reset();
 }
 async function call(path,body,method='POST'){
  const version=accountVersion,response=await fetch('/api/student/portal/'+path,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'}),data=await response.json();
  // An old profile response must not relabel or populate a newly signed-in account.
  if(version!==accountVersion)throw Object.assign(Error('Account changed.'),{stale:true});
  if(response.status===401){document.dispatchEvent(new CustomEvent('ketso:session-expired'));throw Object.assign(Error(data.error||'Please sign in.'),{stale:true});}
  if(!response.ok)throw Object.assign(Error(data.error||'Academy service unavailable.'),{status:response.status});return data;
 }
 function renderCourses(enrolments){
  const target=$('academyEnrolments');target.replaceChildren();
  if(!enrolments.length){target.append(node('p','You are not enrolled in a course yet. Use Enrol in another course to get started.'));return;}
  for(const enrolment of enrolments){
   const card=node('article',undefined,'student-course-card'),registry=courseInfo(enrolment.course_key);
   card.append(node('h3',courseName(enrolment.course_key)));
   const status=enrolment.status||'Status unavailable';
   card.append(node('p',(enrolment.cohort?'Cohort '+enrolment.cohort+' · ':'')+status,'course-status'));
   const personal=enrolment.enrollment_token?'/academy-onboarding/?token='+encodeURIComponent(enrolment.enrollment_token)+'&course_key='+encodeURIComponent(enrolment.course_key):null;
   const primary=enrolment.course_key==='online_tree_planting'&&registry?registry.href:personal||registry?.href;
   if(primary){
    const link=node('a',enrolment.status==='active'?'Continue course':'View course','course-continue');link.href=primary;card.append(link);
    if(registry&&primary!==registry.href){const overview=node('a','Course overview','course-overview');overview.href=registry.href;card.append(overview);}
   }else card.append(node('p','Contact KETSO for your course link.'));
   target.append(card);
  }
 }
 const statusName=status=>({approved:'Completed',pending:'Awaiting review',rejected:'Changes needed',not_submitted:'Not submitted'}[status]||'Status unavailable');
 function renderProgress(data){
  const target=$('academyProgress');target.replaceChildren();
  const courses=[...(data.progress||[])];
  // Old backends omit courses with no reviewed work. Show their absence honestly until the detail contract is available.
  for(const enrolment of data.enrolments||[])if(!courses.some(item=>item.course_key===enrolment.course_key))courses.push({course_key:enrolment.course_key,approved_lessons:0,points:0});
  if(!courses.length){target.append(node('p','Your course progress will appear here after you enrol.'));return;}
  for(const course of courses){
   const card=node('article',undefined,'student-progress-card');card.append(node('h3',courseName(course.course_key)));
   const detailed=data.progress_version===2&&Array.isArray(course.lessons)&&Array.isArray(course.point_entries);
   const completion=detailed&&Number.isInteger(course.required_count)&&course.required_count>0&&Number.isInteger(course.approved_required);
   if(detailed){
    const lessons=node('details',undefined,'progress-lessons');
    lessons.append(node('summary',completion?course.approved_required+' of '+course.required_count+' lessons completed':'Course completion details'));
    if(completion){
     const list=node('ul',undefined,'progress-lesson-list');
     for(const lesson of course.lessons){const item=node('li');item.append(node('span',lesson.name),node('span',statusName(lesson.status),'progress-review-status'));list.append(item);}
     lessons.append(list);
    }else lessons.append(node('p','A required lesson list is not available for this course. Recorded approvals and points are shown below.'));
    lessons.append(node('p','Each required lesson counts once when approved. Additional or historical activities can earn points without increasing course completion.','progress-explanation'));
    const points=node('details',undefined,'progress-points');points.append(node('summary',course.points+' '+(course.points===1?'point':'points')+' earned'));
    if(course.point_entries.length){
     const list=node('ul',undefined,'progress-point-list');
     for(const entry of course.point_entries){
      const item=node('li'),description=node('div');description.append(node('strong',entry.lesson_name||'Recorded activity'));
      const labels=['Approved',entry.required?'Required lesson':'Additional or historical activity'];
      if(entry.awarded_at){const date=new Date(entry.awarded_at);if(!Number.isNaN(date.getTime()))labels.push(date.toLocaleDateString());}
      description.append(node('span',labels.join(' · '),'point-entry-meta'));
      if(entry.points===0)description.append(node('span','No points were recorded for this approval.','point-entry-meta'));
      item.append(description,node('strong',entry.points+' '+(entry.points===1?'point':'points'),'point-entry-value'));list.append(item);
     }
     points.append(list);
    }else points.append(node('p','No approved contributions have been recorded for this course yet.'));
    points.append(node('p','These are the points recorded with your approved submissions. More than one approved submission can contribute points for the same lesson. Older approvals may follow earlier award rules.','progress-explanation'));
    card.append(lessons,points);
   }else{
    card.append(node('p',course.approved_lessons+' approved '+(course.approved_lessons===1?'lesson item':'lesson items')+' · '+course.points+' '+(course.points===1?'point':'points'),'progress-total'));
    card.append(node('p','Detailed progress is temporarily unavailable. This approved-item count may include additional or historical activities; it is not a course completion percentage.','progress-explanation'));
   }
   target.append(card);
  }
 }
 function renderPortrait(data){
  const fallback=$('accountPhotoFallback');fallback.textContent=data.student.full_name.trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toUpperCase()||'Photo';
  const source=data.photo_key?'/api/student/portal/photo?revision='+encodeURIComponent(data.revision):data.photo_url;
  for(const id of ['academyPhoto','accountPhoto']){const image=$(id);image.hidden=!source;if(source)image.src=source;else image.removeAttribute('src');}
  fallback.hidden=!!source;
 }
 async function load(){
  const data=await call('profile',null,'GET');revision=data.revision;savedProfile=data;
  $('editAcademy').hidden=false;$('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;
  resetSettings();renderCourses(data.enrolments||[]);renderProgress(data);renderPortrait(data);settingsEnabled(true);
  $('profileLink').href='/student-profile/?student_id='+encodeURIComponent(data.student.id);$('profileLink').hidden=false;
  identity('ready',data.student);$('academyStatus').textContent='';$('loadAcademy').hidden=true;$('profileSettingsStatus').textContent='';
 }
 async function review(){
  try{
   const data=await call('intent',null,'GET');if(data.completed)return false;
   $('completeAcademy').hidden=false;$('prepareAcademy').hidden=true;
   $('pendingCourses').textContent=data.courses.map(courseName).join(' · ')||'No courses selected.';
   $('completeAcademy').elements.consent.checked=!!data.consent;
   $('pendingPhoto').hidden=!data.photo_key;if(data.photo_key)$('pendingPhoto').src='/api/student/portal/photo?pending=1';identity('pending');return true;
  }catch(error){if(error.status!==404)throw error;return false;}
 }
 async function sync(){
  if(loading)return;loading=true;const version=accountVersion;
  try{
   identity('loading');settingsEnabled(false);savedProfile=null;$('profileSettings').hidden=true;
   $('academyStatus').textContent='Loading your courses…';$('loadAcademy').hidden=true;
   $('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;$('editAcademy').hidden=true;
   // Review explicit registration choices before linking, so consent is not inferred over them.
   if(await review()){$('academyStatus').textContent='Review your saved choices and confirm enrolment.';return;}
   try{await load();}catch(error){
    if(error.status!==404)throw error;
    try{await call('connect',{});await load();}catch(error){if(error.status!==404)throw error;identity('unlinked');$('prepareAcademy').hidden=false;$('academyStatus').textContent='Choose your Academy registration preferences. A photo is optional.';}
   }
  }catch(error){failure(error);}finally{if(version===accountVersion)loading=false;}
 }
 document.addEventListener('ketso:account-ready',()=>{accountVersion++;loading=false;clearProfile();sync();});
 document.addEventListener('ketso:account-cleared',()=>{accountVersion++;loading=false;clearProfile();});
 $('loadAcademy').onclick=sync;
 $('reviewAcademy').onclick=()=>review().catch(failure);
 $('openProfileSettings').onclick=()=>openSettings();$('editProfilePhoto').onclick=()=>openSettings(true);
 $('cancelProfileSettings').onclick=()=>{closeSettings();$('profileSettingsStatus').textContent='';};
 $('accountPhoto').onerror=()=>{$('accountPhoto').hidden=true;$('accountPhotoFallback').hidden=false;};
 $('academyPhoto').onerror=()=>{$('academyPhoto').hidden=true;};
 $('completeAcademy').onsubmit=async event=>{
  event.preventDefault();const button=event.target.querySelector('button:last-child'),version=accountVersion;button.disabled=true;
  try{await call('complete',{confirm:event.target.elements.confirm.checked,consent:event.target.elements.consent.checked});await load();}
  catch(error){failure(error);}finally{if(version===accountVersion)button.disabled=false;}
 };
 $('editAcademy').onsubmit=async event=>{
  event.preventDefault();const button=event.target.querySelector('button[type=submit]'),version=accountVersion;
  let phase='prepare';
  if(button)button.disabled=true;$('profileSettingsStatus').textContent='Saving changes…';
  try{
   const body={name:event.target.elements.name.value,consent:event.target.elements.consent.checked,revision,profilePhoto:replacement()};
   phase='saving';await call('profile',body,'PUT');
   phase='reload';await load();closeSettings();$('profileSettingsStatus').textContent='Profile changes saved.';
  }catch(error){
   if(!error.stale){
    if(phase==='reload'||phase==='saving'&&(!error.status||error.status>=500)){
     const message=phase==='reload'?'Your profile changes were saved, but the updated profile could not be loaded.':'Your profile update could not be confirmed.';
     savedProfile=null;revision=undefined;settingsEnabled(false);$('profileSettings').hidden=true;$('editAcademy').hidden=true;$('openProfileSettings').setAttribute('aria-expanded','false');
     identity('unavailable');$('academyStatus').textContent=message+' Refresh your profile before making more changes.';$('loadAcademy').hidden=false;
     $('profileSettingsStatus').textContent=message+($('workspaceHome').hidden?' Return to My workspace and choose Try again under My courses before making more changes.':' Choose Try again under My courses before making more changes.');
    }else if(error.status===409){
     $('loadAcademy').hidden=false;
     $('profileSettingsStatus').textContent='Your profile could not be saved because its current details conflict with this update. Your edits are still shown. '+($('workspaceHome').hidden?'Return to My workspace and choose Try again under My courses to reload before editing again.':'Choose Try again under My courses to reload before editing again.');
    }else $('profileSettingsStatus').textContent=error.message;
   }
  }
  finally{if(version===accountVersion&&button)button.disabled=false;}
 };

 function photoEditor(id){
  let photo=null,version=0,decoding=false,problem='';const input=$(id),box=node('div',undefined,'portal-crop'),canvas=document.createElement('canvas'),help=node('p','JPG, PNG or WebP, up to 5 MB. Preview your photo below. Use Adjust crop to change the framing.'),button=node('button','Adjust crop'),controls=document.createElement('div');
  box.hidden=true;canvas.width=canvas.height=600;button.type='button';controls.hidden=true;button.setAttribute('aria-expanded','false');button.onclick=()=>{controls.hidden=!controls.hidden;button.setAttribute('aria-expanded',String(!controls.hidden));};
  const ranges=[['Zoom',1,3,1],['Horizontal position',0,1,.5],['Vertical position',0,1,.5]].map(([title,min,max,value])=>{const label=document.createElement('label'),range=document.createElement('input');range.type='range';range.min=min;range.max=max;range.step=.01;range.value=value;label.append(document.createTextNode(title),range);controls.append(label);return range;});
  function draw(){if(!photo)return;const side=Math.min(photo.width,photo.height)/Number(ranges[0].value);canvas.getContext('2d').drawImage(photo,(photo.width-side)*ranges[1].value,(photo.height-side)*ranges[2].value,side,side,0,0,600,600);}ranges.forEach(range=>range.oninput=draw);
  const photoError=message=>{$(id==='replacePhoto'?'profileSettingsStatus':'academyStatus').textContent=message;};
  input.onchange=()=>{
   const current=++version,file=input.files[0];photo=null;decoding=false;problem='';box.hidden=true;if(!file)return;
   if(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){problem='Choose a JPG, PNG or WebP photograph up to 5 MB.';photoError(problem);return;}
   decoding=true;
   const url=URL.createObjectURL(file),image=new Image();
   image.onload=()=>{URL.revokeObjectURL(url);if(current!==version)return;decoding=false;photo=image;box.hidden=false;draw();photoError('');};
   image.onerror=()=>{URL.revokeObjectURL(url);if(current===version){decoding=false;problem='This photograph could not be opened. Please choose another file.';photoError(problem);}};image.src=url;
  };
  box.append(help,canvas,button,controls);input.parentElement.after(box);
  const value=()=>{if(problem)throw Error(problem);if(decoding)throw Error('Please wait for the photo preview before saving.');return photo?canvas.toDataURL('image/jpeg',.8):undefined;};
  value.reset=()=>{version++;photo=null;decoding=false;problem='';input.value='';box.hidden=true;controls.hidden=true;button.setAttribute('aria-expanded','false');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);ranges.forEach((range,index)=>range.value=index===0?1:.5);};
  return value;
 }
 const prepared=photoEditor('preparePhoto'),replacement=photoEditor('replacePhoto');
 for(const entry of KetsoPortal.entries.filter(entry=>entry.course)){const label=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.name='courses';checkbox.value=entry.course;label.append(checkbox,document.createTextNode(entry.title));$('prepareCourses').append(label);}
 $('prepareAcademy').onsubmit=async event=>{event.preventDefault();try{await call('prepare',{courses:new FormData(event.target).getAll('courses'),profilePhoto:prepared(),publicProfileConsent:false});await sync();}catch(error){failure(error);}};
 settingsEnabled(false);
})();
