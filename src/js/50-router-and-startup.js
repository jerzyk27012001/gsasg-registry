/* ============================ router ============================ */
const SCREENS = {
  pitch: {title:'GSASG Registry', crumb:'The case for a motion preservation registry', icon:'info', nav:'The case', render:renderPitch, extra:true},
  dash:  {title:'Dashboard', crumb:'Site and registry-wide overview', icon:'dash', nav:'Overview', render:renderDashboard, iniOnly:true},
  cases: {title:'Patients', crumb:'Everyone enrolled in the registry', icon:'list', nav:'Patients', render:renderCases},
  case:  {title:'Patient record', crumb:'Choose a section, then the detail you need', icon:'list', hidden:true, render:renderCase},
  survey:{title:'Check-in', crumb:'', icon:'survey', hidden:true, render:renderSurvey},
  outcomes:{title:'My outcomes', crumb:'Your results beside the registry, adjusted for case mix', icon:'dash', nav:'My outcomes', render:renderOutcomes},
  surgery:{title:'After surgery', crumb:'Confirm what was done where: dictate, snap, scan, confirm', icon:'check', nav:'After surgery', render:renderAfterSurgery},
  sponsor:{title:'Sponsor reports', crumb:'What each sponsoring company receives', icon:'survey', nav:'Sponsor reports', render:renderSponsor, iniOnly:true},
  import:{title:'Import patients', crumb:'A patient export from DrChrono or any EHR', icon:'list', nav:'Import patients', render:renderImport},
  intake:{title:'Add patient', crumb:'From a photo, an EHR file, your voice or pasted text', icon:'tablet', nav:'Add patient', render:renderIntake},
  new:   {title:'Enroll', crumb:'Core dataset: check the summary, fill what is missing, save', icon:'plus', nav:'Enroll', render:renderEnroll},
  newfull:{title:'Enrollment — full form', crumb:'Optional details', icon:'plus', hidden:true, render:renderNew},
  risk:  {title:'Risk calculator', crumb:'Point-of-care prediction from the registry cohort', icon:'dash', nav:'Risk calculator', render:renderRisk, extra:true},
  radio: {title:'Radiographic', crumb:'Segmental motion, ossification, adjacent levels', icon:'xray', nav:'Radiographic', render:renderRadio, iniOnly:true},
  proms: {title:'Follow-up', crumb:'Who needs questionnaires, and when', icon:'survey', nav:'Follow-up', render:renderProms, iniOnly:true},
  quality:{title:'Data quality', crumb:'Queries, validation rules and audit trail', icon:'check', nav:'Data quality', render:renderQuality, iniOnly:true},
  sites: {title:'Sites & screening', crumb:'Site scorecards, enrollment funnel and external linkage', icon:'cohort', nav:'Sites & screening', render:renderSites, iniOnly:true},
  dose:  {title:'Motion & outcome', crumb:'Dose-response: does preserved motion protect the adjacent level?', icon:'dash', nav:'Motion & outcome', render:renderDose, extra:true},
  planner:{title:'Study planner', crumb:'Sample size, enrollment period and time to the answer', icon:'dash', nav:'Study planner', render:renderPlanner, extra:true},
  epro:  {title:'Patient portal', crumb:'What the patient receives, and the outreach ladder', icon:'survey', nav:'Patient portal', render:renderEpro, extra:true},
  cohort:{title:'Cohort query', crumb:'Investigator and sponsor view', icon:'cohort', nav:'Cohort query', render:renderCohort, extra:true},
  model: {title:'Data model', crumb:'Schema, standards, governance, build path', icon:'db', nav:'Data model', render:renderModel, extra:true},
  access:{title:'Indications & access', crumb:'Expanded indications, insurer decisions and setting of care', icon:'compare', nav:'Indications & access', render:renderAccess, extra:true},
  bench: {title:'Benchmarks', crumb:'Your results against the registry', icon:'dash', nav:'Benchmarks', render:renderBench, extra:true},
  reports:{title:'Reports & export', crumb:'Publication tables, methods text and de-identified data', icon:'survey', nav:'Reports & export', render:renderReports, iniOnly:true},
  users: {title:'Users & access', crumb:'Approve accounts, assign sites, invite people', icon:'cohort', nav:'Users & access', render:renderUsers, iniOnly:true},
  auth:  {title:'Sign in', crumb:'', icon:'cohort', hidden:true, render:renderAuth},
  login: {title:'Switch account', crumb:'Choose who you are signed in as', icon:'cohort', hidden:true, render:renderLogin},
};
/* Surgeons and site staff see two screens. INI runs the registry from the admin
   section. Analysis and pitch screens stay in the demo behind a switch that is
   off by default. */
const NAV_SECTIONS = [
  {label:'Patients', keys:['intake','surgery','cases','outcomes']},
  {label:'Registry admin', ini:true, keys:['dash','import','proms','radio','quality','sites','sponsor','users','reports']},
  {label:'Demo extras', extras:true, keys:['pitch','epro','bench','risk','access','dose','cohort','planner','model']},
];
let demoExtras = (()=>{ try{ return localStorage.getItem('gsasg_demo_extras')==='1'; }catch(e){ return false; } })();
const homeScreen = () => isINI()? 'dash' : 'cases';
let current='pitch';
function buildNav(){
  const box=$('#navlist'); box.innerHTML='';
  const q=dueNow().length;
  const oq=allQueries().filter(x=>x.status==='Open').length;
  const iq=intakeVisibleQueue().length;
  const sq=afterQueue().length;
  NAV_SECTIONS.forEach(sec=>{
    if(sec.ini && !isINI()) return;
    if(sec.extras && !demoExtras && !sec.keys.includes(current)) return;
    box.append(el('div',{class:'navgroup'},sec.label));
    sec.keys.forEach(k=>{
      const s=SCREENS[k];
      if(s.iniOnly && !isINI()) return;
      const label = k==='cases' && !isINI()? 'My patients' : s.nav;
      box.append(el('button',{class:'navitem',type:'button','aria-current':String(current===k || (k==='cases' && (current==='case'||current==='new'||current==='newfull'))),
        onclick:()=>go(k),
        html:ICON[s.icon]+`<span>${esc(label)}</span>`
          +(k==='proms'&&q?`<span class="pill">${q}</span>`:'')
          +(k==='quality'&&oq?`<span class="pill">${oq}</span>`:'')
          +(k==='intake'&&iq?`<span class="pill" style="background:var(--s3)">${iq}</span>`:'')
          +(k==='surgery'&&sq?`<span class="pill">${sq}</span>`:'')}));
    });
  });
}
function go(k){
  current = SCREENS[k]? k : 'dash';
  if(LIVE && !['pitch','auth'].includes(current) && !(liveProfile && liveProfile.role!=='pending')) current='auth';
  if(LIVE && current==='login') current='auth';
  if(current!=='auth') document.body.classList.remove('signedout');
  if(SCREENS[current].iniOnly && !isINI()) current='cases';
  const s=SCREENS[current];
  $('#scTitle').textContent = current==='case' && openCaseId ? openCaseId : current==='cases' && !isINI()? 'My patients' : s.title;
  $('#scCrumb').textContent = current==='cases' && !isINI()? 'Patients at your site' : s.crumb;
  /* the landing page is its own header — the app chrome would only repeat it */
  $('.topbar').style.display = current==='pitch' || current==='survey' ? 'none' : '';
  document.body.classList.toggle('patientview', current==='survey');
  $('#content').style.maxWidth = current==='pitch' ? 'none' : '';
  document.body.classList.remove('navopen');
  if(current!=='intake') document.body.classList.remove('ikfocus');
  const c=$('#content'); c.innerHTML='';
  c.append(s.render());
  buildNav();
  try{ window.scrollTo({top:0,behavior:'instant'}); }catch(e){}
}
function toast(msg){
  const t=el('div',{style:`position:fixed;left:50%;bottom:26px;transform:translateX(-50%);
    background:var(--nav);color:var(--nav-ink);padding:10px 16px;border-radius:22px;
    font-size:13px;z-index:200;box-shadow:0 6px 24px rgba(0,0,0,.28)`},msg);
  document.body.append(t);
  setTimeout(()=>t.remove(),2400);
}
/* mobile nav drawer */
const closeNav = ()=>document.body.classList.remove('navopen');
$('#burger').addEventListener('click',()=>document.body.classList.toggle('navopen'));
$('#scrim').addEventListener('click',closeNav);

/* theme */
const setTheme = t => { document.documentElement.setAttribute('data-theme', t); $('#themeBtn').textContent = t==='dark'? 'Switch to light':'Switch to dark'; };
try{ const t=localStorage.getItem('gsasg_theme'); if(t==='dark'||t==='light') setTheme(t); }catch(e){}
$('#themeBtn').addEventListener('click',()=>{
  const t = document.documentElement.getAttribute('data-theme')==='dark'? 'light':'dark';
  setTheme(t); try{ localStorage.setItem('gsasg_theme',t); }catch(e){}
  go(current);
});
$('#brandGlyph').innerHTML = iniMark(34);
$('#switchBtn').addEventListener('click',()=>go('login'));
$('#extrasBtn').checked = demoExtras;
$('#extrasBtn').addEventListener('change',e=>{ demoExtras=e.target.checked; try{ localStorage.setItem('gsasg_demo_extras', demoExtras?'1':'0'); }catch(_){} buildNav(); });
applyScope(); paintWho();
if(LIVE){
  sb = SupabaseLib.createClient(SB_CFG.url, SB_CFG.anonKey,
    {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}});
  $('#switchBtn').textContent='Sign out';
  $('#switchBtn').replaceWith($('#switchBtn').cloneNode(true));
  $('#switchBtn').addEventListener('click', ()=>{ if(liveSession) liveSignOut(); else go('auth'); });
  currentUser={name:'Not signed in', role:'', scope:'all'}; paintWho();
  $('#saveChip').addEventListener('click', ()=>{ if(saveState.error){ saveState.error=null; liveFlush(); } });
  document.querySelector('.proto').innerHTML='<i></i> Demo data — not for patient information';
  sb.auth.onAuthStateChange((evt, session)=>{
    if(evt==='PASSWORD_RECOVERY'){ authMode='recover'; authMsg=null; liveSession=session; go('auth'); }
  });
  go('pitch');
  sb.auth.getSession().then(({data})=>{ if(data.session && authMode!=='recover') liveEnter(data.session); });
} else {
  go('pitch');
}
