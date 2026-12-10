/* ---------------------- accounts and site scope ----------------------
   Two INI accounts see every site. Each site account sees only its own
   patients. In production this is enforced on the server, so a site's
   browser never receives another site's rows; here the same rule is applied
   in the page to show how it behaves. */
const ACCOUNTS = [
  {id:'pi',    name:'Dr. Amir Vokshoor', role:'Principal investigator · INI', scope:'all'},
  {id:'coord', name:'INI registry coordinator', role:'Registry coordinator · INI', scope:'all'},
  {id:'nsg',   name:'NSG research coordinator', role:'Site coordinator', scope:SITE_ROSTER[0].site},
  ...SITE_ROSTER.slice(1).map((r,i)=>({id:'site'+(i+1), name:'Dr. '+r.surgeons[0], role:'Site investigator', scope:r.site})),
];
let currentUser = ACCOUNTS[0];
const isINI = () => currentUser.scope==='all';
function applyScope(){
  CASES = isINI()? ALL_CASES : ALL_CASES.filter(c=>c.site===currentUser.scope);
  SITES = isINI()? ALL_SITES : [currentUser.scope];
}
function scopedSurgeons(){ return isINI()? SURGEONS : surgeonsAt(currentUser.scope); }
function siteShort(site){ return (site||'').split(' — ')[0]; }
function paintWho(){
  const w=document.getElementById('whoBox'); if(!w) return;
  w.innerHTML='';
  if(typeof LIVE!=='undefined' && LIVE){
    const sw=document.getElementById('switchBtn'); if(sw) sw.textContent = liveSession? 'Sign out' : 'Sign in';
    if(!liveProfile || liveProfile.role==='pending'){
      w.append(el('b',{},'Not signed in'), document.createTextNode('Sign in to open the registry'));
      const ch=document.getElementById('scopeChip'); if(ch) ch.innerHTML='';
      return;
    }
  }
  w.append(el('b',{},currentUser.name), document.createTextNode(currentUser.role),
    el('div',{}, el('span',{class:'sc'+(isINI()?'':' site')}, isINI()? 'All sites' : siteShort(currentUser.scope))));
  const ch=document.getElementById('scopeChip');
  if(ch) ch.innerHTML = 'Viewing: <b>'+esc(isINI()? 'All '+ALL_SITES.length+' sites' : siteShort(currentUser.scope))+'</b>';
}
function signIn(acc){
  currentUser = acc; applyScope(); draft = null; openCaseId = null;
  if(typeof caseFilter!=='undefined') caseFilter.q='';
  paintWho(); toast('Signed in as '+acc.name); go(homeScreen());
}

