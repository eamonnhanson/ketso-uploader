(()=>{
 const $=id=>document.getElementById(id);let revision,accountVersion=0;
 const identity=(status,student)=>document.dispatchEvent(new CustomEvent('ketso:profile-state',{detail:{status,student}}));
 function failure(e){if(e.stale)return;identity('unavailable');$('academyStatus').textContent=e.message;}
 function clearProfile(){revision=undefined;$('editAcademy').hidden=true;$('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;$('editAcademy').elements.name.value='';$('editAcademy').elements.consent.checked=false;$('completeAcademy').elements.confirm.checked=false;$('completeAcademy').elements.consent.checked=false;$('pendingCourses').textContent='';$('prepareCourses').querySelectorAll('input').forEach(input=>input.checked=false);$('academyEnrolments').replaceChildren();$('academyProgress').textContent='';$('academyPhoto').removeAttribute('src');$('pendingPhoto').removeAttribute('src');prepared.reset();replacement.reset();}
 async function call(path,body,method='POST'){
  const version=accountVersion,r=await fetch('/api/student/portal/'+path,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store'}),data=await r.json();
  // An old profile response must not relabel a newly signed-in account.
  if(version!==accountVersion)throw Object.assign(Error('Account changed.'),{stale:true});
  if(r.status===401){document.dispatchEvent(new CustomEvent('ketso:session-expired'));throw Object.assign(Error(data.error||'Please sign in.'),{stale:true});}
  if(!r.ok)throw Object.assign(Error(data.error||'Academy service unavailable.'),{status:r.status});return data;
 }
 async function load(){const data=await call('profile',null,'GET');revision=data.revision;$('editAcademy').hidden=false;$('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;$('editAcademy').elements.name.value=data.student.full_name;$('editAcademy').elements.consent.checked=data.public_profile;$('academyEnrolments').replaceChildren();for(const e of data.enrolments){const line=document.createElement(e.enrollment_token?'a':'p');line.textContent=(KetsoPortal.entries.find(c=>c.course===e.course_key)?.title||e.course_key)+(e.cohort?' — '+e.cohort:'')+': '+e.status;if(e.enrollment_token)line.href='/academy-onboarding/?token='+encodeURIComponent(e.enrollment_token)+'&course_key='+encodeURIComponent(e.course_key);$('academyEnrolments').append(line,document.createElement('br'));}$('academyProgress').textContent=(data.progress||[]).map(p=>(KetsoPortal.entries.find(e=>e.course===p.course_key)?.title||p.course_key)+': '+p.approved_lessons+' approved lessons, '+p.points+' points').join(' · ');$('academyPhoto').hidden=!(data.photo_key||data.photo_url);if(data.photo_key||data.photo_url)$('academyPhoto').src=data.photo_key?'/api/student/portal/photo':data.photo_url;$('profileLink').href='/student-profile/?student_id='+encodeURIComponent(data.student.id);identity('ready',data.student);$('academyStatus').textContent='Your Academy profile is loaded.';}
 async function review(){
  try{const d=await call('intent',null,'GET');if(d.completed)return false;
   $('completeAcademy').hidden=false;$('prepareAcademy').hidden=true;
   $('pendingCourses').textContent=d.courses.map(c=>KetsoPortal.entries.find(e=>e.course===c)?.title||c).join(' · ')||'No courses selected.';
   $('completeAcademy').elements.consent.checked=!!d.consent;
   $('pendingPhoto').hidden=!d.photo_key;if(d.photo_key)$('pendingPhoto').src='/api/student/portal/photo?pending=1';identity('pending');return true;
  }catch(e){if(e.status!==404)throw e;return false;}
 }
 let loading=false;
 async function sync(){if(loading)return;loading=true;const version=accountVersion;try{
  identity('loading');
  $('academyStatus').textContent='Loading your Academy profile…';
  $('prepareAcademy').hidden=true;$('completeAcademy').hidden=true;$('editAcademy').hidden=true;
  // Review explicit registration choices before linking, so consent is not inferred over them.
  if(await review()){$('academyStatus').textContent='Review your saved choices and confirm enrolment.';return;}
  try{await load();}catch(e){if(e.status!==404)throw e;
   try{await call('connect',{});await load();}catch(e){if(e.status!==404)throw e;identity('unlinked');$('prepareAcademy').hidden=false;$('academyStatus').textContent='Choose your Academy registration preferences. A photo is optional.';}
  }
 }catch(e){failure(e);}finally{if(version===accountVersion)loading=false;}}
 document.addEventListener('ketso:account-ready',()=>{accountVersion++;loading=false;clearProfile();sync();});
 document.addEventListener('ketso:account-cleared',()=>{accountVersion++;loading=false;clearProfile();});
 $('loadAcademy').onclick=sync;
 $('reviewAcademy').onclick=()=>review().catch(failure);
 $('completeAcademy').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button:last-child');button.disabled=true;try{await call('complete',{confirm:e.target.elements.confirm.checked,consent:e.target.elements.consent.checked});await load();}catch(e){failure(e);}finally{button.disabled=false;}};
 $('editAcademy').onsubmit=async e=>{e.preventDefault();try{await call('profile',{name:e.target.elements.name.value,consent:e.target.elements.consent.checked,revision,profilePhoto:replacement()},'PUT');await load();}catch(e){failure(e);}};

 function photoEditor(id){
  let photo=null,version=0;const input=$(id),box=document.createElement('div'),canvas=document.createElement('canvas'),help=document.createElement('p'),button=document.createElement('button'),controls=document.createElement('div');
  box.hidden=true;box.className='portal-crop';canvas.width=canvas.height=600;help.textContent='JPG, PNG or WebP, up to 5 MB. Automatic 600 px crop. Use Adapt crop to adjust.';button.type='button';button.textContent='Adapt crop';controls.hidden=true;button.onclick=()=>controls.hidden=!controls.hidden;
  const ranges=[['Zoom',1,3,1],['Horizontal position',0,1,.5],['Vertical position',0,1,.5]].map(([title,min,max,value])=>{const label=document.createElement('label'),r=document.createElement('input');r.type='range';r.min=min;r.max=max;r.step=.01;r.value=value;label.append(document.createTextNode(title),r);controls.append(label);return r;});
  function draw(){if(!photo)return;const side=Math.min(photo.width,photo.height)/Number(ranges[0].value);canvas.getContext('2d').drawImage(photo,(photo.width-side)*ranges[1].value,(photo.height-side)*ranges[2].value,side,side,0,0,600,600);}ranges.forEach(r=>r.oninput=draw);
  input.onchange=()=>{const current=++version,f=input.files[0];photo=null;box.hidden=true;if(!f)return;if(f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type)){$('academyStatus').textContent='Choose a JPG, PNG or WebP photograph up to 5 MB.';return;}const url=URL.createObjectURL(f),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);if(current!==version)return;photo=img;box.hidden=false;draw();};img.onerror=()=>URL.revokeObjectURL(url);img.src=url;};
  box.append(help,canvas,button,controls);input.parentElement.after(box);
  const value=()=>photo?canvas.toDataURL('image/jpeg',.8):undefined;
  value.reset=()=>{version++;photo=null;input.value='';box.hidden=true;controls.hidden=true;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);ranges.forEach((range,index)=>range.value=index===0?1:.5);};
  return value;
 }
 const prepared=photoEditor('preparePhoto'),replacement=photoEditor('replacePhoto');
 for(const e of KetsoPortal.entries.filter(e=>e.course)){const label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.name='courses';c.value=e.course;label.append(c,document.createTextNode(e.title));$('prepareCourses').append(label);}
 $('prepareAcademy').onsubmit=async e=>{e.preventDefault();try{await call('prepare',{courses:new FormData(e.target).getAll('courses'),profilePhoto:prepared(),publicProfileConsent:false});await sync();}catch(e){failure(e);}};
})();
