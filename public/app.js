'use strict';
const $=id=>document.getElementById(id);
let csrf, user, labs=[];
const message=(id,text,success=false)=>{const e=$(id);e.textContent=text;e.classList.toggle('success',success);};
function element(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
async function api(url,method='GET',body){
  if(method!=='GET'&&!csrf){const r=await fetch('/api/csrf-token');if(!r.ok)throw new Error('Could not start your session. Refresh and try again.');csrf=(await r.json()).csrfToken;}
  const r=await fetch(url,{method,headers:method==='GET'?{}:{'Content-Type':'application/json','x-csrf-token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok)throw new Error(data.error||'Request failed. Please try again.');
  if(data.csrfToken)csrf=data.csrfToken;
  return data;
}
async function busy(button,action,errorId='global-message'){
  button.disabled=true;message(errorId,'');
  try{await action();}catch(e){message(errorId,e.message);}finally{button.disabled=false;}
}
async function google(link,button){await busy(button,async()=>{const {url}=await api('/api/google/start','POST',{link});location.assign(url);},user?'global-message':'login-message');}
function state(id,text){$(id).replaceChildren(element('p',text,'empty'));}
function showPanel(id){document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==id);document.querySelectorAll('[data-panel]').forEach(b=>{if(b.dataset.panel===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});message('global-message','');if(id==='bookings-panel')loadBookings();if(id==='staff-panel')loadBookings(true);}
async function loadLabs(){
  state('labs-list','Loading labs…');
  try{
    labs=await api('/api/labs');$('labs-list').replaceChildren();$('staff-lab').replaceChildren();
    if(!labs.length)state('labs-list','No labs available. Please check again later.');
    labs.forEach((lab,i)=>{
      const card=element('article',undefined,'card');card.append(element('span',`WORKSPACE ${String(i+1).padStart(2,'0')}`,'number'),element('h3',lab.name),element('p',lab.location,'location'),element('p',lab.equipment));
      const button=element('button',user.role==='student'?'Choose workstation':'View workstations');button.addEventListener('click',()=>busy(button,()=>chooseLab(lab)));card.append(button);$('labs-list').append(card);
      const option=element('option',lab.name);option.value=lab.id;$('staff-lab').append(option);
    });
  }catch(e){state('labs-list',e.message);}
}
async function chooseLab(lab){
  $('slots-section').hidden=false;$('selected-lab').textContent=lab.name;$('workstation').replaceChildren();state('slots-list','Loading workstations…');
  const rows=await api(`/api/labs/${lab.id}/workstations`);
  rows.forEach(w=>{const option=element('option',w.name);option.value=w.id;$('workstation').append(option);});
  if(!rows.length)state('slots-list','No workstations available in this lab.');
  else if(user.role==='student')await loadSlots();
  else state('slots-list',`${rows.length} workstations. Sign in as a student to book.`);
  $('slots-section').scrollIntoView({behavior:'smooth',block:'start'});$('workstation').focus();
}
async function loadSlots(){
  if(!$('workstation').value)return;
  state('slots-list','Checking availability…');
  try{
    const slots=await api(`/api/slots?workstationId=${encodeURIComponent($('workstation').value)}&date=${encodeURIComponent($('slot-date').value)}`);$('slots-list').replaceChildren();
    if(!slots.length)state('slots-list','No future slots available for this date. Try another date.');
    for(const slot of slots){const b=element('button',`${String(slot.hour).padStart(2,'0')}:00 – ${String(slot.hour+1).padStart(2,'0')}:00`,'secondary');b.setAttribute('aria-label',`Book ${slot.date} at ${slot.hour}:00`);b.onclick=()=>busy(b,async()=>{try{await api('/api/bookings','POST',slot);message('global-message','Booked. You can find this slot in My bookings.',true);}finally{await loadSlots();}});$('slots-list').append(b);}
  }catch(e){state('slots-list',e.message);}
}
async function loadBookings(staff=false){
  const id=staff?'staff-bookings':'bookings-list';state(id,'Loading bookings…');
  try{
    const rows=await api(staff?'/api/staff/bookings':'/api/bookings');$(id).replaceChildren();
    if(!rows.length)state(id,staff?'There are no bookings yet.':'No bookings yet. Explore labs to reserve your first slot.');
    for(const b of rows){const card=element('article',undefined,'card');card.append(element('h3',b.lab_name),element('p',b.workstation_name),element('p',`${b.slot_date} · ${String(b.hour).padStart(2,'0')}:00–${String(b.hour+1).padStart(2,'0')}:00 · Europe/Sofia`));
      if(staff)card.append(element('p',b.email));else{const button=element('button','Cancel booking','secondary');button.onclick=()=>busy(button,async()=>{await api(`/api/bookings/${b.id}`,'DELETE');await loadBookings();message('global-message','Booking cancelled.',true);});card.append(button);}$(id).append(card);}
  }catch(e){state(id,e.message);}
}
if($('login-form')){
  const authError=new URLSearchParams(location.search).get('authError');if(authError)message('login-message',authError);
  $('login-form').onsubmit=e=>{e.preventDefault();busy(e.submitter,async()=>{await api('/api/login','POST',{email:$('email').value,password:$('password').value});location.assign('/labs');},'login-message');};
  $('google-login').onclick=e=>google(false,e.currentTarget);
}else{
  (async()=>{
    try{user=await api('/api/me');}catch{location.replace('/login');return;}
    $('user-label').textContent=`${user.email} · ${user.role}`;
    $('staff-tab').hidden=user.role!=='staff';$('bookings-tab').hidden=user.role!=='student';$('mcp-card').hidden=user.role!=='student';
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Sofia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
    const today=`${parts.year}-${parts.month}-${parts.day}`;$('slot-date').value=today;$('slot-date').min=today;
    document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>showPanel(b.dataset.panel));
    $('logout-btn').onclick=e=>busy(e.currentTarget,async()=>{await api('/api/logout','POST');location.replace('/login');});
    $('reload-labs').onclick=loadLabs;$('reload-bookings').onclick=()=>loadBookings();$('reload-staff').onclick=()=>loadBookings(true);
    $('slots-form').onsubmit=e=>{e.preventDefault();loadSlots();};
    $('recommend-form').onsubmit=e=>{e.preventDefault();busy(e.submitter,async()=>{message('recommend-result','Finding a lab…');const result=await api('/api/recommendations','POST',{description:$('description').value});const container=$('recommend-result');container.replaceChildren();if(result.error){container.textContent=result.error;return;}container.append(element('h3',result.lab.name),element('p',result.lab.equipment));const button=element('button','View this lab','secondary');button.onclick=()=>busy(button,()=>chooseLab(result.lab));container.append(button);});};
    $('lab-form').onsubmit=e=>{e.preventDefault();busy(e.submitter,async()=>{await api('/api/labs','POST',Object.fromEntries(new FormData(e.target)));e.target.reset();await loadLabs();message('global-message','Lab added.',true);});};
    $('workstation-form').onsubmit=e=>{e.preventDefault();busy(e.submitter,async()=>{await api('/api/workstations','POST',Object.fromEntries(new FormData(e.target)));$('workstation-name').value='';message('global-message','Workstation added.',true);});};
    $('google-link').onclick=e=>google(true,e.currentTarget);
    $('mcp-token').onclick=e=>busy(e.currentTarget,async()=>{const result=await api('/api/mcp-token','POST');$('token-output').value=result.token;message('global-message','Token created. Copy it now; signing out revokes it.',true);});
    $('copy-token').onclick=e=>busy(e.currentTarget,async()=>{if(!$('token-output').value)throw new Error('Create a token first.');await navigator.clipboard.writeText($('token-output').value);message('global-message','Token copied.',true);});
    await loadLabs();
    const authError=new URLSearchParams(location.search).get('authError');if(authError)message('global-message',authError);
  })().catch(e=>message('global-message',e.message));
}
