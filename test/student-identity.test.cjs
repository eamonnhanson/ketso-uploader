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
  this.hidden=false;this.disabled=false;this.checked=false;this.files=[];this._text='';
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
 removeAttribute(key){delete this.attributes[key];if(['hidden','checked','disabled','required'].includes(key))this[key]=false;else this[key]='';}
 addEventListener(type,listener){(this.listeners[type]??=[]).push(listener);}
 dispatchEvent(event){for(const listener of this.listeners[event.type]||[])listener(event);return true;}
 querySelectorAll(selector){return descendants(this).slice(1).filter(node=>selector==='[data-area]'?node.dataset.area!==undefined:node.tag===selector);}
 querySelector(selector){if(selector==='button:last-child')return this.querySelectorAll('button').at(-1);return this.querySelectorAll(selector)[0]||null;}
 after(node){const parent=this.parentElement;node.parentElement=parent;parent.children.splice(parent.children.indexOf(this)+1,0,node);}
 getContext(){return {drawImage(){},clearRect(){}};}
 toDataURL(){return 'data:image/jpeg;base64,fixture-photo';}
}
const descendants=node=>[node,...node.children.flatMap(descendants)];
function documentFixture(){
 const document=new Element('#document'),stack=[document];
 for(const token of html.match(/<[^>]+>|[^<]+/g)||[]){
  if(token.startsWith('<!'))continue;
  if(token.startsWith('</')){const tag=token.match(/^<\/([^\s>]+)/)[1];while(stack.length>1&&stack.pop().tag!==tag){};continue;}
  if(!token.startsWith('<')){stack.at(-1).append(token);continue;}
  const [,tag,attributes]=token.match(/^<([^\s>]+)([^>]*)>/),node=new Element(tag);
  for(const match of attributes.matchAll(/([^\s=/>]+)(?:="([^"]*)"|'([^']*)'|=([^\s>]+))?/g))node.setAttribute(match[1],match[2]??match[3]??match[4]??'');
  stack.at(-1).append(node);if(!['meta','link','input','img','br','hr'].includes(tag))stack.push(node);
 }
 const elements=new Map(descendants(document).filter(node=>node.id).map(node=>[node.id,node]));
 document.getElementById=id=>elements.get(id)||null;
 document.createElement=tag=>new Element(tag);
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
function setup({linked=true,profileStatus=200,pending=false}={}){
 const {document,elements}=documentFixture(),requests=[],navigations=[],images=[],timers=new Map(),intercepts=[];
 const accounts={alpha:account('alpha',linked?'190':null),beta:account('beta','191')};
 let session='alpha',timerId=0;
 const profile=key=>({ok:true,student:{id:key==='alpha'?'190':'191',full_name:key+' Academy name'},revision:1,public_profile:false,photo_key:null,photo_url:null,enrolments:[{course_key:'online_tree_planting',status:'active',enrollment_token:'private-course-token-'+key}],progress:[]});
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
  if(route==='portal/profile'&&method==='PUT')return reply({ok:true,revision:2});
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
  location:{hash:'',pathname:'/student-account/',replace:url=>navigations.push(url)},history:{replaceState(){}},
  KetsoWriting:W,KetsoPortal:{entries:[{course:'online_tree_planting',title:'Online Agroforestry'}]},fetch,
  structuredClone,crypto:globalThis.crypto,FormData,Blob,console,confirm:()=>true,
  setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id),
  setInterval:fn=>{timers.set(++timerId,fn);return timerId;},clearInterval:id=>timers.delete(id)
 });
 for(const source of scripts)vm.runInContext(source,context);
 const get=id=>{assert.ok(elements.has(id),'real page contains '+id);return elements.get(id);};
 const event=target=>({target,preventDefault(){}});
 const click=async target=>{const node=typeof target==='string'?get(target):target;await node.onclick(event(node));await flush();};
 const submit=async id=>{const node=get(id);await node.onsubmit(event(node));await flush();};
 return {get,document,requests,navigations,images,accounts,profile,ready:flush,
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
 const p=setup();await p.ready();p.expire();await p.click('refresh');
 assert.equal(p.get('workspace').hidden,true);assert.equal(p.get('auth').hidden,false);
 for(const id of ['accountName','accountEmail','accountStudentNumber','accountProfileName'])assert.equal(p.get(id).textContent,'');
 await p.login('beta');
 assert.equal(p.get('accountEmail').textContent,'beta@example.test');assert.equal(p.get('accountStudentNumber').textContent,'191');
 assert.equal(p.get('draftText').value,'beta saved draft');assert.doesNotMatch(p.get('identity').textContent,/alpha/);
});

for(const status of [200,401])test('stale account response '+status+' cannot restore or clear the next signed-in account',async()=>{
 const p=setup();await p.ready();const delayed=p.defer('me'),oldRefresh=p.click('refresh');await delayed.started;
 await p.click('logout');await p.login('beta');
 delayed.resolve(status===200?clone(p.accounts.alpha):{error:'Old session expired.'},status);await oldRefresh;
 assert.equal(p.get('workspace').hidden,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'191');assert.equal(p.get('draftText').value,'beta saved draft');
});

for(const status of [200,401])test('stale profile response '+status+' cannot relabel or expire the next account',async()=>{
 const p=setup();const delayed=p.defer('portal/profile');await delayed.started;
 await p.click('logout');await p.login('beta');
 delayed.resolve(status===200?p.profile('alpha'):{error:'Old session expired.'},status);await p.ready();
 assert.equal(p.get('workspace').hidden,false);assert.equal(p.get('accountEmail').textContent,'beta@example.test');
 assert.equal(p.get('accountStudentNumber').textContent,'191');assert.equal(p.get('accountProfileName').textContent,'beta Academy name');
});

test('expired autosave retains a dirty draft only for the same account and requires a manual save',async()=>{
 const p=setup();await p.ready();p.input('draftText','Alpha unsaved text');p.expire();await p.timers();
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
 const p=setup();await p.ready();p.input('draftText','Alpha unsaved text');p.expire();await p.timers();
 await p.login('beta');assert.equal(p.get('draftText').value,'beta saved draft');
 assert.equal(p.requests.some(request=>request.session==='beta'&&JSON.stringify(request.body||{}).includes('Alpha unsaved text')),false);
 await p.click('logout');await p.login('alpha');assert.equal(p.get('draftText').value,'alpha saved draft');
});

test('a failed no-change save does not prevent sign-out',async()=>{
 const p=setup();await p.ready();const delayed=p.defer('drafts/motivation','PUT');
 const tab=p.document.querySelectorAll('[data-area]').find(node=>node.dataset.area==='report'),switching=p.click(tab);
 await delayed.started;delayed.resolve({error:'Temporary save failure.'},503);await switching;
 await p.click('logout');
 assert.ok(p.requests.some(request=>request.route==='auth/logout'));
 assert.equal(p.get('workspace').hidden,true);assert.equal(p.get('accountEmail').textContent,'');
 assert.deepEqual(p.navigations,['/student-account/']);
});

for(const loaded of [false,true])test('account switch clears '+(loaded?'loaded':'pending')+' replacement photo before profile save',async()=>{
 const p=setup();await p.ready();const input=p.get('replacePhoto');input.files=[{type:'image/jpeg',size:10}];input.onchange();
 const oldImage=p.images.at(-1);if(loaded)oldImage.onload();
 p.expire();await p.click('refresh');await p.login('beta');if(!loaded)oldImage.onload();
 await p.submit('editAcademy');
 const saved=p.requests.find(request=>request.route==='portal/profile'&&request.method==='PUT');
 assert.equal(saved.session,'beta');assert.equal(saved.body.profilePhoto,undefined);assert.equal(input.value,'');
});
