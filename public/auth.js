'use strict';
window.activeProfile=null;
let adminData=null,adminError='',adminQuery='',adminTab='users',adminSection='overview',sessionEpoch=0,logoutPending=false,sessionChecking=false;
const logoutSignal='identityshield-session-logout';
async function api(path, options={}){
  const res=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',...(typeof AbortSignal!=='undefined'&&typeof AbortSignal.timeout==='function'?{signal:AbortSignal.timeout(15000)}:{}),...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});
  let data;try{data=await res.json()}catch{throw Object.assign(new Error('Account service is unavailable. Please retry.'),{status:res.status})}
  if(!res.ok)throw Object.assign(new Error(data.error||'Request failed.'),{status:res.status});
  return data;
}
const authLogo=()=>'<div class="auth-brand"><div class="brand-mark">'+icon('shield-check')+'</div><div><strong>IdentityShield<span> AI</span></strong><small>Document intelligence</small></div></div>';
function gate(content){
  $('#app-shell').classList.add('hidden');$('#app-shell').removeAttribute('data-role');$('#auth-gate').classList.remove('hidden');
  closeModal();$('#modal-content').innerHTML='';$('#sidebar').classList.remove('open');$('#scrim').classList.remove('show');main.innerHTML='';adminData=null;adminError='';adminQuery='';adminTab='users';adminSection='overview';
  $('#auth-gate').innerHTML='<div class="auth-left">'+authLogo()+'<div class="auth-visual"><div class="auth-shield">'+icon('shield-check')+'</div><h1>Secure document screening.</h1><p>Review documents, extract text and investigate consistency findings in one workspace.</p><div class="auth-benefits"><span>'+icon('lock-keyhole')+' Secure account access</span><span>'+icon('scan-line')+' On-device document analysis</span><span>'+icon('users')+' Reviewer & administrator roles</span></div></div><small class="auth-caption">Research prototype · Hackathon workspace</small></div><div class="auth-right"><div class="auth-form">'+content+'</div><small class="auth-footer">Identity documents and OCR results remain on your device.</small></div>';
  refreshIcons();
}
function authTabs(mode){return '<div class="auth-tabs"><button type="button" data-auth="login" class="'+(mode==='login'?'selected':'')+'">Sign in</button><button type="button" data-auth="register" class="'+(mode==='register'?'selected':'')+'">Register</button></div>'}
function passField(id,label,autocomplete,placeholder){return '<label class="field">'+label+'<div class="password-field"><input id="'+id+'" type="password" required '+(autocomplete==='new-password'?'minlength="10"':'')+' maxlength="128" autocomplete="'+autocomplete+'" placeholder="'+placeholder+'"><button type="button" class="icon-btn password-toggle" data-password-toggle="'+id+'" aria-label="Show '+label.toLowerCase()+'">'+icon('eye')+'</button></div></label>'}
function showLogin(message='',email=''){
  sessionEpoch++;window.activeProfile=null;
  gate(authTabs('login')+'<div class="auth-form-icon">'+icon('key-round')+'</div><h2>Welcome back</h2><p>Sign in to your IdentityShield account.</p>'+(message?'<div class="notice">'+e(message)+'</div>':'')+'<form id="login-form"><label class="field">Email address<input id="login-email" type="email" required maxlength="254" autocomplete="username" placeholder="name@example.com" value="'+e(email)+'"></label>'+passField('login-password','Password','current-password','Enter your password')+'<div id="auth-error" class="notice warn hidden" role="alert"></div><button class="btn primary auth-primary" id="login-submit" type="submit">'+icon('log-in')+' Sign in</button></form><div class="auth-divider"></div><p class="auth-switch">New reviewer? <button type="button" class="inline-link" data-auth="register">Create an account</button></p><p class="subtext">Administrators and reviewers use the same sign-in page.</p>');
}
function showRegister(){
  sessionEpoch++;window.activeProfile=null;
  gate(authTabs('register')+'<div class="auth-form-icon">'+icon('user-plus')+'</div><h2>Create your account</h2><p>Register as a reviewer to request workspace access.</p><form id="register-form"><label class="field">Full name<input id="register-name" required minlength="2" maxlength="100" placeholder="Your full name" autocomplete="name"></label><label class="field">Email address<input id="register-email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>'+passField('register-password','Password','new-password','At least 10 characters')+passField('register-confirm','Confirm password','new-password','Repeat your password')+'<div class="notice">New reviewer accounts require approval by an administrator.</div><div id="auth-error" class="notice warn hidden" role="alert"></div><button class="btn primary auth-primary" id="register-submit" type="submit">'+icon('user-check')+' Register</button></form><p class="auth-switch">Already registered? <button type="button" data-auth="login" class="inline-link">Sign in</button></p>');
}
function showBlocked(p){
  sessionEpoch++;window.activeProfile=null;let suspended=p.status==='suspended';
  gate('<div class="auth-form-icon">'+icon(suspended?'shield-off':'clock')+'</div><span class="pill '+(suspended?'high':'review')+'">'+(suspended?'Suspended':'Pending approval')+'</span><h2>'+(suspended?'Account access suspended':'Registration complete')+'</h2><p>'+(suspended?'An administrator has suspended this reviewer profile. Contact the workspace administrator.':'Your profile is registered and waiting for administrator approval.')+'</p><div class="notice"><b>'+e(p.name)+'</b><br>'+e(p.email)+'</div><button class="btn primary auth-primary" data-auth="retry">'+icon('refresh-cw')+' Check account status</button><button class="btn secondary auth-primary" data-auth="logout">'+icon('log-out')+' Sign out</button>');
}
function showError(msg){sessionEpoch++;window.activeProfile=null;gate('<div class="auth-form-icon">'+icon('circle-alert')+'</div><h2>Unable to load your account</h2><p>'+e(msg)+'</p><button class="btn primary auth-primary" data-auth="retry">'+icon('refresh-cw')+' Retry</button><button class="btn secondary auth-primary" data-auth="login">Back to sign in</button>')}
function activateProfile(p){
  sessionEpoch++;window.activeProfile=p;
  const suffix=encodeURIComponent(p.user_id);
  key='identityshield-v3-records:'+suffix;
  settingsKey='identityshield-v3-settings:'+suffix;
  let legacy=p.role==='admin'?loadRealScreenings('identityshield-v1-records'):[];
  const stored=load(settingsKey,{name:p.name,persist:true});
  settings={name:p.name,persist:stored?.persist!==false};
  settings.name=p.name;
  records=settings.persist?loadRealScreenings(key,legacy):[];
  // Copy pre-update anonymous history to the existing owner's local account without uploading it.
  try{if(settings.persist&&legacy.length&&!localStorage.getItem(key))save()}catch{}
  $('#app-shell').dataset.role=p.role;
  $('#auth-gate').classList.add('hidden');$('#app-shell').classList.remove('hidden');
  go(p.role==='admin'?'admin':location.hash.slice(1)||'overview');
}
function handleProfile(p){if(p.status==='active')activateProfile(p);else showBlocked(p)}
function clearSessionView(){
  sessionEpoch++;operation++;busy=false;stopCamera();scan=null;page='overview';window.activeProfile=null;records=[];filter={query:'',level:'all'};
  closeModal();historyReplace('overview');
}
async function bootAccount(){
  if(logoutPending)return;
  const epoch=sessionEpoch;
  try{const data=await api('auth');if(epoch===sessionEpoch&&!logoutPending)handleProfile(data.profile)}
  catch(err){if(epoch!==sessionEpoch||logoutPending)return;if(err.status===401)showLogin();else showError(err.message)}
}
async function logoutAccount(){
  if(logoutPending)return;
  if(scan&&(scan.image||scan.raw)&&!confirm('Sign out and discard the unsaved screening?'))return;
  logoutPending=true;clearSessionView();
  gate('<div class="auth-form-icon">'+icon('log-out')+'</div><h2>Signing out…</h2><p>Ending your secure session.</p><div class="auth-spinner"></div>');
  try{
    const result=await api('logout',{method:'POST',body:'{}',keepalive:true});
    if(result.signedOut!==true)throw Error('The account service did not confirm sign out.');
    try{localStorage.setItem(logoutSignal,String(Date.now()));}catch{}
    showLogin('You have been signed out.');
  }catch(err){
    // A network error may occur after the server has already revoked the token.
    try{await api('auth');}catch(check){if(check.status===401){try{localStorage.setItem(logoutSignal,String(Date.now()));}catch{}showLogin('You have been signed out.');return}}
    gate('<div class="auth-form-icon">'+icon('circle-alert')+'</div><h2>Sign out not confirmed</h2><p>Your workspace is locked. Please retry to securely end the server session.</p><div class="notice warn">'+e(err.message||'Connection unavailable')+'</div><button type="button" class="btn primary auth-primary" data-auth="logout">'+icon('refresh-cw')+' Retry sign out</button>');
  }finally{logoutPending=false}
}
async function saveAccountSettings(){
  const field=$('#officer-setting');if(!field||!window.activeProfile)return;const epoch=sessionEpoch,name=field.value.trim();
  try{
    const data=await api('profile',{method:'PATCH',body:JSON.stringify({name})});
    if(epoch!==sessionEpoch)return;window.activeProfile=data.profile;settings.name=data.profile.name;if($('#persist'))settings.persist=$('#persist').value==='true';save();updateNav();notify('Account settings saved.');
  }catch(err){notify(err.message)}
}
const adminSections={overview:['Management overview','Monitor reviewer access and recent operational activity.'],users:['User management','Manage registered reviewers, account status and access.'],pending:['Pending approvals','Review new registrations before granting workspace access.'],activity:['Activity log','Monitor approval, suspension and reactivation events.']};
function adminPage(){
  if(window.activeProfile?.role!=='admin'){go('overview');return;}
  renderAdminFrame();loadAdmin();
}
function renderAdminFrame(){
  const [title,description]=adminSections[adminSection]||adminSections.overview;
  $('#crumb').textContent=title;
  document.querySelectorAll('[data-admin-section]').forEach(b=>{const active=b.dataset.adminSection===adminSection;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  main.innerHTML=head(title,description,button('Refresh','refresh-cw','admin-refresh'))+'<div id="admin-content"><div class="card empty"><div class="auth-spinner"></div><h3>Loading account information…</h3></div></div>';
  refreshIcons();renderAdmin();
}
function selectAdminSection(section){
  if(window.activeProfile?.role!=='admin'||!Object.hasOwn(adminSections,section))return;
  adminSection=section;adminQuery='';adminTab=section==='pending'?'pending':'users';
  $('#sidebar').classList.remove('open');$('#scrim').classList.remove('show');
  renderAdminFrame();window.scrollTo(0,0);if(!adminData)loadAdmin();
}
function adminAccount(){
  if(window.activeProfile?.role!=='admin')return;
  $('#modal-content').innerHTML='<h2>Administrator account</h2><div class="notice"><b>'+e(window.activeProfile.email)+'</b><br>Administrator</div><div class="admin-account-fields">'+inputField('officer-setting','Display name',settings.name,'Your name')+button('Save name','check','settings-save','primary')+'<h3>Change password</h3>'+passField('current-password','Current password','current-password','Current password')+passField('new-password','New password','new-password','At least 10 characters')+passField('confirm-new-password','Confirm new password','new-password','Repeat your password')+button('Change password','lock-keyhole','change-password','primary')+'</div>';
  $('#modal').hidden=false;refreshIcons();
}
function statusPill(status){return '<span class="pill '+(status==='active'?'low':status==='pending'?'review':'high')+'">'+e(status[0].toUpperCase()+status.slice(1))+'</span>'}
function adminRows(){
  let q=adminQuery.toLowerCase().trim(), users=adminData.users.filter(u=>(adminTab==='users'||adminTab===u.status)&&(!q||[u.name,u.email,u.role,u.status].join(' ').toLowerCase().includes(q)));
  return users.length?'<div class="table-wrap"><table><thead><tr><th>Account</th><th>Role</th><th>Account status</th><th>Registered</th><th>Actions</th></tr></thead><tbody>'+users.map(u=>'<tr><td><div class="doc-cell"><span class="avatar">'+e(u.name.split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase())+'</span><div>'+e(u.name)+(u.user_id===window.activeProfile.user_id?' <span class="muted">(you)</span>':'')+'<small>'+e(u.email)+'</small></div></div></td><td>'+e(u.role==='admin'?'Admin':'Reviewer')+'</td><td>'+statusPill(u.status)+'</td><td>'+e(fmtDate(u.created_at))+'</td><td>'+(u.role==='admin'?'<span class="muted">Protected admin</span>':u.status==='pending'?'<button class="btn primary small" data-admin-user="'+e(u.user_id)+'" data-admin-status="active">Approve</button> <button class="btn secondary small" data-admin-user="'+e(u.user_id)+'" data-admin-status="suspended">Suspend</button>':u.status==='active'?'<button class="btn danger small" data-admin-user="'+e(u.user_id)+'" data-admin-status="suspended">Suspend</button>':'<button class="btn primary small" data-admin-user="'+e(u.user_id)+'" data-admin-status="active">Reactivate</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">'+icon('users')+'<h3>No matching accounts</h3><p>New reviewer registrations appear here.</p></div>';
}
function adminUserCard(){
  const isPending=adminSection==='pending';
  return '<div class="card"><div class="card-head"><div><h2>'+(isPending?'Approval queue':'Registered accounts')+'</h2><p>'+(isPending?'Approve or suspend new reviewer accounts.':'Registration, role and access status')+'</p></div></div><div class="filters"><input class="search-input" id="admin-search" aria-label="Search accounts" placeholder="Search by name or email" value="'+e(adminQuery)+'">'+(isPending?'':'<select id="admin-status-filter" aria-label="Filter accounts by status"><option value="users">All accounts</option>'+['active','pending','suspended'].map(s=>'<option value="'+s+'" '+(adminTab===s?'selected':'')+'>'+s[0].toUpperCase()+s.slice(1)+'</option>').join('')+'</select>')+'</div><div id="admin-table">'+adminRows()+'</div></div>';
}
function adminActivityCard(recent=false){
  const events=recent?adminData.events.slice(0,5):adminData.events;
  return '<div class="card"><div class="card-head"><div><h2>'+(recent?'Recent activity':'Administrative activity')+'</h2><p>Account status changes</p></div>'+(recent?'<button class="btn secondary small" data-admin-section="activity">'+icon('chevron-right')+'View all</button>':'')+'</div>'+(events.length?'<div class="table-wrap"><table><thead><tr><th>Action</th><th>Reviewer</th><th>Changed by</th><th>Date & time</th></tr></thead><tbody>'+events.map(a=>'<tr><td>'+e(a.action)+'</td><td>'+e(a.target_name||'Account')+'</td><td>'+e(a.actor_name||'Admin')+'</td><td>'+e(fmtDate(a.created_at)+' '+fmtTime(a.created_at))+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">'+icon('clipboard-check')+'<h3>No administrative changes yet</h3><p>Account status updates will appear here.</p></div>')+'</div>';
}
function renderAdmin(){
  if(window.activeProfile?.role!=='admin'||page!=='admin'||!$('#admin-content'))return;
  if(adminError){$('#admin-content').innerHTML='<div class="card card-pad"><div class="notice warn">'+e(adminError)+'</div>'+button('Retry','refresh-cw','admin-refresh','primary')+'</div>';refreshIcons();return}
  if(!adminData)return;
  const u=adminData.users,active=u.filter(x=>x.status==='active').length,pending=u.filter(x=>x.status==='pending').length,suspended=u.filter(x=>x.status==='suspended').length;
  const badge=$('#admin-pending-count');badge.textContent=pending;badge.hidden=!pending;
  if(adminSection==='activity')$('#admin-content').innerHTML=adminActivityCard();
  else if(adminSection==='users'||adminSection==='pending')$('#admin-content').innerHTML=adminUserCard();
  else $('#admin-content').innerHTML='<div class="admin-overview-banner"><div class="admin-banner-copy"><div class="admin-banner-symbol">'+icon('user-check')+'</div><div><h2>'+(pending?pending+' reviewer '+(pending===1?'request needs':'requests need')+' your attention':'You’re up to date')+'</h2><p>'+(pending?'Review new account requests before granting access.':'No reviewer registrations are waiting for approval.')+'</p></div></div><button class="btn primary" data-admin-section="pending">'+icon('user-check')+'Review requests</button></div><div class="admin-content-stack"><div class="stats">'+stat('Registered accounts',u.length,'All profiles','users')+stat('Active accounts',active,'Approved access','user-check','green')+stat('Pending approval',pending,'Awaiting review','clock','orange')+stat('Suspended',suspended,'Access disabled','shield-off','red')+'</div>'+adminUserCard()+adminActivityCard(true)+'</div>';
  refreshIcons();
}
async function loadAdmin(){const id=window.activeProfile?.user_id,epoch=sessionEpoch;if(window.activeProfile?.role!=='admin')return;try{adminError='';const result=await api('admin');if(epoch!==sessionEpoch||window.activeProfile?.user_id!==id||window.activeProfile.role!=='admin')return;adminData=result;renderAdmin()}catch(err){if(epoch!==sessionEpoch||window.activeProfile?.user_id!==id)return;adminError=err.message;renderAdmin()}}
document.addEventListener('submit',async ev=>{
  const mode=ev.target.id==='register-form'?'register':ev.target.id==='login-form'?'login':null;
  if(!mode)return;
  ev.preventDefault();if(logoutPending)return;const epoch=++sessionEpoch;let submit=$('#'+mode+'-submit'),errBox=$('#auth-error');errBox.classList.add('hidden');
  const data={email:$('#'+mode+'-email').value.trim(),password:$('#'+mode+'-password').value};
  if(mode==='register'){data.name=$('#register-name').value.trim();if(data.password!==$('#register-confirm').value){errBox.textContent='Passwords do not match.';errBox.classList.remove('hidden');return}}
  submit.disabled=true;submit.textContent=mode==='login'?'Signing in…':'Creating account…';
  try{const result=await api(mode,{method:'POST',body:JSON.stringify(data)});if(epoch!==sessionEpoch)return;handleProfile(result.profile);if(result.profile.status==='active')notify('Welcome, '+result.profile.name+'.')}
  catch(err){if(epoch!==sessionEpoch)return;errBox.textContent=err.message;errBox.classList.remove('hidden');submit.disabled=false;submit.innerHTML=icon(mode==='login'?'log-in':'user-check')+(mode==='login'?' Sign in':' Register');refreshIcons()}
});
document.addEventListener('click',async ev=>{
  let b=ev.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.auth==='retry'){b.disabled=true;await bootAccount()}
  if(b.dataset.auth==='login')showLogin();
  if(b.dataset.auth==='register')showRegister();
  if(b.dataset.auth==='logout'){ev.preventDefault();await logoutAccount();return;}
  if(b.dataset.passwordToggle){let inp=$('#'+b.dataset.passwordToggle);if(inp){let reveal=inp.type==='password';inp.type=reveal?'text':'password';b.innerHTML=icon(reveal?'eye-off':'eye');b.setAttribute('aria-label',reveal?'Hide password':'Show password');refreshIcons()}}
  if(b.dataset.action==='change-password'){const epoch=sessionEpoch;if(!window.activeProfile)return;let current=$('#current-password')?.value,newpw=$('#new-password')?.value,confirmPw=$('#confirm-new-password')?.value;if(!current||!newpw||newpw.length<10||newpw!==confirmPw){notify('Enter current password, a new password of at least 10 characters, and matching confirmation.');return}b.disabled=true;try{let data=await api('password',{method:'POST',body:JSON.stringify({current_password:current,new_password:newpw})});if(epoch!==sessionEpoch)return;window.activeProfile=data.profile;['current-password','new-password','confirm-new-password'].forEach(id=>{const field=$('#'+id);if(field)field.value='' });notify('Password changed securely. Other sessions were signed out.')}catch(err){notify(err.message)}finally{b.disabled=false}}

  if(b.dataset.adminSection){selectAdminSection(b.dataset.adminSection);return;}
  if(b.dataset.action==='admin-account'){ $('#sidebar').classList.remove('open');$('#scrim').classList.remove('show');adminAccount(); }
  if(b.dataset.action==='admin-refresh'){b.disabled=true;await loadAdmin();b.disabled=false;notify('Account list refreshed.')}
  if(b.dataset.adminUser&&window.activeProfile?.role==='admin'){
    const u=adminData?.users.find(x=>x.user_id===b.dataset.adminUser);if(!u)return;
    const next=b.dataset.adminStatus;
    if(!confirm((next==='active'?'Approve / reactivate ':'Suspend ')+u.name+'?'))return;
    b.disabled=true;
    try{await api('admin',{method:'PATCH',body:JSON.stringify({user_id:u.user_id,status:next})});await loadAdmin();notify('Reviewer account updated.')}
    catch(err){notify(err.message);b.disabled=false}
  }
});
document.addEventListener('input',ev=>{if(ev.target.id==='admin-search'&&adminData&&$('#admin-table')){adminQuery=ev.target.value;$('#admin-table').innerHTML=adminRows();refreshIcons()}});
document.addEventListener('change',ev=>{if(ev.target.id==='admin-status-filter'&&adminData&&$('#admin-table')){adminTab=ev.target.value;$('#admin-table').innerHTML=adminRows();refreshIcons()}});
async function verifySession(){
  if(!window.activeProfile||logoutPending||sessionChecking)return;sessionChecking=true;const epoch=sessionEpoch;
  try{const data=await api('auth');if(epoch!==sessionEpoch)return;if(data.profile.status!=='active'){clearSessionView();showBlocked(data.profile)}else if(data.profile.user_id!==window.activeProfile?.user_id){clearSessionView();handleProfile(data.profile)}}
  catch(err){if(epoch===sessionEpoch&&err.status===401){clearSessionView();showLogin('Your session has ended. Please sign in again.')}}
  finally{sessionChecking=false}
}
window.addEventListener('storage',ev=>{if(ev.key===logoutSignal&&ev.newValue&&window.activeProfile&&!logoutPending){clearSessionView();showLogin('You have been signed out in another tab.')}});
window.addEventListener('focus',verifySession);
window.addEventListener('pageshow',verifySession);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)verifySession()});
setInterval(verifySession,60000);
Object.assign(window,{adminPage,saveAccountSettings,logoutAccount});
bootAccount();
