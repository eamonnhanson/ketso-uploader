const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const W=require('../shared/student-writing.js');
const root=path.join(__dirname,'..');
const scripts=['shared/student-workspace.js','shared/portal-profile.js'].map(file=>fs.readFileSync(path.join(root,file),'utf8'));
const html=fs.readFileSync(path.join(root,'student-account/index.html'),'utf8');

// Small DOM doubles, following academy-content.test.cjs. Run the real UI scripts;
// no application helpers are replaced, and every request stays in this fixture.
class Element {
 constructor(tag){
  this.tag=tag;this.children=[];this.attributes={};this.dataset={};this.listeners={};
  this.hidden=false;this.disabled=false;this.checked=false;this.files=[];this._text='';this.open=false;
  if(['input','textarea','select','option'].includes(tag))Object.defineProperty(this,'value',{
   get:()=>this._value??(tag==='select'?this.querySelectorAll('option')[0]?.value:'')??'',
   set:value=>{this._value=String(value);if(this.type==='file'&&value==='')this.files=[];}
  });
 }
 get textContent(){return this._text+this.children.map(node=>node.textContent).join('');}
 set textContent(value){this._text=String(value);this.children=[];}
 get elements(){return Object.fromEntries(descendants(this).filter(node=>node.name).map(node=>[node.name,node]));}
 append(...nodes){for(let node of nodes){if(typeof node==='string'){const text=new Element('#text');text.textContent=node;node=text;}node.parentElement=this;this.children.push(node);}}
 replaceChildren(...nodes){this._text='';this.children=[];this.append(...nodes);}
 setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5)]=String(value);else if(['hidden','checked','disabled','required'].includes(key))this[key]=true;else this[key]=String(value);}
 getAttribute(key){return this.attributes[key]??null;}
 removeAttribute(key){delete this.attributes[key];if(['hidden','checked','disabled','required','open'].includes(key))this[key]=false;else this[key]='';}
 focus(){if(this.ownerDocument)this.ownerDocument.activeElement=this;}
 click(){return this.onclick?.({target:this,preventDefault(){}});}
 addEventListener(type,listener){(this.listeners[type]??=[]).push(listener);}
 dispatchEvent(event){for(const listener of this.listeners[event.type]||[])listener(event);return true;}
 querySelectorAll(selector){return descendants(this).slice(1).filter(node=>matches(node,selector));}
 querySelector(selector){if(selector==='button:last-child')return this.querySelectorAll('button').at(-1);return this.querySelectorAll(selector)[0]||null;}
 after(node){const parent=this.parentElement;node.parentElement=parent;parent.children.splice(parent.children.indexOf(this)+1,0,node);}
 getContext(){return {drawImage(){},clearRect(){}};}
 toDataURL(){return 'data:image/jpeg;base64,fixture-photo';}
}
const descendants=node=>[node,...node.children.flatMap(descendants)];
function matches(node,selector){
 const attribute=selector.match(/\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]/);
 const simple=selector.replace(/\[[^\]]+\]/g,'');
 const tag=simple.match(/^[a-z][a-z0-9-]*/i)?.[0],id=simple.match(/#([\w-]+)/)?.[1],cls=simple.match(/\.([\w-]+)/)?.[1];
 if(tag&&node.tag!==tag||id&&node.id!==id||cls&&!String(node.className||node.attributes.class||'').split(/\s+/).includes(cls))return false;
 if(attribute){const key=attribute[1],value=key.startsWith('data-')?node.dataset[key.slice(5)]:node[key]??node.attributes[key];if(value===undefined||attribute[2]!==undefined&&String(value)!==attribute[2])return false;}
 return !!(tag||id||cls||attribute);
}
function documentFixture(){
 const document=new Element('#document'),stack=[document];
 for(const token of html.match(/<[^>]+>|[^<]+/g)||[]){
  if(token.startsWith('<!'))continue;
  if(token.startsWith('</')){const tag=token.match(/^<\/([^\s>]+)/)[1];while(stack.length>1&&stack.pop().tag!==tag){};continue;}
  if(!token.startsWith('<')){stack.at(-1).append(token);continue;}
  const [,tag,attributes]=token.match(/^<([^\s>]+)([^>]*)>/),node=new Element(tag);
  for(const match of attributes.matchAll(/([^\s=/>]+)(?:="([^"]*)"|'([^']*)'|=([^\s>]+))?/g))node.setAttribute(match[1],match[2]??match[3]??match[4]??'');
  node.ownerDocument=document;stack.at(-1).append(node);if(!['meta','link','input','img','br','hr'].includes(tag))stack.push(node);
 }
 const elements=new Map(descendants(document).filter(node=>node.id).map(node=>[node.id,node]));
 document.getElementById=id=>elements.get(id)||null;
 document.createElement=tag=>{const node=new Element(tag);node.ownerDocument=document;return node;};
 document.createTextNode=text=>{const node=new Element('#text');node.textContent=text;return node;};
 return {document,elements};
}
const clone=value=>structuredClone(value);
const reply=(body,status=200)=>Response.json(body,{status});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function account(key,number){return {
 account:{id:key==='alpha'?'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa':'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',name:key+' login name',email:key+'@example.test',legacy_student_id:number},
 drafts:[{area:'motivation',revision:3,content:{text:key+' saved draft',answers:[],files:[],step:0,templateVersion:W.templateVersion}}],
 submissions:[],files:[]
};}
function setup({linked=true,profileStatus=200,pending=false,profileOverrides={},initialHash=''}={}){
 const {document,elements}=documentFixture(),requests=[],navigations=[],images=[],timers=new Map(),intercepts=[];
 const accounts={alpha:account('alpha',linked?'190':null),beta:account('beta','191')};
 let session='alpha',timerId=0;
 const profiles=Object.fromEntries(['alpha','beta'].map(key=>[key,{ok:true,student:{id:key==='alpha'?'190':'191',full_name:key+' Academy name'},revision:1,public_profile:false,photo_key:null,photo_url:null,enrolments:[{course_key:'online_tree_planting',status:'active',enrollment_token:'private-course-token-'+key}],progress_version:2,progress:[],...clone(profileOverrides[key]||{})}]));
 const profile=key=>clone(profiles[key]);
 async function fetch(url,options={}){
  const route=new URL(url,'https://ketso.test').pathname.replace('/api/student/',''),method=options.method||'GET';
  const request={route,method,body:options.body?JSON.parse(options.body):undefined,session};requests.push(request);
  const index=intercepts.findIndex(item=>item.route===route&&item.method===method);
  if(index>=0){const item=intercepts.splice(index,1)[0];item.started(request);return item.promise;}
  if(route==='auth/login'){const key=Object.keys(accounts).find(key=>accounts[key].account.email===request.body.email);assert.ok(key,'fixture login identity');session=key;return reply({account:accounts[key].account});}
  if(route==='auth/logout'){session=null;return reply({ok:true});}
  if(!session)return reply({error:'Please sign in.'},401);
  if(route==='me')return reply(clone(accounts[session]));
  if(route==='portal/intent')return pending&&session==='alpha'?reply({completed:0,courses:[],consent:false,photo_key:null}):reply({error:'No pending registration.'},404);
  if(route==='portal/profile'&&method==='GET')return session==='alpha'&&profileStatus!==200?reply({error:profileStatus===404?'Not linked.':'Profile unavailable.'},profileStatus):reply(profile(session));
  if(route==='portal/connect')return reply({error:'No existing Academy profile.'},404);
  if(route==='portal/profile'&&method==='PUT'){profiles[session].student.full_name=request.body.name;profiles[session].public_profile=request.body.consent;profiles[session].revision++;accounts[session].account.name=request.body.name;return reply({ok:true,revision:profiles[session].revision});}
  if(route.startsWith('drafts/')&&method==='PUT'){
   const area=route.slice(7),draft=accounts[session].drafts.find(item=>item.area===area);
   if(draft&&draft.revision!==request.body.revision)return reply({error:'This draft changed in another tab. Copy your unsaved text, then reload.'},409);
   const saved={area,revision:(draft?.revision||0)+1,content:clone(request.body.content)};
   if(draft)Object.assign(draft,saved);else accounts[session].drafts.push(saved);
   return reply({revision:saved.revision});
  }
  assert.fail('Unexpected UI request: '+method+' '+route);
 }
 class FixtureURL extends URL {static createObjectURL(){return 'blob:fixture';}static revokeObjectURL(){}}
 class FixtureImage {constructor(){this.width=600;this.height=600;images.push(this);}}
 class CustomEvent {constructor(type,{detail}={}){this.type=type;this.detail=detail;}}
 const window=new Element('#window');window.print=()=>{};
 const context=vm.createContext({document,window,URL:FixtureURL,URLSearchParams,CustomEvent,Image:FixtureImage,
  location:{hash:initialHash,pathname:'/student-account/',replace:url=>navigations.push(url)},history:{replaceState(){}},
  KetsoWriting:W,KetsoPortal:require('../shared/portal-registry.js'),fetch,
  structuredClone,crypto:globalThis.crypto,FormData,Blob,console,confirm:()=>true,
  setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
  setInterval:fn=>{timers.set(++timerId,fn);return timerId;},clearInterval:id=>timers.delete(id)
 });
 for(const source of scripts)vm.runInContext(source,context);
 const get=id=>{assert.ok(elements.has(id),'real page contains '+id);return elements.get(id);};
 const event=target=>({target,preventDefault(){}});
 const click=async target=>{const node=typeof target==='string'?get(target):target;assert.ok(node,'click target exists');await node.onclick?.(event(node));await flush();};
 const submit=async id=>{const node=get(id);await node.onsubmit(event(node));await flush();};
 return {get,document,requests,navigations,images,accounts,profiles,profile,ready:flush,
  async openArea(area){if(area==='question')await click('openTutorHelp');else if(area==='business')await click('openBusinessWork');else{await click('openDonorWork');await click(document.querySelectorAll('[data-area]').find(node=>node.dataset.area===area));}},
  expire(){session=null;},
  async login(key){get('authAction').value='login';get('email').value=accounts[key].account.email;get('password').value='Synthetic password for local UI';await submit('authForm');},
  click,submit,
  input(id,value){get(id).value=value;get(id).oninput(event(get(id)));},
  async timers(){const jobs=[...timers.values()];timers.clear();for(const job of jobs)await job();await flush();},
  defer(route,method='GET'){
   let resolve,started;const promise=new Promise(done=>resolve=done),began=new Promise(done=>started=done);
   intercepts.push({route,method,promise,started});return {started:began,resolve:(body,status=200)=>resolve(reply(body,status))};
  }
 };
}

test('identity uses the authenticated response and canonical profile, not typed login fields or access tokens',async()=>{
 const p=setup();p.get('email').value='typed-but-not-signed-in@example.test';await p.ready();
 assert.equal(p.get('accountName').textContent,'alpha login name');
 assert.equal(p.get('accountEmail').textContent,'alpha@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'190');
 assert.equal(p.get('accountProfileName').textContent,'alpha Academy name');
 assert.doesNotMatch(p.get('identity').textContent,/typed-but|aaaaaaaa|private-course-token/);
 assert.equal(p.get('workspace').hidden,false);
});

for(const scenario of [
 {name:'known linked number during backend failure',options:{profileStatus:503},number:'190',profile:'Temporarily unavailable'},
 {name:'unknown number during backend failure',options:{linked:false,profileStatus:503},number:'Temporarily unavailable',profile:'Temporarily unavailable'},
 {name:'confirmed unlinked account',options:{linked:false,profileStatus:404},number:'Not linked yet',profile:'Not linked yet'},
 {name:'pending registration',options:{linked:false,pending:true},number:'Registration pending',profile:'Registration pending'}
])test('identity preserves login email with '+scenario.name,async()=>{
 const p=setup(scenario.options);await p.ready();
 assert.equal(p.get('accountEmail').textContent,'alpha@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,scenario.number);
 assert.equal(p.get('accountProfileName').textContent,scenario.profile);
});

test('expired session clears visible identity before another account signs in',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');p.expire();await p.click('refresh');
 assert.equal(p.get('workspace').hidden,true);assert.equal(p.get('auth').hidden,false);
 for(const id of ['accountName','accountEmail','accountStudentNumber','accountProfileName'])assert.equal(p.get(id).textContent,'');
 await p.login('beta');await p.openArea('motivation');
 assert.equal(p.get('accountEmail').textContent,'beta@example.test');assert.equal(p.get('accountStudentNumber').textContent,'191');
 assert.equal(p.get('draftText').value,'beta saved draft');assert.doesNotMatch(p.get('identity').textContent,/alpha/);
});

for(const status of [200,401])test('stale account response '+status+' cannot restore or clear the next signed-in account',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');const delayed=p.defer('me'),oldRefresh=p.click('refresh');await delayed.started;
 await p.click('logout');await p.login('beta');await p.openArea('motivation');
 delayed.resolve(status===200?clone(p.accounts.alpha):{error:'Old session expired.'},status);await oldRefresh;
 assert.equal(p.get('workspace').hidden,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'191');assert.equal(p.get('draftText').value,'beta saved draft');
});

for(const status of [200,401])test('stale profile response '+status+' cannot relabel or expire the next account',async()=>{
 const p=setup();const delayed=p.defer('portal/profile');await delayed.started;
 await p.click('logout');await p.login('beta');await p.openArea('motivation');
 delayed.resolve(status===200?p.profile('alpha'):{error:'Old session expired.'},status);await p.ready();
 assert.equal(p.get('workspace').hidden,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'191');assert.equal(p.get('accountProfileName').textContent,'beta Academy name');
});

test('expired autosave retains a dirty draft only for the same account and requires a manual save',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');p.input('draftText','Alpha unsaved text');p.expire();await p.timers();
 assert.equal(p.get('workspace').hidden,true);assert.equal(p.get('draftText').value,'');
 await p.login('alpha');
 assert.equal(p.get('draftText').value,'Alpha unsaved text');assert.match(p.get('saveStatus').textContent,/restored.*Save draft/);
 assert.equal(p.accounts.alpha.drafts[0].content.text,'alpha saved draft');
 const before=p.requests.length;await p.click('save');
 const saved=p.requests.slice(before).find(request=>request.route==='drafts/motivation');
 assert.equal(saved.body.revision,3);assert.equal(saved.body.content.text,'Alpha unsaved text');
 assert.equal(p.accounts.alpha.drafts[0].content.text,'Alpha unsaved text');assert.equal(p.get('saveStatus').textContent,'Private draft saved.');
});

test('signing into a different account discards the previous account recovery draft',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');p.input('draftText','Alpha unsaved text');p.expire();await p.timers();
 await p.login('beta');assert.equal(p.get('writingWorkspace').hidden,true);await p.openArea('motivation');assert.equal(p.get('draftText').value,'beta saved draft');
 assert.equal(p.requests.some(request=>request.session==='beta'&&JSON.stringify(request.body||{}).includes('Alpha unsaved text')),false);
 await p.click('logout');await p.login('alpha');await p.openArea('motivation');assert.equal(p.get('draftText').value,'alpha saved draft');
});

test('a failed no-change save does not prevent sign-out',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');const delayed=p.defer('drafts/motivation','PUT'),saving=p.click('save');
 await delayed.started;delayed.resolve({error:'Temporary save failure.'},503);await saving;
 await p.click('logout');
 assert.ok(p.requests.some(request=>request.route==='auth/logout'));
 assert.equal(p.get('workspace').hidden,true);assert.equal(p.get('accountEmail').textContent,'');
 assert.deepEqual(p.navigations,['/student-account/']);
});

for(const loaded of [false,true])test('account switch clears '+(loaded?'loaded':'pending')+' replacement photo before profile save',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');const input=p.get('replacePhoto');input.files=[{type:'image/jpeg',size:10}];input.onchange();
 const oldImage=p.images.at(-1);if(loaded)oldImage.onload();
 p.expire();await p.click('refresh');await p.login('beta');if(!loaded)oldImage.onload();
 await p.click('openProfileSettings');p.get('editAcademy').elements.name.value='Beta changed profile';await p.submit('editAcademy');
 const saved=p.requests.find(request=>request.route==='portal/profile'&&request.method==='PUT');
 assert.equal(saved.session,'beta');assert.equal(saved.body.profilePhoto,undefined);assert.equal(input.value,'');
});

test('dashboard keeps identity visible and editors and settings closed until selected',async()=>{
 const p=setup();await p.ready();
 assert.equal(p.get('workspaceHome').hidden,false);
 assert.equal(p.get('profileSettings').hidden,true);
 assert.equal(p.get('writingWorkspace').hidden,true);
 assert.equal(p.get('workTools').hidden,true);
 assert.equal(p.get('accountEmail').textContent,'alpha@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'190');
 assert.match(p.get('academyEnrolments').textContent,/Online Agroforestry/);
 assert.equal(p.requests.some(request=>request.method!=='GET'),false,'opening a linked dashboard does not save, send or publish');
});

test('profile settings cancel restores name, consent and pending portrait without a write',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');
 assert.equal(p.get('profileSettings').hidden,false);
 const form=p.get('editAcademy');form.elements.name.value='Unsaved profile name';form.elements.consent.checked=true;
 const input=p.get('replacePhoto');input.files=[{type:'image/png',size:10}];input.onchange();const image=p.images.at(-1);
 await p.click('cancelProfileSettings');image.onload();
 assert.equal(p.get('profileSettings').hidden,true);
 assert.equal(p.requests.some(request=>request.route==='portal/profile'&&request.method==='PUT'),false);
 await p.click('openProfileSettings');
 assert.equal(form.elements.name.value,'alpha Academy name');assert.equal(form.elements.consent.checked,false);assert.equal(input.value,'');
 form.elements.name.value='A valid new name';await p.submit('editAcademy');
 const update=p.requests.find(request=>request.route==='portal/profile'&&request.method==='PUT');
 assert.equal(update.body.profilePhoto,undefined,'late cancelled photo is not reused by the next save');
});

test('profile save persists supported settings and preserves login identity and writing',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');
 const form=p.get('editAcademy');form.elements.name.value='New canonical student name';form.elements.consent.checked=true;
 await p.submit('editAcademy');
 assert.equal(p.get('profileSettings').hidden,true);
 assert.equal(p.get('accountProfileName').textContent,'New canonical student name');
 assert.equal(p.get('accountEmail').textContent,'alpha@example.test');assert.equal(p.get('accountStudentNumber').textContent,'190');
 assert.equal(p.accounts.alpha.drafts[0].content.text,'alpha saved draft');
 const update=p.requests.find(request=>request.route==='portal/profile'&&request.method==='PUT');
 assert.equal(update.body.name,'New canonical student name');assert.equal(update.body.consent,true);
 assert.equal(update.body.email,undefined);assert.equal(update.body.student_id,undefined);
 assert.equal(p.requests.some(request=>['submit','visibility'].includes(request.route)),false,'profile consent cannot publish individual work');
});

test('failed profile save leaves the entered settings available to correct or retry',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');
 const form=p.get('editAcademy');form.elements.name.value='Keep this pending name';
 const delayed=p.defer('portal/profile','PUT'),saving=p.submit('editAcademy');await delayed.started;
 delayed.resolve({error:'The profile changed elsewhere. Reload before saving.'},409);await saving;
 assert.equal(p.get('profileSettings').hidden,false);assert.equal(form.elements.name.value,'Keep this pending name');
 assert.match(p.get('profileSettingsStatus').textContent,/conflict.*edits are still shown.*reload/);assert.equal(p.get('loadAcademy').hidden,false);
 assert.equal(p.profiles.alpha.student.full_name,'alpha Academy name');
});

const detailedProgress=[
 {course_key:'online_tree_planting',approved_lessons:3,points:4,required_count:8,approved_required:2,
  lessons:[{lesson_key:'lesson_1_child_protection',name:'Child Protection',status:'approved'},{lesson_key:'lesson_2_climate_change',name:'Climate Change',status:'approved'}],
  point_entries:[{submission_id:'11',lesson_key:'lesson_1_child_protection',lesson_name:'Child Protection',points:1,awarded_at:'2026-12-01T10:00:00Z',required:true},{submission_id:'12',lesson_key:'lesson_1_child_protection',lesson_name:'Child Protection',points:1,awarded_at:'2026-12-02T10:00:00Z',required:true},{submission_id:'13',lesson_key:'lesson_2_climate_change',lesson_name:'Climate Change',points:1,awarded_at:null,required:true},{submission_id:'15',lesson_key:'historic_extra',lesson_name:'Historical contribution',points:1,awarded_at:null,required:false}]},
 {course_key:'donor_investor_funding',approved_lessons:1,points:0,required_count:6,approved_required:0,
  lessons:[{lesson_key:'module_1',name:'Report writing',status:'not_submitted'}],
  point_entries:[{submission_id:'14',lesson_key:'onboarding',lesson_name:'Onboarding',points:0,awarded_at:null,required:false}]}
];

test('progress distinguishes required completion from total approved items and explains all point entries',async()=>{
 const p=setup({profileOverrides:{alpha:{progress:detailedProgress}}});await p.ready();
 const cards=p.get('academyProgress').querySelectorAll('.student-progress-card');assert.equal(cards.length,2);
 const course=cards[0],lessons=course.querySelector('.progress-lessons'),points=course.querySelector('.progress-points');
 assert.ok(lessons);assert.ok(points);assert.equal(lessons.open,false);assert.equal(points.open,false);
 assert.match(lessons.textContent,/2\s*(?:\/|of)\s*8/);assert.doesNotMatch(lessons.textContent,/3\s*(?:\/|of)\s*8/);
 assert.match(lessons.textContent,/Child Protection/);assert.match(lessons.textContent,/Climate Change/);
 assert.match(points.textContent,/4 points/);assert.match(points.textContent,/Historical contribution/);
 assert.match(cards[1].querySelector('.progress-points').textContent,/0 points/);
 assert.match(cards[1].querySelector('.progress-points').textContent,/Onboarding/);
 assert.equal(p.requests.some(request=>request.method!=='GET'),false);
});

test('old backend totals remain visible without inventing required completion or point explanations',async()=>{
 const p=setup({profileOverrides:{alpha:{progress_version:undefined,progress:[{course_key:'online_tree_planting',approved_lessons:5,points:9}]}}});await p.ready();
 const progress=p.get('academyProgress').textContent;
 assert.match(progress,/5/);assert.match(progress,/9/);assert.match(progress,/unavailable|not available|not yet|updated/i);
 assert.doesNotMatch(progress,/5\s*(?:\/|of)\s*8|62\.5\s*%/);
});

test('donor, business and tutor navigation preserve separate existing drafts',async()=>{
 const p=setup();await p.ready();await p.openArea('report');p.input('draftText','Donor report draft');
 await p.click('workBack');assert.equal(p.get('workspaceHome').hidden,false);assert.equal(p.get('writingWorkspace').hidden,true);
 await p.openArea('business');p.input('draftText','Business draft');await p.click('openTutorHelp');p.input('draftText','Private tutor question');
 await p.click('workBack');await p.openArea('report');assert.equal(p.get('draftText').value,'Donor report draft');
 await p.click('workBack');await p.openArea('business');assert.equal(p.get('draftText').value,'Business draft');
 await p.click('openTutorHelp');assert.equal(p.get('draftText').value,'Private tutor question');assert.equal(p.get('publicConsent').checked,false);
 assert.equal(p.requests.some(request=>request.route==='submit'),false,'changing activity and saving never submits a question');
});

test('failed draft save prevents navigating away and retains the unsaved work',async()=>{
 const p=setup();await p.ready();await p.openArea('business');p.input('draftText','Unsaved business draft');
 const delayed=p.defer('drafts/business','PUT'),leaving=p.click('workBack');await delayed.started;
 delayed.resolve({error:'Temporary save failure.'},503);await leaving;
 assert.equal(p.get('writingWorkspace').hidden,false);assert.equal(p.get('draftText').value,'Unsaved business draft');
 assert.equal(p.get('writingWorkspace').dataset.writingArea,'business');
});

test('history shows only the selected activity as collapsed entries',async()=>{
 const p=setup();
 p.accounts.alpha.submissions=[
  {id:'report-snapshot',area:'report',public:true,created_at:1700000000,content:{text:'Saved report snapshot',answers:[],files:[]}},
  {id:'question-snapshot',area:'question',public:false,created_at:1700000100,ai_status:'generated',ai_answer:'Synthetic AI reply',content:{text:'Private tutor conversation',answers:[],files:[]}}
 ];await p.ready();await p.click('refresh');await p.openArea('report');
 assert.match(p.get('submissions').textContent,/Saved report snapshot/);assert.doesNotMatch(p.get('submissions').textContent,/Private tutor conversation|Synthetic AI reply/);
 const reportDetails=p.get('submissions').querySelectorAll('details');assert.equal(reportDetails.length,1);assert.equal(reportDetails[0].open,false);
 await p.click('openTutorHelp');
 assert.match(p.get('submissions').textContent,/Private tutor conversation/);assert.match(p.get('submissions').textContent,/Synthetic AI reply/);
 assert.doesNotMatch(p.get('submissions').textContent,/Saved report snapshot/);
 const questionDetails=p.get('submissions').querySelectorAll('details');assert.equal(questionDetails.length,1);assert.equal(questionDetails[0].open,false);
});

test('an activity deep link opens the saved work once and does not carry into another account',async()=>{
 const p=setup({initialHash:'#work=proposal'});await p.ready();
 assert.equal(p.get('writingWorkspace').hidden,false);assert.equal(p.get('writingWorkspace').dataset.writingArea,'proposal');
 await p.click('logout');await p.login('beta');
 assert.equal(p.get('writingWorkspace').hidden,true);assert.equal(p.get('workspaceHome').hidden,false);
 assert.equal(p.get('accountEmail').textContent,'beta@example.test');
});

test('changing the avatar opens settings and a pending or invalid photo cannot be silently omitted',async()=>{
 const p=setup();await p.ready();await p.click('editProfilePhoto');
 assert.equal(p.get('profileSettings').hidden,false);assert.equal(p.document.activeElement,p.get('replacePhoto'));
 const input=p.get('replacePhoto');input.files=[{type:'image/png',size:10}];input.onchange();
 await p.submit('editAcademy');assert.match(p.get('profileSettingsStatus').textContent,/wait for the photo preview/);
 assert.equal(p.requests.some(request=>request.route==='portal/profile'&&request.method==='PUT'),false);
 input.files=[{type:'application/pdf',size:10}];input.onchange();await p.submit('editAcademy');
 assert.match(p.get('profileSettingsStatus').textContent,/JPG, PNG or WebP/);
 assert.equal(p.requests.some(request=>request.route==='portal/profile'&&request.method==='PUT'),false);
 input.files=[{type:'image/png',size:10}];input.onchange();p.images.at(-1).onload();await p.submit('editAcademy');
 const update=p.requests.find(request=>request.route==='portal/profile'&&request.method==='PUT');
 assert.equal(update.body.profilePhoto,'data:image/jpeg;base64,fixture-photo');assert.equal(p.get('profileSettings').hidden,true);
});

test('accepted settings save followed by read failure requires refresh before another save',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');p.get('editAcademy').elements.name.value='Saved despite read failure';
 const delayed=p.defer('portal/profile'),saving=p.submit('editAcademy');await delayed.started;
 delayed.resolve({error:'Temporary profile read failure.'},503);await saving;
 assert.equal(p.get('profileSettings').hidden,true);assert.equal(p.get('openProfileSettings').disabled,true);
 assert.equal(p.get('loadAcademy').hidden,false);assert.match(p.get('academyStatus').textContent,/changes were saved.*could not be loaded/);
 assert.equal(p.requests.filter(request=>request.route==='portal/profile'&&request.method==='PUT').length,1);
 await p.click('loadAcademy');
 assert.equal(p.get('openProfileSettings').disabled,false);assert.equal(p.get('accountProfileName').textContent,'Saved despite read failure');
});

test('an in-flight profile save cannot leave the next account settings disabled',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');
 const button=p.get('editAcademy').querySelector('button[type=submit]');
 const delayed=p.defer('portal/profile','PUT'),saving=p.submit('editAcademy');await delayed.started;assert.equal(button.disabled,true);
 await p.click('logout');await p.login('beta');await p.click('openProfileSettings');
 assert.equal(button.disabled,false);delayed.resolve({ok:true,revision:2});await saving;
 assert.equal(button.disabled,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
 p.get('editAcademy').elements.name.value='Beta may still save';await p.submit('editAcademy');
 assert.equal(p.profiles.beta.student.full_name,'Beta may still save');
});

test('session expiry during profile save restores enabled controls after reauthentication',async()=>{
 const p=setup();await p.ready();await p.click('openProfileSettings');
 const button=p.get('editAcademy').querySelector('button[type=submit]');
 const delayed=p.defer('portal/profile','PUT'),saving=p.submit('editAcademy');await delayed.started;
 p.expire();delayed.resolve({error:'Please sign in.'},401);await saving;
 assert.equal(p.get('workspace').hidden,true);await p.login('beta');await p.click('openProfileSettings');
 assert.equal(button.disabled,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
});

test('an old pending registration completion cannot disable the next account registration control',async()=>{
 const p=setup({linked:false,pending:true});await p.ready();
 const form=p.get('completeAcademy'),button=form.querySelector('button:last-child');form.elements.confirm.checked=true;
 const delayed=p.defer('portal/complete','POST'),saving=p.submit('completeAcademy');await delayed.started;assert.equal(button.disabled,true);
 await p.click('logout');await p.login('beta');assert.equal(button.disabled,false);
 delayed.resolve({ok:true,student_id:'190'});await saving;
 assert.equal(button.disabled,false);assert.equal(p.get('accountStudentNumber').textContent,'191');
 assert.equal(p.get('completeAcademy').hidden,true);
});

test('typing during a navigation save keeps the activity open until the newer text is saved',async()=>{
 const p=setup();await p.ready();await p.openArea('motivation');p.input('draftText','First snapshot');
 const delayed=p.defer('drafts/motivation','PUT'),leaving=p.click('workBack'),request=await delayed.started;
 p.input('draftText','First snapshot with a newer sentence');
 // The first request succeeds with its earlier snapshot, just as the real versioned draft API does.
 Object.assign(p.accounts.alpha.drafts[0],{revision:4,content:clone(request.body.content)});
 delayed.resolve({revision:4});await leaving;
 assert.equal(p.get('writingWorkspace').hidden,false);assert.equal(p.get('writingWorkspace').dataset.writingArea,'motivation');
 assert.equal(p.get('draftText').value,'First snapshot with a newer sentence');
 await p.timers();
 assert.equal(p.accounts.alpha.drafts[0].content.text,'First snapshot with a newer sentence');assert.equal(p.accounts.alpha.drafts[0].revision,5);
 await p.click('workBack');assert.equal(p.get('workspaceHome').hidden,false);
 await p.openArea('motivation');assert.equal(p.get('draftText').value,'First snapshot with a newer sentence');
 assert.equal(p.requests.some(request=>request.route==='submit'),false);
});
