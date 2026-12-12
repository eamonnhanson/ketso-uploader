// Offline visual/behavior acceptance. No real account, file upload or enrolment.
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const activeOnly=process.argv.includes('--active-sections');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/portal-review'),R=require('../shared/portal-registry.js');
const rgb=color=>'rgb('+[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).join(', ')+')';
const writingPalette={motivation:'#386344',report:'#805329',proposal:'#9B4D21',business:'#3D5D7A',question:'#705477'};
async function openActivity(page,area){
 if(area==='question'){await page.locator('#openTutorHelp').focus();await page.keyboard.press('Enter');}
 else if(['motivation','report','proposal'].includes(area)){
  if(!await page.locator('#areas [data-area='+area+']').isVisible()){
   if(await page.locator('#workBack').isVisible())await page.locator('#workBack').click();
   await page.locator('#openDonorWork').click();
  }
  await page.locator('#areas [data-area='+area+']').focus();await page.keyboard.press('Enter');
 }else{
  if(await page.locator('#workBack').isVisible())await page.locator('#workBack').click();
  await page.locator('#openBusinessWork').focus();await page.keyboard.press('Enter');
 }
 await page.waitForFunction(value=>!document.getElementById('writingWorkspace').hidden&&document.getElementById('writingWorkspace').dataset.writingArea===value,area);
}
async function checkActive(page,selected,panel,heading,color){
 assert.equal(await selected.evaluate(el=>getComputedStyle(el).backgroundColor),rgb(color));
 assert.equal(await selected.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
 assert.equal(await selected.locator('.current-section-label').isVisible(),true);
 assert.equal(await panel.evaluate(el=>getComputedStyle(el).borderTopColor),rgb(color));
 assert.notEqual(await panel.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
 const c=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 assert.ok(1.05/(c.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)+.05)>=4.5,'active text meets WCAG AA');
 await selected.focus();assert.equal(await selected.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 assert.equal(await selected.evaluate(el=>getComputedStyle(el).outlineWidth),'3px');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'active content does not overflow');
 assert.ok(await heading.isVisible());
}
// Optional cross-repository fixture is generated from publicAcademyCourses(); never fetch live data.
async function checkContent(){
 const secureMode=process.argv.includes('--academy-submissions');
 const payload=JSON.parse(await fs.readFile(process.env.ACADEMY_CONTENT_FIXTURE,'utf8'));
 const course=payload.courses.online_tree_planting;
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});let mode='current',players=0,writes=0,signedIn=secureMode,attempts=0,fileUploads=0,withdrawals=0;const receipts=new Map();let saved=null;
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());if(request.method()!=='GET')writes++;
   if(url.hostname==='ptb-tree-map.onrender.com'){
    assert.equal(url.pathname,'/api/academy-courses');assert.equal(request.headers().cookie,undefined);assert.equal(request.headers().referer,undefined);
    if(mode==='offline')return route.abort();
    const data=JSON.parse(JSON.stringify(payload));if(mode==='old')delete data.courses.online_tree_planting.content;
    return route.fulfill({json:data,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(url.hostname==='www.youtube-nocookie.com'){players++;return route.fulfill({contentType:'text/html',body:'Offline video fixture'});}
   if(url.origin!=='https://portal.test')return route.abort();
   if(url.pathname.startsWith('/api/student/portal/lesson-')){
    const action=url.pathname.split('/').pop();
    if(!signedIn)return route.fulfill({status:401,json:{error:'Please sign in.'}});
    if(action==='lesson-progress')return route.fulfill({json:{ok:true,required_count:8,approved_required:saved?.review_status==='approved'?1:0,lessons:course.requiredLessons.map(lesson_key=>({lesson_key,status:saved?.lesson_key===lesson_key?saved.review_status:'not_submitted',submissions:saved?.lesson_key===lesson_key?[saved]:[]}))}});
    if(action==='lesson-upload'){fileUploads++;return route.fulfill({json:{ok:true,id:'academy/11111111-1111-4111-8111-111111111111/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',name:'tree.png'}});}
    if(action==='lesson-submit'){
     attempts++;const body=request.postDataJSON();assert.equal(body.publish,false);assert.equal(body.academy_student_id,undefined);
     if(receipts.has(body.request_id))assert.deepEqual(body,receipts.get(body.request_id));else receipts.set(body.request_id,body);
     saved={id:'17',portal_submission_id:body.request_id,lesson_key:body.lesson_key,caption:body.reflection,points_awarded:0,review_status:'pending',consent_given:false};
     if(attempts===1)return route.fulfill({status:503,json:{error:'Synthetic response lost.'}});
     return route.fulfill({json:{ok:true,id:'17'}});
    }
    if(action==='lesson-visibility'){withdrawals++;assert.equal(request.postDataJSON().publish,false);saved.consent_given=false;return route.fulfill({json:{ok:true}});}
    return route.fulfill({status:404,json:{error:'Unknown fixture request'}});
   }
   if(url.pathname.startsWith('/api/'))return route.fulfill({json:{students:[]}});
   const file=path.join(root,url.pathname,url.pathname.endsWith('/')?'index.html':'');
   try{return route.fulfill({body:await fs.readFile(file),contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html'});}catch{return route.fulfill({status:404,body:'Not found'});}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://portal.test/academy/online/');await page.getByText(/Select a lesson to see/).waitFor();
  assert.equal(await page.locator('details').count(),10);assert.equal(await page.locator('#courseModules>li').count(),8);
  assert.equal(await page.locator('nav a').count(),5);assert.equal(players,0);
  assert.deepEqual(await page.locator('#courseModules summary').allTextContents(),course.requiredLessons.map(id=>course.lessons[id]));
  const summary=page.locator('#courseModules summary').first();await summary.focus();await summary.press('Enter');
  assert.equal(await page.locator('#courseModules details').first().getAttribute('open'),'');
  const first=page.locator('#courseModules details').first();
  assert.equal(await first.getByRole('link',{name:'Open video on YouTube (new tab)',exact:true}).getAttribute('href'),course.content.lessons[course.requiredLessons[0]].video.url);
  await first.getByRole('button',{name:'Load video player'}).click();await page.locator('iframe').waitFor();
  assert.equal(await page.locator('iframe').count(),1);assert.doesNotMatch(await page.locator('iframe').getAttribute('src'),/autoplay/);
  await page.waitForFunction(()=>document.querySelector('iframe')?.contentWindow);assert.equal(players,1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded content must not overflow');
  const box=await page.locator('iframe').boundingBox();assert.ok(box.width<=width);
  if(secureMode){
   const form=first.locator('form');await form.waitFor({state:'visible'});
   assert.equal(await page.locator('.lesson-submission').count(),8);assert.equal(await page.locator('input[type=checkbox]:checked').count(),0);
   await form.locator('textarea').fill('Synthetic observation retained through a lost response.');
   await form.locator('input[type=file]').setInputFiles({name:'tree.png',mimeType:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])});
   await form.getByRole('button',{name:'Submit for review',exact:true}).click();
   await form.getByRole('button',{name:'Retry same submission',exact:true}).waitFor();
   assert.equal(await form.locator('textarea').isDisabled(),true);assert.match(await form.locator('textarea').inputValue(),/retained/);
   await form.getByRole('button',{name:'Retry same submission',exact:true}).click();
   await form.getByText('Submission 17 received for review. You do not need to submit it again.',{exact:true}).waitFor();
   assert.equal(fileUploads,1);assert.equal(attempts,2);assert.equal(receipts.size,1);
   assert.equal(await form.locator('textarea').inputValue(),'');assert.match(await first.textContent(),/Your lesson: pending/);
   saved.review_status='approved';saved.points_awarded=1;saved.consent_given=true;
   await page.reload();await page.getByText(/Your lesson: approved/).waitFor({state:'attached'});
   await page.locator('#courseModules summary').first().click();
   await page.getByRole('button',{name:'Withdraw publication consent'}).click();
   await page.getByRole('button',{name:'Withdraw publication consent'}).waitFor({state:'detached'});assert.equal(withdrawals,1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'submission history and form do not overflow');
   signedIn=false;await page.reload();await page.getByText('Sign in to submit work and see your personal progress.').first().waitFor({state:'attached'});
   assert.equal(await page.locator('.lesson-submission form:not([hidden])').count(),0);
  }else{assert.equal(await page.locator('.lesson-submission form:not([hidden])').count(),0);assert.equal(writes,0);}
  mode='old';await page.reload();await page.getByText(/not available from the course service yet/).waitFor();assert.equal(await page.locator('#courseModules>li').count(),8);
  mode='offline';await page.reload();await page.getByText(/Please reload to try again/).waitFor();assert.ok(await page.locator('#courseModules>li').count()>0);
  assert.deepEqual(errors,[]);assert.equal(writes,secureMode?4:0);await context.close();
 }
 console.log((secureMode?'Secure submission retry, private defaults, withdrawal and sign-in guidance; ':'')+'Academy content browser check passed at 320/390/768/1024/1440px: actual backend fixture, ten resources, eight stable lessons, keyboard details, deferred player, source fallback, old/offline API, no overflow or live writes.');
 }finally{await browser.close();}
}
(async()=>{
 if(process.argv.includes('--academy-content')||process.argv.includes('--academy-submissions'))return checkContent();
 await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});let writes=0,enabled=false,registration,signedIn=false,linked=false,pending=false,conflict=false,connects=0,failSave=false;const drafts=new Map();
  await context.route('**/*',async route=>{
   const r=route.request(),url=new URL(r.url());if(url.origin!=='https://portal.test')return route.abort();
   if(url.pathname.startsWith('/api/')){
    if(r.method()!=='GET')writes++;
    if(url.pathname.endsWith('/portal/capabilities'))return route.fulfill({json:{registration_available:enabled,reason:'Registration is temporarily unavailable. You can browse courses or sign in.'}});
    if(url.pathname.endsWith('/portal/register')){registration=r.postDataJSON();return route.fulfill({status:202,json:{message:'Synthetic registration recorded.'}});}
    if(signedIn){
     if(url.pathname.includes('/drafts/')&&r.method()==='PUT'){
      if(failSave)return route.fulfill({status:503,json:{error:'Synthetic save failure'}});
      const area=url.pathname.split('/').pop(),body=r.postDataJSON(),revision=body.revision+1;drafts.set(area,{area,revision,content:body.content});
      return route.fulfill({json:{revision}});
     }
     if(url.pathname.endsWith('/me'))return route.fulfill({json:{account:{id:'synthetic',name:'Returning learner'},drafts:[...drafts.values()],files:[],submissions:[]}});
     if(url.pathname.endsWith('/portal/intent'))return route.fulfill({status:pending?200:404,json:pending?{courses:['arboriculture_1'],consent:1,completed:0,photo_key:''}:{error:'No intent'}});
     if(url.pathname.endsWith('/portal/connect')){connects++;linked=!conflict;return route.fulfill({status:conflict?409:200,json:conflict?{error:'Identity conflict. Contact staff.'}:{student_id:'101'}});}
     if(url.pathname.endsWith('/portal/profile'))return route.fulfill({status:linked?200:404,json:linked?{student:{id:'101',full_name:'Canonical learner'},revision:0,public_profile:true,photo_key:null,photo_url:null,enrolments:[{course_key:'arboriculture_1',status:'completed'}],progress:[{course_key:'arboriculture_1',approved_lessons:3,points:17}]}:{error:'Not linked'}});
    }
    if(url.pathname.endsWith('/auth/login'))return route.fulfill({status:429,headers:{'Retry-After':'3600'},json:{error:'Too many attempts.',retry_after:3600,remaining_attempts:0}});
    return route.fulfill({status:401,json:{error:'Please sign in.'}});
   }
   let file=path.join(root,url.pathname);if(url.pathname.endsWith('/'))file=path.join(file,'index.html');
   try{const body=await fs.readFile(file);return route.fulfill({body,contentType:file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':'text/html'});}catch{return route.fulfill({status:404,body:'Not found'});}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  if(!activeOnly){
  await page.goto('https://portal.test/');await page.getByText('Registration is temporarily unavailable. You can browse courses or sign in.',{exact:true}).waitFor();
  const links=page.locator('nav[aria-label="Academy destinations"] a');assert.equal(await links.count(),5);
  assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(n=>new URL(n.href).pathname)),R.entries.map(x=>x.href));
  assert.equal(await page.locator('input[name=publicProfileConsent]').isChecked(),false);
  await page.locator('input[name=courses]').nth(0).check();await page.locator('input[name=courses]').nth(2).check();assert.equal(await page.locator('input[name=courses]:checked').count(),2);
  assert.equal(await page.locator('#registerAcademy').isDisabled(),true);assert.equal(writes,0);
  await page.screenshot({path:path.join(out,'landing-'+width+'.png'),fullPage:true});
  await page.locator('#centralRegistration').screenshot({path:path.join(out,'registration-'+width+'.png')});
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=900;c.height=600;const g=c.getContext('2d');g.fillStyle='#203A29';g.fillRect(0,0,900,600);g.fillStyle='#CF6600';g.fillRect(200,100,300,400);return c.toDataURL().split(',')[1];});
  await page.locator('#profilePhoto').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.locator('#photoEditor').waitFor({state:'visible'});await page.locator('#adaptPhoto').click();await page.locator('#photoZoom').fill('1.5');
  assert.equal(await page.locator('#photoCanvas').evaluate(c=>c.width),600);
  await page.locator('#photoEditor').screenshot({path:path.join(out,'photo-crop-'+width+'.png')});
  enabled=true;await page.reload();await page.locator('#registerAcademy:not([disabled])').waitFor();
  await page.locator('input[name=name]').fill('Synthetic Learner');await page.locator('input[name=email]').fill('learner@example.invalid');await page.locator('input[name=password]').fill('Synthetic learner password 2026!');
  await page.locator('input[name=courses]').nth(0).check();await page.locator('input[name=courses]').nth(2).check();

  await page.locator('#registerAcademy').click();await page.getByText(/Synthetic registration recorded/).waitFor();
  assert.deepEqual(registration.courses,['online_tree_planting','donor_investor_funding']);assert.equal(registration.publicProfileConsent,false);assert.equal(registration.profilePhoto,undefined);assert.equal(writes,1);
  }
  for(const tab of R.entries){
   await page.goto('https://portal.test'+tab.href);await page.locator('nav[aria-label="Academy tabs"]').waitFor();
   assert.equal(await page.locator('nav[aria-label="Academy tabs"] a').count(),5);
   assert.equal(await page.locator('nav a[aria-current=page]').getAttribute('href'),tab.href);
   const textColor=tab.id==='donors'?'#A34F10':tab.color;
   const rgb='rgb('+[1,3,5].map(i=>parseInt(textColor.slice(i,i+2),16)).join(', ')+')';
   assert.equal(await page.locator('h1').evaluate(el=>getComputedStyle(el).color),rgb);
   assert.equal(await page.locator('body').getAttribute('data-portal-section'),tab.id);
   assert.equal(await page.locator('body').evaluate(el=>el.style.getPropertyValue('--section-color')),tab.color);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow');
   await checkActive(page,page.locator('nav a[aria-current=page]'),page.locator('main'),page.locator('h1'),tab.color);
   assert.equal(await page.locator('nav .current-section-label:visible').count(),1);
   await page.screenshot({path:path.join(out,tab.id+'-'+width+'.png'),fullPage:true});
  }
  if(!activeOnly){
  await page.goto('https://portal.test/student-account/');await page.locator('#email').fill('synthetic@example.test');await page.locator('#password').fill('Synthetic password 123!');await page.locator('#authSubmit').click();
  await page.waitForFunction(()=>document.getElementById('authRetry').textContent.includes('59m')||document.getElementById('authRetry').textContent.includes('60m'));
  await page.screenshot({path:path.join(out,'login-lockout-'+width+'.png'),fullPage:true});
  }
  signedIn=true;await page.goto('https://portal.test/student-account/');await page.waitForFunction(()=>!document.getElementById('openProfileSettings').disabled);
  assert.equal(connects,1);assert.equal(await page.locator('#editAcademy input[name=name]').inputValue(),'Canonical learner');
  assert.equal(await page.locator('#editAcademy input[name=consent]').isChecked(),true);
  assert.match(await page.locator('#academyProgress').textContent(),/17 points/);
  assert.equal(await page.locator('#academyPhoto').isVisible(),false);
  assert.equal(await page.locator('#courseToken,input[name=token]').count(),0);
  await page.screenshot({path:path.join(out,'signed-in-'+width+'.png'),fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'signed-in workspace does not overflow');
  assert.equal(await page.locator('#profileSettings').isVisible(),false);assert.equal(await page.locator('#writingWorkspace').isVisible(),false);
  await openActivity(page,'motivation');await page.locator('#draftText').fill('Retained private writing — synthetic fixture');
  for(const [area,color] of Object.entries(writingPalette)){
   await openActivity(page,area);
   if(['motivation','report','proposal'].includes(area)){
    const button=page.locator('#areas [data-area='+area+']');
    assert.equal(await page.locator('#areas [aria-current=true]').count(),1);
    assert.equal(await button.getAttribute('aria-controls'),'writingPanel');
    await checkActive(page,button,page.locator('#writingPanel'),page.locator('#areaTitle'),color);
   }else{
    assert.equal(await page.locator('#workTools').isVisible(),false);
    assert.equal(await page.locator('#writingPanel').evaluate(el=>getComputedStyle(el).borderTopColor),rgb(color));
    assert.notEqual(await page.locator('#writingPanel').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
   }
   assert.equal(await page.locator('#areaTitle').evaluate(el=>getComputedStyle(el).color),rgb(color));
   assert.equal(await page.locator('#publicConsent').isChecked(),false);
   assert.equal(await page.locator('#writingPanel').getAttribute('aria-labelledby'),'areaTitle');
   assert.equal(await page.locator('#areas button:not([aria-current=true]) .current-section-label:visible').count(),0);
   await page.locator('#writingWorkspace').screenshot({path:path.join(out,'writing-'+area+'-'+width+'.png')});
  }
  await openActivity(page,'motivation');
  await page.waitForFunction(()=>document.querySelector('#writingWorkspace').dataset.writingArea==='motivation');
  assert.equal(await page.locator('#draftText').inputValue(),'Retained private writing — synthetic fixture');
  failSave=true;await page.locator('#draftText').fill('Retained edit after a failed save');await page.locator('#areas [data-area=report]').click();
  await page.getByText('Synthetic save failure',{exact:true}).waitFor();
  assert.equal(await page.locator('#writingWorkspace').getAttribute('data-writing-area'),'motivation','failed save does not switch theme or area');
  assert.equal(await page.locator('#areas [aria-current=true]').getAttribute('data-area'),'motivation');failSave=false;await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='Private draft saved.');
  pending=true;await page.reload();await page.locator('#completeAcademy').waitFor({state:'visible'});
  assert.equal(await page.locator('#completeAcademy input[name=consent]').isChecked(),true);
  assert.equal(await page.locator('#pendingPhoto').isVisible(),false);assert.equal(connects,1);
  pending=false;linked=false;conflict=true;await page.reload();await page.getByText('Identity conflict. Contact staff.',{exact:true}).waitFor();
  assert.equal(await page.locator('#prepareAcademy').isVisible(),false);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log((activeOnly?'Focused active-section check':'Portal check')+' passed at 320/390/768/1024/1440px: five Academy themes and three grouped work destinations, five preserved writing areas, active donor-task fill/markers, AA contrast, keyboard focus/activation, matched panels, retained drafts, save-failure state and no overflow. Screenshots saved.');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
