import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source=await readFile('public/app.js','utf8'),auth=await readFile('public/auth.js','utf8'),html=await readFile('public/console.html','utf8');
const nodes=new Map(), listeners=new Map(), events=new Map(), local=new Map();
function element(id){
  if(nodes.has(id))return nodes.get(id);
  const css=new Set(id==='#app-shell'?['hidden']:[]);
  const el={id,innerHTML:'',textContent:'',style:{},dataset:{},hidden:false,value:'',classList:{add:x=>css.add(x),remove:x=>css.delete(x),contains:x=>css.has(x),toggle:(x,on)=>on===undefined?(css.has(x)?css.delete(x):css.add(x)):on?css.add(x):css.delete(x)},removeAttribute:key=>{if(key==='data-role')delete el.dataset.role},addEventListener(){}};
  nodes.set(id,el);return el;
}
const register=(m,k,fn)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(fn)};
let current={user_id:'admin-test',name:'Admin Test',email:'admin@example.invalid',role:'admin',status:'active'},failLogout=false,logoutCalls=0;
const ctx=vm.createContext({console,Date,URL,AbortSignal,structuredClone,setTimeout:()=>0,clearTimeout(){},setInterval(){},confirm:()=>true,
  location:{hash:'',href:'https://test.invalid/console'},history:{replaceState:(_a,_b,hash)=>{ctx.location.hash=hash}},
  localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
  document:{querySelector:element,querySelectorAll:()=>[],addEventListener:(k,fn)=>register(listeners,k,fn),hidden:false},lucide:{createIcons(){}},
  fetch:async(path,opt)=>{
    let data,status=200;
    if(path==='/api/auth'){if(current)data={profile:current};else{status=401;data={error:'Sign in to continue.'}}}
    else if(path==='/api/admin')data={users:[],events:[]};
    else if(path==='/api/logout'){logoutCalls++;if(failLogout)throw Error('Network offline');current=null;data={signedOut:true}}
    else throw Error('Unexpected endpoint '+path);
    return {ok:status===200,status,json:async()=>data};
  },addEventListener:(k,fn)=>register(events,k,fn),scrollTo(){}
});
ctx.window=ctx;vm.runInContext(source,ctx);vm.runInContext(auth,ctx);
const settle=()=>new Promise(res=>setImmediate(res));await settle();
assert.equal(ctx.location.hash,'#admin');assert.equal(element('#app-shell').dataset.role,'admin');
assert.match(html,/data-auth="logout" aria-label="Sign out"/);
for (const [section,title] of [['users','User management'],['pending','Pending approvals'],['activity','Activity log'],['overview','Management overview']]){
  ctx.selectAdminSection(section);assert.equal(element('#crumb').textContent,title);assert.match(element('#main').innerHTML,new RegExp(title));
}
assert.ok(!html.includes('>Admin panel<'));
async function clickSignOut(){
 const target={dataset:{auth:'logout'},disabled:false,closest:()=>target};
 for(const fn of listeners.get('click'))await fn({target,preventDefault(){}});
 await settle();
}
await clickSignOut();assert.equal(logoutCalls,1);assert.equal(current,null);assert.equal(ctx.activeProfile,null);
assert.equal(element('#app-shell').classList.contains('hidden'),true);assert.match(element('#auth-gate').innerHTML,/You have been signed out/);assert.equal(ctx.location.hash,'#overview');
current={user_id:'reviewer-test',name:'Reviewer Test',email:'reviewer@example.invalid',role:'reviewer',status:'active'};
await ctx.bootAccount();assert.equal(element('#app-shell').dataset.role,'reviewer');assert.match(element('#main').innerHTML,/Overview/);assert.equal(ctx.counts().all,0);assert.match(element('#main').innerHTML,/No screenings found/);
const real={id:'IS-REAL-001',type:'Passport',date:'2026-12-25T08:00:00Z',level:'low',score:0,issues:[],demo:false,review:'Reviewed',ocr:99};
local.set('identityshield-v3-records:reviewer-test',JSON.stringify([{...real,id:'IS-DEMO-001',demo:true},{...real,id:'IS-TRAINING-NEW',demo:true},real]));
await ctx.bootAccount();assert.equal(ctx.counts().all,1);assert.equal(JSON.parse(local.get('identityshield-v3-records:reviewer-test')).length,1);assert.match(element('#main').innerHTML,/IS-REAL-001/);assert.ok(!element('#main').innerHTML.includes('IS-DEMO-001'));
ctx.go('screen');assert.ok(!element('#main').innerHTML.includes('Try training samples'));assert.match(element('#main').innerHTML,/Drop document image here/);
ctx.go('settings');assert.ok(!element('#main').innerHTML.includes('Restore training cases'));
failLogout=true;await clickSignOut();assert.equal(logoutCalls,2);assert.match(element('#auth-gate').innerHTML,/Sign out not confirmed/);assert.equal(element('#app-shell').classList.contains('hidden'),true);assert.equal(ctx.activeProfile,null);assert.ok(current);
failLogout=false;await clickSignOut();assert.equal(logoutCalls,3);assert.equal(current,null);assert.match(element('#auth-gate').innerHTML,/You have been signed out/);
current={user_id:'admin-test',name:'Admin Test',email:'admin@example.invalid',role:'admin',status:'active'};await ctx.bootAccount();current=null;for(const fn of events.get('storage'))fn({key:'identityshield-session-logout',newValue:'test'});assert.equal(ctx.activeProfile,null);assert.match(element('#auth-gate').innerHTML,/signed out in another tab/);
console.log('PASS: real client click handlers for admin and reviewer logout, cookie/API success, locked error state and retry, cross-tab logout, hash restoration and correct role view.');
