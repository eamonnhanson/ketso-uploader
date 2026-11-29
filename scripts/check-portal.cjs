// Offline visual/behavior acceptance. No real account, file upload or enrolment.
const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'artifacts/portal-review'),R=require('../shared/portal-registry.js');
(async()=>{
 await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{for(const width of [320,390,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});let writes=0,enabled=false,registration,signedIn=false,linked=false,pending=false,conflict=false,connects=0;
  await context.route('**/*',async route=>{
   const r=route.request(),url=new URL(r.url());if(url.origin!=='https://portal.test')return route.abort();
   if(url.pathname.startsWith('/api/')){
    if(r.method()!=='GET')writes++;
    if(url.pathname.endsWith('/portal/capabilities'))return route.fulfill({json:{registration_available:enabled,reason:'Registration is temporarily unavailable. You can browse courses or sign in.'}});
    if(url.pathname.endsWith('/portal/register')){registration=r.postDataJSON();return route.fulfill({status:202,json:{message:'Synthetic registration recorded.'}});}
    if(signedIn){
     if(url.pathname.endsWith('/me'))return route.fulfill({json:{account:{id:'synthetic',name:'Returning learner'},drafts:[],files:[],submissions:[]}});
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
   await page.screenshot({path:path.join(out,tab.id+'-'+width+'.png'),fullPage:true});
  }
  await page.goto('https://portal.test/student-account/');await page.locator('#email').fill('synthetic@example.test');await page.locator('#password').fill('Synthetic password 123!');await page.locator('#authSubmit').click();
  await page.waitForFunction(()=>document.getElementById('authRetry').textContent.includes('59m')||document.getElementById('authRetry').textContent.includes('60m'));
  await page.screenshot({path:path.join(out,'login-lockout-'+width+'.png'),fullPage:true});
  signedIn=true;await page.reload();await page.getByText('Your Academy profile is loaded.',{exact:true}).waitFor();
  assert.equal(connects,1);assert.equal(await page.locator('#editAcademy input[name=name]').inputValue(),'Canonical learner');
  assert.equal(await page.locator('#editAcademy input[name=consent]').isChecked(),true);
  assert.match(await page.locator('#academyProgress').textContent(),/17 points/);
  assert.equal(await page.locator('#academyPhoto').isVisible(),false);
  assert.equal(await page.locator('#courseToken,input[name=token]').count(),0);
  await page.screenshot({path:path.join(out,'signed-in-'+width+'.png'),fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'signed-in workspace does not overflow');
  pending=true;await page.reload();await page.locator('#completeAcademy').waitFor({state:'visible'});
  assert.equal(await page.locator('#completeAcademy input[name=consent]').isChecked(),true);
  assert.equal(await page.locator('#pendingPhoto').isVisible(),false);assert.equal(connects,1);
  pending=false;linked=false;conflict=true;await page.reload();await page.getByText('Identity conflict. Contact staff.',{exact:true}).waitFor();
  assert.equal(await page.locator('#prepareAcademy').isVisible(),false);
  assert.deepEqual(errors,[]);await context.close();
 }
 console.log('Portal passed at 320px, 390px, 768px, 1024px and 1440px: five matching routes, optional browsing/consent, gated multi-course form, local crop, independent staff entry and login countdown. Screenshots saved.');}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
