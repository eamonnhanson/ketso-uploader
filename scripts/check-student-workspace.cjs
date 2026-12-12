// Browser acceptance uses intercepted fixtures only; no production writes or network.
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),questionOnly=process.argv.includes('--question-ux'),aiOnly=process.argv.includes('--ai-status'),identityOnly=process.argv.includes('--account-identity')||process.argv.includes('--dashboard');


async function openActivity(page,area){
 if(area==='question')await page.locator('#openTutorHelp').click();
 else if(['motivation','report','proposal'].includes(area)){
  if(!await page.locator('#areas [data-area='+area+']').isVisible()){
   if(await page.locator('#workBack').isVisible())await page.locator('#workBack').click();
   await page.locator('#openDonorWork').click();
  }
  await page.locator('#areas [data-area='+area+']').click();
 }else{
  if(await page.locator('#workBack').isVisible())await page.locator('#workBack').click();
  await page.locator('#openBusinessWork').click();
 }
 await page.waitForFunction(value=>!document.getElementById('writingWorkspace').hidden&&document.getElementById('writingWorkspace').dataset.writingArea===value,area);
}
async function expandHistory(page){
 const summaries=page.locator('#submissions > details:not([open]) > summary');
 while(await summaries.count())await summaries.first().click();
}

async function checkAccountIdentity(browser){
 // Each browser context has its own synthetic session. No account data comes from a form or storage.
 const records={
  a:{account:{id:'11111111-1111-4111-8111-111111111111',name:'Alex Student',email:'alex.a@example.test',legacy_student_id:'101'},student:{id:'101',full_name:'Academy learner A'},linked:true},
  b:{account:{id:'22222222-2222-4222-8222-222222222222',name:'Alex Student',email:'alex.b@example.test',legacy_student_id:'202'},student:{id:'202',full_name:'Academy learner B'},linked:true},
  c:{account:{id:'33333333-3333-4333-8333-333333333333',name:'New learner',email:'new@example.test',legacy_student_id:null},student:{id:'303',full_name:'New Academy learner'},linked:false}
 };
 const errors=[],writes=[];
 async function open(session){
  const context=await browser.newContext({viewport:{width:390,height:900}});
  if(session)await context.addCookies([{name:'fixture-session',value:session,url:'https://ketso.test',secure:true,httpOnly:true,sameSite:'Strict'}]);
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!=='https://ketso.test')return route.abort();
   const json=(data,status=200,headers={})=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
   if(url.pathname.startsWith('/api/student/')){
    const endpoint=url.pathname.slice('/api/student/'.length),headers=await request.allHeaders(),key=headers.cookie?.match(/(?:^|;\s*)fixture-session=([abc])(?:;|$)/)?.[1],record=records[key];
    if(endpoint.startsWith('public/'))return json({account:{name:'Published learner'},submissions:[]});
    if(endpoint.startsWith('portal/public-profile/'))return json({managed:true,visible:false});
    if(request.method()!=='GET')writes.push(endpoint);
    if(endpoint==='auth/login'){
     const body=request.postDataJSON(),entry=Object.entries(records).find(([,r])=>r.account.email===body.email);
     return entry?json({ok:true},200,{'Set-Cookie':'fixture-session='+entry[0]+'; Path=/; HttpOnly; Secure; SameSite=Strict'}):json({error:'Please sign in.'},401);
    }
    if(!record||record.expired)return json({error:'Please sign in.'},401);
    if(endpoint==='auth/logout')return json({ok:true},200,{'Set-Cookie':'fixture-session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Strict'});
    if(endpoint==='me')return json({account:record.account,drafts:[],submissions:[],files:[]});
    if(endpoint==='portal/intent')return record.pending?json({courses:['online_tree_planting'],consent:0,completed:0,photo_key:null}):json({error:'No pending registration.'},404);
    if(endpoint==='portal/profile'){
     if(request.method()==='PUT'){const body=request.postDataJSON();record.student.full_name=body.name;record.publicProfile=body.consent;record.account.name=body.name;return json({ok:true,revision:1});}
     if(record.unavailable)return json({error:'Academy service unavailable.'},503);
     return record.linked?json({student:record.student,revision:0,public_profile:record.publicProfile===true,photo_key:null,photo_url:null,enrolments:[{course_key:'online_tree_planting',status:'active',enrollment_token:'private-legacy-token'}],progress_version:2,progress:[{course_key:'online_tree_planting',approved_lessons:2,points:3,required_count:8,approved_required:1,lessons:[{lesson_key:'lesson_1_child_protection',name:'Child Protection',status:'approved'},{lesson_key:'lesson_2_climate_change',name:'Climate Change',status:'pending'}],point_entries:[{submission_id:'11',lesson_key:'lesson_1_child_protection',lesson_name:'Child Protection',required:true,points:1,awarded_at:'2026-12-01T10:00:00Z'},{submission_id:'12',lesson_key:'onboarding',lesson_name:'Earlier approved activity',required:false,points:2,awarded_at:null}]}]}):json({error:'Profile not linked.'},404);
    }
    if(endpoint==='portal/connect'){
     if(!record.connectable)return json({error:'No matching Academy profile.'},404);
     record.linked=true;return json({student_id:record.student.id});
    }
    if(endpoint==='portal/complete'){record.pending=false;record.linked=true;return json({student_id:record.student.id});}
    if(endpoint.startsWith('drafts/'))return json({revision:1});
    return json({error:'Unexpected fixture endpoint: '+endpoint},404);
   }
   let filename=path.join(root,url.pathname);if(url.pathname.endsWith('/'))filename=path.join(filename,'index.html');
   if(!filename.startsWith(root+path.sep))return route.abort();
   try{const bytes=await fs.readFile(filename),ext=path.extname(filename);await route.fulfill({body:bytes,contentType:ext==='.js'?'application/javascript':ext==='.css'?'text/css':ext==='.png'?'image/png':'text/html'});}catch{await route.fulfill({status:404,body:'Not found'});}
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://ketso.test/student-account/');return {page,context};
 }
 async function loaded(page){await page.waitForFunction(()=>!document.getElementById('openProfileSettings').disabled);}
 async function check(page,key){
  const record=records[key];
  if(await page.locator('#accountName').isVisible())assert.equal(await page.locator('#accountName').textContent(),record.account.name);
  assert.equal(await page.locator('#accountEmail').textContent(),record.account.email);
  assert.equal(await page.locator('#accountStudentNumber').textContent(),record.student.id);
  assert.equal(await page.locator('#accountProfileName').textContent(),record.student.full_name);
  assert.doesNotMatch(await page.locator('#identity').textContent(),/private-legacy-token|11111111-1111|22222222-2222|33333333-3333/);
  assert.equal(await page.locator('#identity').evaluate(el=>!!(el.compareDocumentPosition(document.getElementById('academyProfile'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
 }
 const a=await open('a'),b=await open('b');await loaded(a.page);await loaded(b.page);await check(a.page,'a');await check(b.page,'b');
 await a.page.reload();await loaded(a.page);await check(a.page,'a');await check(b.page,'b');
 assert.equal(await a.page.locator('#writingWorkspace').isVisible(),false);
 assert.equal(await a.page.locator('#profileSettings').isVisible(),false);
 await a.page.locator('#openProfileSettings').focus();await a.page.keyboard.press('Enter');
 await a.page.locator('#editAcademy input[name=name]').fill('Cancelled name');await a.page.locator('#cancelProfileSettings').click();
 assert.equal(await a.page.locator('#profileSettings').isVisible(),false);assert.equal(records.a.student.full_name,'Academy learner A');
 await a.page.locator('#openProfileSettings').click();assert.equal(await a.page.locator('#editAcademy input[name=name]').inputValue(),'Academy learner A');
 await a.page.locator('#editAcademy input[name=name]').fill('Saved Academy learner A');await a.page.locator('#editAcademy button[type=submit]').click();
 await a.page.getByText('Profile changes saved.',{exact:true}).waitFor();await check(a.page,'a');
 assert.equal(await a.page.locator('#profileSettings').isVisible(),false);
 assert.equal(await a.page.locator('#accountEmail').textContent(),'alex.a@example.test');

 // A long real session value must wrap, including at a narrow mobile viewport.
 records.a.account.email='a-very-long-account-name-for-identity-verification@example.test';
 records.a.account.name='Alex <learner> with a long account name for mobile verification';
 records.a.student.full_name='Academy profile with a different long display name';
 await fs.mkdir(path.join(root,'artifacts/portal-review'),{recursive:true});
 for(const width of [320,390,768,1440]){
  await a.page.setViewportSize({width,height:900});await a.page.reload();await loaded(a.page);await check(a.page,'a');
  assert.equal(await a.page.locator('#accountName > *').count(),0,'account names are text, not markup');
  assert.ok(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'identity does not overflow at '+width);
  assert.equal(await a.page.locator('#writingWorkspace').isVisible(),false);
  assert.equal(await a.page.locator('#profileSettings').isVisible(),false);
  const lessonDetails=a.page.locator('.progress-lessons').first(),pointDetails=a.page.locator('.progress-points').first();
  assert.equal(await lessonDetails.getAttribute('open'),null);assert.equal(await pointDetails.getAttribute('open'),null);
  assert.match(await lessonDetails.locator('summary').textContent(),/1 of 8/);
  await pointDetails.locator('summary').focus();await a.page.keyboard.press('Enter');
  await pointDetails.getByText('Earlier approved activity',{exact:true}).waitFor();
  assert.match(await pointDetails.textContent(),/3 points earned/);
  assert.ok(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'expanded progress does not overflow at '+width);
  await pointDetails.locator('summary').click();
  await a.page.locator('#identity').screenshot({path:path.join(root,'artifacts/portal-review','account-identity-'+width+'.png')});
  await a.page.screenshot({path:path.join(root,'artifacts/portal-review','workspace-dashboard-'+width+'.png'),fullPage:true});

 }
 // Switching accounts uses the normal logout and login UI, including keyboard activation.
 await a.page.getByRole('button',{name:'Sign out / switch account',exact:true}).focus();await a.page.keyboard.press('Enter');
 await a.page.locator('#auth').waitFor({state:'visible'});
 assert.equal(await a.page.locator('#workspace').isVisible(),false);
 assert.doesNotMatch(await a.page.locator('#identity').textContent(),/a-very-long-account-name|Academy profile with a different/);
 await a.page.locator('#email').fill(records.b.account.email);await a.page.locator('#password').fill('Synthetic password 123!');await a.page.locator('#authSubmit').click();await loaded(a.page);await check(a.page,'b');
 // The current account email remains visible when the Academy service is temporarily down.
 records.b.unavailable=true;await a.page.reload();await a.page.getByText('Academy service unavailable.',{exact:true}).waitFor();
 assert.equal(await a.page.locator('#accountEmail').textContent(),records.b.account.email);
 assert.equal(await a.page.locator('#accountStudentNumber').textContent(),'202');records.b.unavailable=false;
 const c=await open('c');await c.page.locator('#prepareAcademy').waitFor({state:'visible'});
 assert.equal(await c.page.locator('#accountStudentNumber').textContent(),'Not linked yet');
 assert.equal(await c.page.locator('#accountEmail').textContent(),records.c.account.email);
 records.c.unavailable=true;await c.page.reload();await c.page.getByText('Academy service unavailable.',{exact:true}).waitFor();
 assert.equal(await c.page.locator('#accountStudentNumber').textContent(),'Temporarily unavailable');
 records.c.unavailable=false;records.c.connectable=true;await c.page.locator('#loadAcademy').click();await loaded(c.page);await check(c.page,'c');
 records.c.linked=false;records.c.pending=true;await c.page.reload();await c.page.locator('#completeAcademy').waitFor({state:'visible'});
 assert.equal(await c.page.locator('#accountStudentNumber').textContent(),'Registration pending');
 await c.page.locator('#completeAcademy input[name=confirm]').check();await c.page.getByRole('button',{name:'Complete Academy registration',exact:true}).click();await loaded(c.page);await check(c.page,'c');
 // A lost authenticated session must remove stale identity instead of leaving the last learner visible.
 await openActivity(c.page,'question');records.c.expired=true;await c.page.locator('#refresh').click();await c.page.locator('#auth').waitFor({state:'visible'});
 assert.equal(await c.page.locator('#workspace').isVisible(),false);
 assert.doesNotMatch(await c.page.locator('#identity').textContent(),/new@example\.test|New Academy learner/);
 const publicPage=await b.context.newPage();await publicPage.goto('https://ketso.test/student-profile/?student_id=202');
 await publicPage.getByText('This Academy profile is private. Individually published work has separate permissions.',{exact:true}).waitFor();
 assert.equal(await publicPage.locator('#identity').count(),0);assert.doesNotMatch(await publicPage.locator('body').textContent(),/alex\.b@example\.test/);
 assert.deepEqual(errors,[]);assert.ok(writes.every(endpoint=>['auth/logout','auth/login','portal/connect','portal/complete','portal/profile'].includes(endpoint)||endpoint.startsWith('drafts/')),'no submission, email, AI or visibility request');
 await Promise.all([a.context.close(),b.context.close(),c.context.close()]);
 console.log('Account identity and dashboard browser checks passed: compact landing, profile settings save/cancel, private progress disclosure, separate sessions, correct name/email/student number, reload and account switch, profile connect/complete, pending/unavailable states, expired-session clearing, private-only display and wrapping at 320/390/768/1440px. All requests intercepted.');
}
(async()=>{
 const executablePath=[process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,chromium.executablePath(),'/opt/google/chrome/chrome','/usr/lib/chromium/chromium','/usr/lib/chromium-browser/chromium-browser'].find(file=>file&&require('node:fs').existsSync(file));
 if(!executablePath)throw Error('Chromium is unavailable. Install the Playwright browser or set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a working binary.');
 const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
 try{
 if(identityOnly)return await checkAccountIdentity(browser);
 const context=await browser.newContext({viewport:{width:390,height:844}});
 let signedIn=false,revision=0,emailChecks=0,emailRetries=0;const drafts={},submissions=[],submissionRequests=[];
 const attachment={id:'22222222-2222-4222-8222-222222222222',name:'Original question.pdf'};
 const account={id:'11111111-1111-4111-8111-111111111111',name:'Test Student',legacy_student_id:null};
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(url.origin!=='https://ketso.test')return json({ok:true,questions:[]});
  if(url.pathname.startsWith('/api/student/')){
   const endpoint=url.pathname.slice('/api/student/'.length),body=request.postDataJSON();
   if(endpoint==='files/'+attachment.id){assert.equal(request.headers()['x-admin-key'],'fixture-only');return route.fulfill({status:200,contentType:'application/pdf',body:'original uploaded bytes'});}
   if(endpoint==='auth/register'||endpoint==='auth/forgot')return json({message:'Request recorded; pending confirmation.',email_receipt:'fixture-receipt'},202);
   if(endpoint==='email/status'){emailChecks++;return json(emailChecks===1?{status:'pending',message:'Confirmation pending.',retry_allowed:false,retry_after:600}:{status:'failed',message:'Processing failed; retry available.',retry_allowed:true,retry_after:0});}
   if(endpoint==='email/retry'){assert.equal(body.receipt,'fixture-receipt');emailRetries++;return json({status:'pending',message:'Retry requested.',retry_allowed:false,retry_after:600});}
   if(endpoint==='auth/login'){signedIn=true;return json({account});}
   if(endpoint==='auth/logout'){signedIn=false;return json({ok:true});}
   if(endpoint==='me')return signedIn?json({account,drafts:Object.values(drafts),submissions,files:[attachment]}):json({error:'Please sign in.'},401);
   if(endpoint.startsWith('drafts/')){const area=endpoint.split('/')[1];if(area==='question')body.content.files=[attachment.id];drafts[area]={area,content:body.content,revision:++revision};return json({revision});}
   if(endpoint==='submit'){submissionRequests.push(body);submissions.push({id:body.id,area:body.area,content:structuredClone(drafts[body.area].content),public:body.publish,created_at:1000,ai_status:'unavailable'});return json({id:body.id});}
   if(endpoint==='visibility'){submissions.find(s=>s.id===body.id).public=body.publish;return json({ok:true});}
   if(endpoint.startsWith('public/'))return json({account,submissions:submissions.filter(s=>s.public)});
   if(endpoint==='staff')return json({questions:submissions.filter(s=>s.area==='question').map(s=>({...s,name:account.name,reviewed:0,attachments:[attachment]}))});
   if(endpoint.startsWith('staff/')){submissions.find(s=>s.id===endpoint.split('/')[1]).staff_answer=body.answer;return json({ok:true});}
   return json({error:'Fixture route not implemented.'},404);
  }
  let filename=path.join(root,url.pathname);if(url.pathname.endsWith('/'))filename=path.join(filename,'index.html');
  if(!filename.startsWith(root+path.sep))return route.abort();
  try{const bytes=await fs.readFile(filename);const ext=path.extname(filename);await route.fulfill({body:bytes,contentType:ext==='.js'?'application/javascript':ext==='.css'?'text/css':'text/html'});}catch{await route.fulfill({status:404,body:'Not found'});}
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));

 if(aiOnly){
  signedIn=true;
  submissions.push({id:'33333333-3333-4333-8333-333333333333',area:'question',content:{text:'Synthetic question',answers:[],files:[]},public:false,created_at:1000,ai_status:'pending',ai_answer:null,staff_answer:'Existing staff correction.'});
  await page.goto('https://ketso.test/student-account/');await page.locator('#workspace').waitFor({state:'visible'});await openActivity(page,'question');await expandHistory(page);await page.getByText('AI guidance is pending.',{exact:true}).waitFor();
  submissions[0].ai_status='failed';await page.locator('#refresh').click();
  await page.getByText('AI answer failed. Your question remains saved for staff review. A staff response is not guaranteed.',{exact:true}).waitFor();
  assert.equal(await page.getByText('AI guidance is pending.',{exact:true}).count(),0);
  await page.getByText('KETSO staff: Existing staff correction.',{exact:true}).waitFor();
  assert.match(await page.locator('#submissions').textContent(),/Synthetic question/);
  submissions[0].ai_status='generated';submissions[0].ai_answer='Synthetic educational answer.';await page.locator('#refresh').click();
  await page.getByText('AI guidance: Synthetic educational answer.',{exact:true}).waitFor();
  assert.equal(await page.getByText(/AI answer failed/).count(),0);assert.equal(submissionRequests.length,0);
  assert.deepEqual(errors,[]);console.log('AI refresh UI passed: pending to failed, retained question/staff correction, then generated text; refresh never resubmits.');return;
 }
 if(questionOnly){
  signedIn=true;
  await fs.mkdir(path.join(root,'artifacts/portal-review'),{recursive:true});
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});await page.goto('https://ketso.test/student-account/');
   await page.locator('#workspace').waitFor({state:'visible'});
   await openActivity(page,'question');await page.waitForFunction(()=>document.querySelector('#writingWorkspace').dataset.writingArea==='question');
   const before=submissionRequests.length;
   assert.equal(await page.locator('#submit').textContent(),'Send question');
   assert.equal(await page.locator('#save').textContent(),'Save draft');
   assert.match(await page.locator('#saveHint').textContent(),/without sending/);
   assert.match(await page.locator('#disclosure').textContent(),/Private by default.*AI.*question text, not attachments.*sensitive/);
   assert.match(await page.locator('#consentLabel').textContent(),/question, attachments and AI\/staff replies public \(optional\)/);
   assert.equal(await page.locator('#publicConsent').isChecked(),false);
   assert.equal(await page.locator('#publicConsent').getAttribute('required'),null);
   assert.equal(await page.locator('#publicWarning').isVisible(),false);
   assert.equal(await page.locator('#writingInformation').getAttribute('open'),null);
   assert.equal(await page.locator('#download').isVisible(),false);
   assert.equal(await page.locator('#writingPanel h3').filter({hasText:/^Submit$/}).count(),0);
   assert.ok(await page.locator('#submit').evaluate(el=>!!(document.getElementById('attachment').compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)));
   assert.notEqual(await page.locator('#submit').evaluate(el=>getComputedStyle(el).backgroundColor),await page.locator('#save').evaluate(el=>getComputedStyle(el).backgroundColor));
   await page.locator('#draftText').fill('Private synthetic question at '+width);
   await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='Private draft saved.');
   assert.equal(drafts.question.content.text,'Private synthetic question at '+width,'autosave retained');
   await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='Private draft saved.');
   assert.equal(submissionRequests.length,before,'save draft never sends');
   await openActivity(page,'motivation');await page.waitForFunction(()=>document.querySelector('#writingWorkspace').dataset.writingArea==='motivation');
   await openActivity(page,'question');await page.waitForFunction(()=>document.querySelector('#writingWorkspace').dataset.writingArea==='question');
   assert.equal(await page.locator('#draftText').inputValue(),'Private synthetic question at '+width);
   await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('submissionStatus').textContent.includes('staff queue'));
   assert.equal(submissionRequests.length,before+1);assert.equal(submissionRequests.at(-1).area,'question');
   assert.equal(submissionRequests.at(-1).publish,false);assert.equal(submissionRequests.at(-1).publicConsent,false);
   assert.equal(submissions.at(-1).content.text,'Private synthetic question at '+width);
   assert.deepEqual(submissions.at(-1).content.files,[attachment.id]);
   await page.locator('#writingInformation summary').focus();await page.keyboard.press('Enter');
   assert.equal(await page.locator('#questionInformation').isVisible(),true);
   assert.match(await page.locator('#questionInformation').textContent(),/AI can be wrong.*funding, employment or investment.*Staff can correct.*not guaranteed/);
   await page.locator('#writingInformation summary').press('Space');assert.equal(await page.locator('#questionInformation').isVisible(),false);
   await page.locator('#writingTools summary').click();const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'KETSO-question.odt');
   await page.evaluate(()=>{window.print=()=>{window.printInvoked=true;};});await page.locator('#print').click();assert.equal(await page.evaluate(()=>window.printInvoked),true);assert.match(await page.locator('#printOutput').textContent(),/Private synthetic question/);
   await page.locator('#writingTools summary').click();
   await page.locator('#publicConsent').check();assert.equal(await page.locator('#publicWarning').isVisible(),true);
   assert.match(await page.locator('#publicWarning').textContent(),/Copies others save cannot be recalled/);
   const questionCount=submissions.filter(s=>s.area==='question').length;await page.locator('#draftText').fill('Public synthetic question at '+width);await page.locator('#submit').click();
   await page.waitForFunction(n=>document.querySelectorAll('#submissions > details').length===n,questionCount+1);
   assert.equal(submissionRequests.at(-1).publish,true);assert.equal(submissionRequests.at(-1).publicConsent,true);
   await page.locator('#writingWorkspace').screenshot({path:path.join(root,'artifacts/portal-review','question-public-'+width+'.png')});
   await page.locator('#publicConsent').uncheck();assert.equal(await page.locator('#publicWarning').isVisible(),false);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.locator('#writingWorkspace').screenshot({path:path.join(root,'artifacts/portal-review','question-private-'+width+'.png')});
   for(const area of ['motivation','report','proposal','business']){
    await openActivity(page,area);await page.waitForFunction(a=>document.querySelector('#writingWorkspace').dataset.writingArea===a,area);
    assert.equal(await page.locator('#publicConsent').isChecked(),false);assert.equal(await page.locator('#questionInformation').isVisible(),false);
    assert.match(await page.locator('#disclosure').textContent(),/makes it public/);
    const count=submissionRequests.length,areaCount=submissions.filter(s=>s.area===area).length;await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('submissionStatus').textContent.includes('confirm public visibility'));
    assert.equal(submissionRequests.length,count,'writing still requires public consent');
    await page.locator('#publicConsent').check();assert.equal(await page.locator('#publicWarning').isVisible(),true);
    await page.locator('#submit').click();await page.waitForFunction(n=>document.querySelectorAll('#submissions > details').length===n,areaCount+1);
    assert.equal(submissionRequests.at(-1).area,area);assert.equal(submissionRequests.at(-1).publish,true);assert.equal(submissionRequests.at(-1).publicConsent,true);
   }
  }
  assert.deepEqual(errors,[]);
  console.log('Question UX passed at 320/390/768/1440px: autosave/save versus send, private/public requests, copy warning, keyboard details, ODT/print, retained drafts, public-only writing and no overflow.');
  return;
 }
 await page.goto('https://ketso.test/student-account/');
 await page.locator('#authAction').selectOption('register');await page.locator('#name').fill('Student');
 await page.locator('#email').fill('student@example.test');await page.locator('#password').fill('A student password 123!');await page.locator('#authSubmit').click();await page.locator('#emailDelivery').waitFor({state:'visible'});
 await page.locator('#checkEmailDelivery').click();await page.waitForFunction(()=>document.getElementById('emailDeliveryStatus').textContent.includes('Confirmation pending'));assert.equal(await page.locator('#retryEmailDelivery').isDisabled(),true);
 await page.locator('#checkEmailDelivery').click();await page.waitForFunction(()=>!document.getElementById('retryEmailDelivery').disabled);await page.locator('#retryEmailDelivery').click();await page.waitForFunction(()=>document.getElementById('emailDeliveryStatus').textContent.includes('Retry requested'));assert.equal(emailRetries,1);
 await page.locator('#authAction').selectOption('forgot');await page.locator('#authSubmit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Request recorded'));
 await page.locator('#authAction').selectOption('login');
 await page.locator('#email').fill('student@example.test');await page.locator('#password').fill('A student password 123!');await page.locator('#authSubmit').click();await page.locator('#workspace').waitFor({state:'visible'});
 await openActivity(page,'report');await page.locator('#areaTitle').filter({hasText:'Last year'}).waitFor();
 await page.locator('#answer').fill('2025 — observed results only');await page.locator('#next').click();await page.waitForFunction(()=>document.getElementById('stepCount').textContent==='Question 2 of 11');
 await page.locator('#answer').fill('Plant the recorded trees');await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='Private draft saved.');
 await page.reload();await page.locator('#workspace').waitFor({state:'visible'});await openActivity(page,'report');await page.waitForFunction(()=>document.getElementById('stepCount').textContent==='Question 2 of 11');assert.equal(await page.locator('#answer').inputValue(),'Plant the recorded trees');
 await page.locator('#previous').click();await page.waitForFunction(()=>document.getElementById('stepCount').textContent==='Question 1 of 11');assert.equal(await page.locator('#answer').inputValue(),'2025 — observed results only');
 await page.locator('#writingTools summary').click();
 const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'KETSO-report.odt');
 await page.evaluate(()=>{window.print=()=>{window.printInvoked=true;};});await page.locator('#print').click();assert.equal(await page.evaluate(()=>window.printInvoked),true);assert.match(await page.locator('#printOutput').textContent(),/2025 — observed results only/);
 await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('submissionStatus').textContent.includes('confirm public visibility'));assert.equal(submissions.length,0);
 await page.locator('#publicConsent').check();await page.locator('#submit').click();await page.waitForFunction(()=>document.querySelectorAll('#submissions > details').length===1);assert.equal(submissions[0].public,true);
 await page.locator('#draftText').fill('SECRET later draft');await page.locator('#save').click();await page.waitForFunction(()=>document.getElementById('saveStatus').textContent==='Private draft saved.');assert.doesNotMatch(JSON.stringify(submissions[0]),/SECRET/);
 await openActivity(page,'question');await page.waitForFunction(()=>document.getElementById('areaTitle').textContent==='Ask my tutor');await page.locator('#draftText').fill('Where can I learn?');await page.locator('#submit').click();await page.waitForFunction(()=>document.querySelectorAll('#submissions > details').length===1);await expandHistory(page);assert.equal(submissions[1].public,false);assert.equal(submissions[1].content.text,'Where can I learn?');assert.match(await page.locator('#submissions').textContent(),/not configured/);
 const profile=await context.newPage();await profile.goto('https://ketso.test/student-profile/?student_id='+account.id);await profile.getByText('2025 — observed results only',{exact:true}).waitFor();assert.doesNotMatch(await profile.locator('body').textContent(),/SECRET|Where can I learn/);
 const staff=await context.newPage();await staff.goto('https://ketso.test/tutor-questions/');await staff.locator('#adminKey').fill('fixture-only');await staff.locator('#load').click();await staff.getByText('Where can I learn?',{exact:true}).waitFor();const attachmentDownload=staff.waitForEvent('download');await staff.getByRole('button',{name:'Uploaded attachment: Original question.pdf',exact:true}).click();const downloaded=await attachmentDownload;assert.equal(downloaded.suggestedFilename(),attachment.name);assert.equal(await fs.readFile(await downloaded.path(),'utf8'),'original uploaded bytes');await staff.locator('textarea[id^=workspace-answer]').fill('KETSO staff can help you choose a course.');await staff.getByRole('button',{name:'Save staff answer'}).click();await page.locator('#refresh').click();await page.getByText('KETSO staff: KETSO staff can help you choose a course.',{exact:true}).waitFor();
 submissions[1].ai_status='failed';submissions[1].ai_answer=null;await page.locator('#refresh').click();await page.getByText('AI answer failed. Your question remains saved for staff review. A staff response is not guaranteed.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
 if(process.env.PORTAL_SCREENSHOTS){await fs.mkdir(path.join(root,'artifacts/portal-review'),{recursive:true});for(const width of [360,390,1280]){await page.setViewportSize({width,height:900});await page.screenshot({path:path.join(root,'artifacts/portal-review','signed-in-workspace-'+width+'.png'),fullPage:true});}}
 console.log('Browser acceptance passed: email request status/retry controls, mobile login, guided progress and reload, ODT, print, publication consent, snapshot privacy, private questions, public profile and staff corrections.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
