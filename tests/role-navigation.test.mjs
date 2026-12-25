import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const app=await readFile('public/app.js','utf8');
const auth=await readFile('public/auth.js','utf8');
const html=await readFile('public/console.html','utf8');
const css=await readFile('public/style.css','utf8');
const select=(source,prefix)=>source.split('\n').find(line=>line.startsWith(prefix));
let shown,hash,crumb,stops=0;
const element={classList:{remove(){},toggle(){}},set textContent(value){crumb=value;}};
const ctx=vm.createContext({
  window:{activeProfile:{role:'admin',status:'active'},adminPage:()=>shown='admin',scrollTo(){}},
  document:{querySelectorAll:()=>[]},$:()=>element,location:{hash:''},
  historyReplace:p=>{hash=p},stopCamera:()=>stops++,
  updateNav(){},refreshIcons(){},overview:()=>shown='overview',screenPage:()=>shown='screen',
  historyPage:()=>shown='history',alerts:()=>shown='alerts',reports:()=>shown='reports',
  settingsPage:()=>shown='settings',help:()=>shown='help',
});
vm.runInContext('let page;'+select(app,'const pageNames=')+'\n'+select(app,'function go(')+'\nglobalThis.navigate=go;',ctx);
for(const route of ['overview','screen','history','alerts','reports','settings','help','admin','constructor','__proto__','']){
  ctx.navigate(route);assert.equal(shown,'admin');assert.equal(hash,'admin');assert.equal(crumb,'Management overview');
}
ctx.window.activeProfile.role='reviewer';
for (const route of ['overview','screen','history','alerts','reports','settings','help']) {
  ctx.navigate(route);assert.equal(shown,route);assert.equal(hash,route);
}
ctx.navigate('admin');assert.equal(shown,'overview');
ctx.navigate('__proto__');assert.equal(shown,'overview');
ctx.window.activeProfile.status='pending';ctx.navigate('screen');assert.equal(shown,'overview');
assert.match(auth,/dataset\.role=p\.role/);
assert.match(auth,/go\(p\.role==='admin'\?'admin':/);
assert.match(html,/id="admin-nav" data-admin-section="overview"/);
assert.match(html,/<nav id="nav" class="reviewer-only">/);
assert.match(html,/class="icon-btn reviewer-only" data-page="alerts"/);
assert.match(css,/#app-shell:not\(\[data-role="admin"\]\) \.admin-only,#app-shell\[data-role="admin"\] \.reviewer-only\{display:none!important\}/);
console.log('PASS: admin-only routing for all known and unknown hashes; reviewer routes retained; reviewer cannot access admin route; role-based navigation visibility rules.');
