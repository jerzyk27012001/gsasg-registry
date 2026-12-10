/* ============================ MY OUTCOMES ============================
   Each surgeon's own results beside the registry. Comparisons are adjusted
   for case mix by indirect standardization: every one of the surgeon's
   patients is given the rate seen in similar patients (same region, same
   kind of construct, same age band) treated by the other surgeons, and the
   average of those rates is what the surgeon would be expected to achieve.
   Anything resting on fewer than OUT_MIN patients is shown without comparison. */
const OUT_MIN = 10;
let outWho = null;
const OUT_HORIZON = 730;
function outFam(c){ const f=c.construct.family; return f==='multi_arthro'? 'facet' : ['adr','hybrid','facet','fusion'].includes(f)? f : 'other'; }
function outAgeBand(c){ return c.age<50? '<50' : c.age<65? '50-64' : '65+'; }
function outReopDay(c){ return c.reop? (TP[c.reop.tp]? TP[c.reop.tp].days : c.daysSince) : null; }
/* each measure: who is eligible, and the value for one patient */
const OUT_MEASURES = [
  {k:'fu1y',  label:'Questionnaire returned at 1 year', short:'1-yr follow-up', pct:true, better:'high',
   elig:c=>c.daysSince>=TP['1y'].days, val:c=>c.proms['1y']? 1:0},
  {k:'mcid1y',label:'Reached a meaningful improvement (MCID) at 1 year', short:'MCID 1 yr', pct:true, better:'high',
   elig:c=>!!(c.proms.pre && c.proms['1y']), val:c=>(c.proms.pre.primary-c.proms['1y'].primary)>=(c.region==='Lumbar'?12.8:15)? 1:0},
  {k:'mcid2y',label:'Reached a meaningful improvement (MCID) at 2 years', short:'MCID 2 yr', pct:true, better:'high',
   elig:c=>!!(c.proms.pre && c.proms['2y']), val:c=>(c.proms.pre.primary-c.proms['2y'].primary)>=(c.region==='Lumbar'?12.8:15)? 1:0},
  {k:'imp1y', label:'Disability improvement at 1 year (ODI/NDI points)', short:'Improvement 1 yr', pct:false, better:'high',
   elig:c=>!!(c.proms.pre && c.proms['1y']), val:c=>c.proms.pre.primary-c.proms['1y'].primary},
  {k:'comp90',label:'Free of complications in the first 90 days', short:'No complication', pct:true, better:'high',
   elig:c=>c.daysSince>=90, val:c=>(c.aes||[]).some(a=>a.onset && (new Date(a.onset)-c.date)/864e5<=90)? 0:1},
];
function outStrata(c){ return [c.region+'|'+outFam(c)+'|'+outAgeBand(c), c.region+'|'+outFam(c), c.region]; }
/* observed, expected and registry value for one measure */
function outMeasure(m, mine, others, all){
  const el_ = mine.filter(m.elig), oth = others.filter(m.elig), alle = all.filter(m.elig);
  const avg = a => a.length? mean(a.map(m.val)) : null;
  const pools = {};
  oth.forEach(c=>outStrata(c).forEach(k=>{ (pools[k]=pools[k]||[]).push(m.val(c)); }));
  const exp = el_.map(c=>{ const k=outStrata(c).find(k=>pools[k] && pools[k].length>=5); return k? mean(pools[k]) : null; }).filter(x=>x!=null);
  const s = m.pct? 100 : 1;
  /* how far chance alone could move this surgeon's figure, used to decide
     whether a difference from expected is worth flagging */
  let se = null;
  if(el_.length && exp.length){
    const v = el_.map(m.val), pe = mean(exp);
    se = m.pct? s*Math.sqrt(pe*(1-pe)/el_.length) : Math.sqrt(mean(v.map(x=>(x-mean(v))**2))/el_.length);
  }
  return {k:m.k, n:el_.length, se, obs: el_.length? s*avg(el_) : null, exp: exp.length===el_.length && exp.length? s*mean(exp) : null,
    reg: alle.length? s*avg(alle) : null, regN: alle.length};
}
/* Kaplan-Meier reoperation-free survival at two years */
function outReopFree(cs){
  if(!cs.length) return null;
  const pts = km(cs.map(c=>({eventDay:outReopDay(c), followDay:c.daysSince})), OUT_HORIZON);
  return 100*pts[pts.length-1].s;
}
function outDevices(mine, all){
  const devs = {};
  mine.forEach(c=>Object.values(c.levels).forEach(L=>{ if(L.device && L.tx!=='none' && L.tx!=='fusion'){ (devs[L.device]=devs[L.device]||new Set()).add(c); } }));
  const motion = mine.filter(isMotionCase), regMotion = all.filter(isMotionCase);
  const allRow = {device:'All your motion-preserving devices', n:motion.length, rf: motion.length>=OUT_MIN? outReopFree(motion) : null, reg: outReopFree(regMotion), regN: regMotion.length, total:true};
  return [allRow, ...Object.entries(devs).map(([d,set])=>{ const cs=[...set];
    const reg = all.filter(c=>Object.values(c.levels).some(L=>L.device===d));
    return {device:d, n:cs.length, rf: cs.length>=OUT_MIN? outReopFree(cs) : null, reg: outReopFree(reg), regN: reg.length}; })
    .sort((a,b)=>b.n-a.n)];
}
function surgeonOutcomes(who){
  const all = (ALL_CASES.length? ALL_CASES : CASES);
  const mine = all.filter(c=>c.surgeon===who), others = all.filter(c=>c.surgeon!==who);
  const fams = {};
  mine.forEach(c=>{ const f=c.construct.family, r=c.region; fams[f]=fams[f]||{Cervical:0,Lumbar:0}; if(r in fams[f]) fams[f][r]++; });
  return {who, n:mine.length, registryN:all.length,
    fu: mine.length? median(mine.map(c=>c.daysSince/365.25)) : null,
    families: Object.entries(fams).map(([f,v])=>({family:f, label:FAMILY_LABEL[f]||f, cervical:v.Cervical, lumbar:v.Lumbar, total:v.Cervical+v.Lumbar})).sort((a,b)=>b.total-a.total),
    measures: OUT_MEASURES.map(m=>({...m, ...outMeasure(m, mine, others, all)})),
    reopFree: {n:mine.length, obs: mine.length>=OUT_MIN? outReopFree(mine) : null, reg: outReopFree(all)},
    devices: outDevices(mine, all)};
}
function ownSurgeon(){
  const nm=(currentUser.name||'').replace(/^Dr\.?\s*/,'');
  return SURGEONS.find(s=>nm.endsWith(s.split(' ').pop())) || null;
}
function renderOutcomes(){
  const all = ALL_CASES.length? ALL_CASES : CASES;
  const mine0 = ownSurgeon();
  /* a surgeon sees only their own page; coordinators and INI choose a surgeon */
  const list = (mine0 && !isINI())? [mine0] : scopedSurgeons().filter(s=>all.some(c=>c.surgeon===s));
  if(!list.includes(outWho)) outWho = list.includes(mine0)? mine0 : list[0];
  if(!outWho) return el('div',{class:'empty'},'No operations recorded yet.');
  const R = surgeonOutcomes(outWho);
  const fm = (m,v) => v==null? '—' : m.pct? fmt(v,0)+'%' : fmt(v,1);
  const thin = m => m.n<OUT_MIN;
  const rows = R.measures.map(m=>({
    m: el('span',{}, m.label),
    you: el('span',{}, el('b',{}, fm(m,m.obs)), el('span',{class:'hint',style:'margin:0 0 0 6px;display:inline'},'n='+m.n)),
    exp: thin(m)? el('span',{class:'hint',style:'margin:0'},'fewer than '+OUT_MIN) : fm(m,m.exp),
    reg: fm(m,m.reg),
    note: thin(m) || m.obs==null || m.exp==null? '' : Math.abs(m.obs-m.exp) <= 1.96*m.se? el('span',{class:'hint',style:'margin:0'},'Within the expected range')
      : ((m.obs>m.exp)===(m.better==='high'))? el('b',{},'Better than expected') : el('b',{},'Below expected')}));
  rows.push({m:el('span',{},'Free of reoperation at 2 years (Kaplan–Meier)'),
    you: el('span',{}, el('b',{}, R.reopFree.obs==null? '—' : fmt(R.reopFree.obs,0)+'%'), el('span',{class:'hint',style:'margin:0 0 0 6px;display:inline'},'n='+R.reopFree.n)),
    exp: R.reopFree.n<OUT_MIN? el('span',{class:'hint',style:'margin:0'},'fewer than '+OUT_MIN) : el('span',{class:'hint',style:'margin:0'},'not adjusted'),
    reg: R.reopFree.reg==null? '—' : fmt(R.reopFree.reg,0)+'%', note:''});
  const chartM = R.measures.filter(m=>m.pct && !thin(m) && m.obs!=null);
  const COL = {you:CSS('--s1'), exp:CSS('--s3'), reg:CSS('--s2')};
  const series = [{name:'You', color:COL.you, values:chartM.map(m=>m.obs)},
    {name:'Expected for your case mix', color:COL.exp, values:chartM.map(m=>m.exp)},
    {name:'Registry average', color:COL.reg, values:chartM.map(m=>m.reg)}];
  const today = new Date().toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});
  return el('div',{class:'outpage'},
    el('div',{class:'row noprint',style:'margin-bottom:14px;align-items:center;gap:12px;flex-wrap:wrap'},
      list.length>1? el('select',{class:'inp',style:'max-width:260px','aria-label':'Surgeon',onchange:e=>{ outWho=e.target.value; go('outcomes'); }},
        list.map(s=>el('option',{value:s,selected:s===outWho?'selected':null}, s===mine0? s+' (you)' : s))) : el('b',{},outWho),
      el('span',{class:'spacer'}),
      el('button',{class:'btn sm',type:'button',onclick:()=>{ try{ window.print(); }catch(e){ toast('Printing is blocked here'); } }},'Download PDF')),
    el('div',{class:'printonly'}, el('h2',{},'GSASG registry — surgeon outcome report'), el('p',{}, `${outWho} · ${today} · synthetic demo data`)),
    card(`${outWho}: ${R.n} patients`, `Median follow-up ${fmt(R.fu,1)} years · compared with ${R.registryN} registry patients`,
      tableEl([{label:'Procedure',key:'label'},{label:'Cervical',key:'cervical',num:true},{label:'Lumbar',key:'lumbar',num:true},{label:'Total',key:'total',num:true}],
        R.families.map(f=>({...f, cervical:String(f.cervical), lumbar:String(f.lumbar), total:String(f.total)})))),
    el('div',{class:'mt'}, card('Results against the registry','Expected is what surgeons in the registry achieve with patients like yours (same region, construct and age band).',
      tableEl([{label:'Measure',key:'m'},{label:'You',key:'you',num:true},{label:'Expected',key:'exp',num:true},{label:'Registry average',key:'reg',num:true},{label:'',key:'note'}], rows),
      chartM.length? el('div',{style:'margin-top:16px'}, legendNode(series), barsV({groups:chartM.map(m=>({label:m.short})), series, yLabel:'Your results against expected and registry', width:720, height:220})) : null)),
    el('div',{class:'mt'}, card('Reoperation-free at 2 years, by device', `Your patients with each motion-preserving device beside every registry patient with the same device. Devices with fewer than ${OUT_MIN} of your patients are listed without a rate.`,
      R.devices.length>1? el('div',{class:'printonly'},
        tableEl([{label:'Device',key:'device'},{label:'Your patients',key:'n',num:true},{label:'You',key:'rf',num:true},{label:'Registry, same device',key:'reg',num:true}],
          R.devices.filter(d=>d.rf!=null).map(d=>({device:d.device, n:String(d.n), rf:fmt(d.rf,0)+'%', reg: d.reg==null? '—' : fmt(d.reg,0)+'% (n='+d.regN+')'}))),
        R.devices.some(d=>d.rf==null)? el('p',{class:'hint'}, `Also used, with fewer than ${OUT_MIN} of your patients each: `+R.devices.filter(d=>d.rf==null).map(d=>d.device+' ('+d.n+')').join(', ')+'.') : null) : null,
      R.devices.length>1? el('div',{class:'noprint'}, tableEl([{label:'Device',key:'device'},{label:'Your patients',key:'n',num:true},{label:'You',key:'rf',num:true},{label:'Registry, same device',key:'reg',num:true}],
        R.devices.map(d=>({device: d.total? el('b',{},d.device) : d.device, n:String(d.n), rf: d.rf==null? el('span',{class:'hint',style:'margin:0'},'fewer than '+OUT_MIN) : fmt(d.rf,0)+'%',
          reg: d.reg==null? '—' : fmt(d.reg,0)+'% (n='+d.regN+')'})))) : el('div',{class:'hint'},'No motion-preserving devices recorded yet.'))),
    el('div',{class:'hint',style:'margin-top:12px'},
      `Disability is ODI (lumbar) or NDI (cervical), 0–100; MCID 12.8 points (ODI) or 15 (NDI). Expected values use indirect standardization against the other surgeons’ patients in the same region, construct and age band (widened to region and construct, then region, when fewer than 5 patients match). Reoperation-free survival is not yet adjusted. Results resting on fewer than ${OUT_MIN} patients are shown without comparison, because a single patient moves them too far. No other surgeon is named.`));
}

