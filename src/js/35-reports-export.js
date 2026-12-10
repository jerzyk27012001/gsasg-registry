/* ======================= REPORTS & EXPORT =======================
   Publication-ready tables and a de-identified analysis dataset.
   Site accounts export their own site; INI accounts choose any site or all. */
const FAMILY_LABEL = {adr:'Disc replacement', hybrid:'Hybrid', facet:'Facet arthroplasty',
  multi_arthro:'Disc + facet replacement', dynamic:'Dynamic stabilization', fusion:'Fusion (comparator)', decomp:'Decompression'};
const EXPORT_LOG = [];
let rpt = {site:'all', region:'all', compare:'mp_fusion', minFu:'0'};

const sd = a => { if(a.length<2) return null; const m=mean(a); return Math.sqrt(a.reduce((s,x)=>s+(x-m)*(x-m),0)/(a.length-1)); };
const median = a => { if(!a.length) return null; const b=[...a].sort((x,y)=>x-y), h=Math.floor(b.length/2); return b.length%2? b[h] : (b[h-1]+b[h])/2; };
function smdCont(a,b){ const s1=sd(a), s2=sd(b); if(s1==null||s2==null) return null;
  const p=Math.sqrt((s1*s1+s2*s2)/2); return p? (mean(a)-mean(b))/p : 0; }
function smdBin(p1,p2){ const v=(p1*(1-p1)+p2*(1-p2))/2; return v? (p1-p2)/Math.sqrt(v) : 0; }

const isMotion = c => !['fusion','decomp'].includes(c.construct.family);
const currentCannabis = c => ['Occasional','Weekly','Daily'].includes(c.substances&&c.substances.cannabis&&c.substances.cannabis.status);
const glp1 = c => (c.meds||[]).some(m=>m.cls==='GLP-1 receptor agonist');
const deltaProm = c => { const l=latestProm(c); return c.proms.pre && l? c.proms.pre.primary - l.v.primary : null; };

function reportCohort(){
  const base = rpt.site==='all'? CASES : CASES.filter(c=>c.site===rpt.site);
  const reg = rpt.region==='all'? base : base.filter(c=>c.region===rpt.region);
  const fu = reg.filter(c=>c.daysSince >= +rpt.minFu);
  return {base, reg, fu};
}
function reportGroups(cs){
  if(rpt.compare==='none') return [{name:'Whole cohort', cases:cs}];
  if(rpt.compare==='mp_fusion') return [
    {name:'Motion preservation', cases:cs.filter(isMotion)},
    {name:'Fusion', cases:cs.filter(c=>c.construct.family==='fusion')}];
  const fams = [...new Set(cs.map(c=>c.construct.family))];
  const order = ['adr','hybrid','facet','multi_arthro','dynamic','fusion','decomp'];
  return fams.sort((a,b)=>order.indexOf(a)-order.indexOf(b)).map(f=>({name:FAMILY_LABEL[f]||f, cases:cs.filter(c=>c.construct.family===f)}));
}

const T1_ROWS = [
  {label:'Age, years', t:'c', f:c=>c.age},
  {label:'Female', t:'b', f:c=>c.sex==='F'},
  {label:'BMI, kg/m²', t:'c', f:c=>bmiFrom(c.heightCm,c.weightKg)},
  {label:'Cervical', t:'b', f:c=>c.region==='Cervical'},
  {label:'Index levels', t:'c', f:c=>c.construct.indexLevels.length},
  {label:'Current smoker', t:'b', f:c=>c.smoker || (c.substances&&c.substances.tobacco.status==='Current')},
  {label:'Current cannabis use', t:'b', f:currentCannabis},
  {label:'Diabetes', t:'b', f:c=>!!c.diabetes},
  {label:'GLP-1 receptor agonist', t:'b', f:glp1},
  {label:"Workers' compensation", t:'b', f:c=>!!c.workersComp},
  {label:'Opioid use at baseline', t:'b', f:c=>!!c.preopOpioid},
  {label:'Symptom duration, months', t:'c', f:c=>c.symptomMonths},
  {label:'Baseline NDI / ODI (0–100)', t:'c', f:c=>c.proms.pre? c.proms.pre.primary : null},
];
const T2_ROWS = [
  {label:'Follow-up, years (median)', t:'m', f:c=>c.daysSince/365},
  {label:'Change in NDI / ODI, points', t:'c', f:deltaProm},
  {label:'Reached MCID', t:'b', f:c=>{ const d=deltaProm(c); return d==null? null : d>=MCID(c); }},
  {label:'Reoperation', t:'b', f:c=>!!c.reop},
  {label:'Adjacent segment disease', t:'b', f:c=>!!c.asd},
  {label:'Heterotopic ossification grade III–IV', t:'b', f:c=>isMotion(c)&&c.region==='Cervical'? c.hoGrade>=3 : null},
  {label:'Still mobile at latest X-ray (≥3°)', t:'b', f:c=>{ if(!isMotion(c)) return null; const lr=latestRadio(c); const v=lr&&romAt(c,lr.k); return v==null? null : v>=MOBILE_THRESHOLD; }},
  {label:'Adverse event, any', t:'b', f:c=>(c.aes||[]).length>0},
];
/* one table: rows × groups, plus SMD when exactly two groups */
function buildTable(rows, groups){
  const two = groups.length===2;
  const head = ['Characteristic', ...groups.map(g=>`${g.name} (n=${g.cases.length})`), ...(two? ['SMD'] : [])];
  const body = rows.map(r=>{
    const cells=[r.label];
    const stats = groups.map(g=>{
      const vals = g.cases.map(r.f).filter(v=>v!=null && !(typeof v==='number' && isNaN(v)));
      if(r.t==='b'){ const n=vals.filter(Boolean).length; return {txt: vals.length? `${n} (${fmt(100*n/vals.length,1)}%)` : '—', p: vals.length? n/vals.length : null}; }
      if(r.t==='m'){ const m=median(vals); return {txt: m==null? '—' : fmt(m,1), vals}; }
      const m=mean(vals), s=sd(vals);
      return {txt: m==null? '—' : `${fmt(m,1)} (${s==null?'—':fmt(s,1)})`, vals};
    });
    cells.push(...stats.map(x=>x.txt));
    if(two){
      let d=null;
      if(r.t==='b' && stats[0].p!=null && stats[1].p!=null) d=smdBin(stats[0].p, stats[1].p);
      else if(r.t==='c' && stats[0].vals.length>1 && stats[1].vals.length>1) d=smdCont(stats[0].vals, stats[1].vals);
      cells.push(d==null? '—' : fmt(Math.abs(d),2));
    }
    return cells;
  });
  return {head, body};
}
const csvCell = v => { const s=String(v??''); return /[",\n]/.test(s)? '"'+s.replace(/"/g,'""')+'"' : s; };
const toCSV = (head, body) => [head, ...body].map(r=>r.map(csvCell).join(',')).join('\n');
const toTSV = (head, body) => [head, ...body].map(r=>r.join('\t')).join('\n');
function downloadText(name, text, mime='text/csv'){
  try{
    const blob=new Blob(['﻿'+text],{type:mime+';charset=utf-8'});
    const a=el('a',{href:URL.createObjectURL(blob),download:name});
    document.body.append(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},500);
    return true;
  }catch(e){ return false; }
}
async function copyText(text){
  try{ await navigator.clipboard.writeText(text); return true; }
  catch(e){
    const t=el('textarea',{style:'position:fixed;opacity:0'}); t.value=text; document.body.append(t); t.select();
    let ok=false; try{ ok=document.execCommand('copy'); }catch(_){} t.remove(); return ok;
  }
}
function logExport(what, n){
  const scope = rpt.site==='all'? 'All sites' : siteShort(rpt.site);
  EXPORT_LOG.unshift({when:new Date(), who:currentUser.name, scope, what, n});
  if(LIVE && liveSession) sb.from('export_log').insert({user_id:liveSession.user.id, user_email:currentUser.email, scope, what, patients:n||null})
    .then(({error})=>{ if(error) toast('Export not logged — '+error.message); });
}

/* de-identified analysis dataset: no names, birth dates, contact details,
   record numbers or calendar dates; sites carry codes; time is days from surgery */
const DICTIONARY = [
  ['row_id','Sequential row number for this export only','integer'],
  ['site_code','Site code (A, B, C…); the key is held by INI','text'],
  ['region','Cervical or Lumbar','text'],
  ['construct_family','adr, hybrid, facet, multi_arthro, dynamic, fusion','text'],
  ['construct_type','Derived construct description','text'],
  ['index_levels','Number of treated levels','integer'],
  ['hybrid','1 if motion preservation and fusion in one construct','0/1'],
  ['age_at_surgery','Age in years at surgery (90+ reported as 90)','integer'],
  ['sex','F or M','text'],
  ['bmi','Body mass index, kg/m²','number'],
  ['tobacco','Never / Former / Current','text'],
  ['cannabis','Never / Former / Occasional / Weekly / Daily','text'],
  ['diabetes','1 if diabetes','0/1'],
  ['glp1','1 if on a GLP-1 receptor agonist at baseline','0/1'],
  ['opioid_baseline','1 if using opioids at baseline','0/1'],
  ['workers_comp',"1 if workers' compensation claim",'0/1'],
  ['symptom_months','Symptom duration before surgery, months','number'],
  ['prom_baseline','NDI (cervical) or ODI (lumbar), 0–100','number'],
  ['prom_latest','Latest NDI or ODI, 0–100','number'],
  ['prom_latest_timepoint','Timepoint of the latest PROM','text'],
  ['prom_change','Baseline minus latest; positive = improvement','number'],
  ['mcid','1 if change reached the MCID (NDI 15, ODI 12.8)','0/1'],
  ['followup_days','Days from surgery to the latest data','integer'],
  ['reoperation','1 if any reoperation','0/1'],
  ['reoperation_timepoint','Timepoint of the reoperation','text'],
  ['asd','1 if adjacent segment disease','0/1'],
  ['ho_grade','McAfee heterotopic ossification grade, 0–4','integer'],
  ['ankylosed','1 if the index level fused spontaneously','0/1'],
  ['rom_latest','Mean index-level flexion-extension ROM at latest X-ray, degrees','number'],
  ['adverse_events','Number of adverse events','integer'],
  ['indication','on (within general label), expanded, or comparator','text'],
  ['indication_flags','Expanded-indication categories, separated by |','text'],
  ['payer','Payer type','text'],
  ['prior_auth','Approved / Denied / Not required / Pending','text'],
  ['access_outcome','What happened after the insurer decision','text'],
  ['setting','Ambulatory surgery center / Hospital outpatient / Inpatient','text'],
  ['discharge_hours','Hours from end of surgery to discharge','number'],
  ['readmit_90d','1 if readmitted within 90 days','0/1'],
  ['outside_care_reports','Number of patient reports of care elsewhere','integer'],
];
function datasetRows(cs){
  return cs.map((c,i)=>{
    const l=latestProm(c), lr=latestRadio(c), rv=lr? romAt(c,lr.k) : null, d=deltaProm(c);
    const bmi=bmiFrom(c.heightCm,c.weightKg);
    return [i+1, String.fromCharCode(65+ALL_SITES.indexOf(c.site)), c.region, c.construct.family, c.construct.type,
      c.construct.indexLevels.length, c.construct.hybrid?1:0, Math.min(90,c.age), c.sex, bmi??'',
      c.substances? c.substances.tobacco.status||'' : '', c.substances? c.substances.cannabis.status||'' : '',
      c.diabetes?1:0, glp1(c)?1:0, c.preopOpioid?1:0, c.workersComp?1:0, c.symptomMonths??'',
      c.proms.pre? c.proms.pre.primary : '', l? l.v.primary : '', l? TP[l.k].label : '',
      d==null? '' : fmt(d,1), d==null? '' : (d>=MCID(c)?1:0), c.daysSince,
      c.reop?1:0, c.reop? TP[c.reop.tp].label : '', c.asd?1:0, c.hoGrade??'', c.ankylosed?1:0,
      rv==null? '' : fmt(rv,1), (c.aes||[]).length,
      ...(()=>{ ensureExtras(c); const ind=indicationOf(c);
        return [ind.cat, ind.flags.join('|'), c.access.payer||'', c.access.priorAuth||'', c.access.outcome||'',
          c.periop.setting||'', c.periop.dischargeHours??'', c.periop.readmit90==null?'':(c.periop.readmit90?1:0), c.outsideCare.length]; })()];
  });
}

function renderReports(){
  if(!isINI()) rpt.site = currentUser.scope;
  else if(rpt.site!=='all' && !ALL_SITES.includes(rpt.site)) rpt.site='all';
  const out = el('div',{});
  const pickChips = (key, opts) => el('div',{class:'chips'}, opts.map(([v,l])=>
    el('button',{class:'chip',type:'button','aria-pressed':String(rpt[key]===v),
      onclick:()=>{ rpt[key]=v; go('reports'); }}, l)));

  const {base, reg, fu} = reportCohort();
  const withBase = fu.filter(c=>c.proms.pre);
  const withFU = withBase.filter(c=>latestProm(c));
  const groups = reportGroups(fu);
  const t1 = buildTable(T1_ROWS, groups);
  const t2 = buildTable(T2_ROWS, groups);
  const scopeName = rpt.site==='all'? `all ${ALL_SITES.length} participating sites` : siteShort(rpt.site);
  const dates = fu.map(c=>c.date.getTime());
  const yr = t => new Date(t).toLocaleDateString('en-US',{month:'long',year:'numeric'});
  const fuMed = median(fu.map(c=>c.daysSince/365));
  const nSites = new Set(fu.map(c=>c.site)).size;

  const tableNode = (t, caption) => el('div',{class:'tscroll'},
    el('table',{class:'tbl pubt'},
      el('thead',{}, el('tr',{}, t.head.map((h,i)=>el('th',{class:i?'num':''},h)))),
      el('tbody',{}, t.body.map(r=>el('tr',{}, r.map((v,i)=>el('td',{class:i?'num':''},v)))))),
    el('div',{class:'hint',style:'margin-top:8px'}, caption));

  const exportBtn = (label, fn) => el('button',{class:'btn sec sm',type:'button',onclick:fn}, label);
  const fileBase = `GSASG_${rpt.site==='all'?'all-sites':siteShort(rpt.site).replace(/\W+/g,'-')}_${new Date().toISOString().slice(0,10)}`;

  const methods = fu.length? `Data were drawn from the Global Spinal Arthroplasty Study Group (GSASG) registry, a prospective multicenter registry of motion-preserving spine surgery coordinated by the Institute of Neuro Innovation. `+
    `This analysis includes ${fu.length} patients treated between ${yr(Math.min(...dates))} and ${yr(Math.max(...dates))} at ${nSites===1? siteShort([...new Set(fu.map(c=>c.site))][0]) : nSites+' sites'}`+
    `${rpt.region==='all'?'':', limited to '+rpt.region.toLowerCase()+' procedures'}${+rpt.minFu? ', with at least '+Math.round(+rpt.minFu/365)+' year'+(+rpt.minFu>=730?'s':'')+' of follow-up':''}. `+
    `Median follow-up was ${fmt(fuMed,1)} years. Patient-reported outcomes were collected with the Neck Disability Index (cervical) or Oswestry Disability Index (lumbar), scored 0–100; `+
    `a minimal clinically important difference was defined as an improvement of 15 points on the NDI and 12.8 points on the ODI. `+
    `Segmental range of motion was measured on flexion-extension radiographs, and heterotopic ossification was graded with the McAfee classification. `+
    `${groups.length===2? 'Baseline characteristics of the '+groups.map(g=>g.name.toLowerCase()).join(' and ')+' groups were compared with standardized mean differences, with values above 0.1 taken to indicate meaningful imbalance. ' : ''}`+
    `Of the patients included, ${withBase.length} (${fmt(100*withBase.length/fu.length,1)}%) had a baseline questionnaire and ${withFU.length} (${fmt(100*withFU.length/fu.length,1)}%) had at least one follow-up questionnaire.` : '';

  out.append(
    el('div',{class:'banner'},
      el('span',{html:ICON.info}),
      el('div',{}, isINI()
        ? el('span',{}, el('b',{},'INI access: '), 'you can report on all sites together or on any single site.')
        : el('span',{}, el('b',{},'Site access: '), `reports and exports include only ${siteShort(currentUser.scope)}. Registry-wide analyses are run by INI.`))),

    card('Cohort','Choose who goes into the tables. Every table, the methods text and every export below follow these choices.',
      el('div',{class:'grid',style:'gap:12px'},
        isINI()? el('div',{}, el('div',{class:'hint',style:'margin:0 0 6px'},'Sites'),
          pickChips('site', [['all','All sites'], ...ALL_SITES.map(s=>[s, siteShort(s)])])) : null,
        el('div',{class:'row',style:'gap:22px;flex-wrap:wrap;align-items:flex-start'},
          el('div',{}, el('div',{class:'hint',style:'margin:0 0 6px'},'Region'),
            pickChips('region', [['all','Both'],['Cervical','Cervical'],['Lumbar','Lumbar']])),
          el('div',{}, el('div',{class:'hint',style:'margin:0 0 6px'},'Compare'),
            pickChips('compare', [['mp_fusion','Motion preservation vs fusion'],['family','By construct type'],['none','Whole cohort']])),
          el('div',{}, el('div',{class:'hint',style:'margin:0 0 6px'},'Minimum follow-up'),
            pickChips('minFu', [['0','Any'],['365','1 year'],['730','2 years'],['1825','5 years']]))))),

    el('div',{class:'grid g4 mt'},
      tile('In scope', String(base.length), rpt.site==='all'? 'All sites' : siteShort(rpt.site)),
      tile('Meeting the filters', String(fu.length), `${reg.length-fu.length} excluded for follow-up`),
      tile('With baseline PROMs', String(withBase.length), fu.length? fmt(100*withBase.length/fu.length,0)+'% of the cohort' : ''),
      tile('With follow-up PROMs', String(withFU.length), fu.length? fmt(100*withFU.length/fu.length,0)+'% of the cohort' : '')),

    fu.length? el('div',{},
      el('div',{class:'mt'}, card('Table 1. Baseline characteristics','',
        tableNode(t1, 'Values are n (%) or mean (SD). SMD = standardized mean difference; values above 0.1 suggest imbalance between groups.'),
        el('div',{class:'row',style:'margin-top:12px;gap:8px'},
          exportBtn('Copy for Word / Excel', async()=>{ const ok=await copyText(toTSV(t1.head,t1.body)); logExport('Table 1 (copied)', fu.length); toast(ok?'Table 1 copied — paste into Word or Excel':'Copy blocked by the browser; use Download CSV'); }),
          exportBtn('Download CSV', ()=>{ downloadText(fileBase+'_table1.csv', toCSV(t1.head,t1.body)); logExport('Table 1 (CSV)', fu.length); toast('Table 1 downloaded'); go('reports'); })))),

      el('div',{class:'mt'}, card('Table 2. Outcomes','',
        tableNode(t2, 'Values are n (%), mean (SD) or median. Percentages use patients with data for that outcome; radiographic outcomes apply to motion-preserving constructs only.'),
        el('div',{class:'row',style:'margin-top:12px;gap:8px'},
          exportBtn('Copy for Word / Excel', async()=>{ const ok=await copyText(toTSV(t2.head,t2.body)); logExport('Table 2 (copied)', fu.length); toast(ok?'Table 2 copied — paste into Word or Excel':'Copy blocked by the browser; use Download CSV'); }),
          exportBtn('Download CSV', ()=>{ downloadText(fileBase+'_table2.csv', toCSV(t2.head,t2.body)); logExport('Table 2 (CSV)', fu.length); toast('Table 2 downloaded'); go('reports'); })))),

      el('div',{class:'grid g2 mt'},
        card('Draft methods paragraph','Generated from the cohort above. Edit it into your manuscript; check every number against the final dataset.',
          el('div',{class:'methods'}, methods),
          el('div',{class:'row',style:'margin-top:12px'},
            exportBtn('Copy text', async()=>{ const ok=await copyText(methods); toast(ok?'Methods paragraph copied':'Copy blocked by the browser'); }))),
        card('Analysis dataset','One row per patient, ready for R, SPSS, Stata or Excel.',
          el('div',{class:'dlist',style:'font-size:13px'},
            el('div',{}, el('span',{style:'color:var(--s1)'},'✓ '), 'Names, birth dates, contact details and record numbers removed'),
            el('div',{}, el('span',{style:'color:var(--s1)'},'✓ '), 'Calendar dates replaced by days from surgery'),
            el('div',{}, el('span',{style:'color:var(--s1)'},'✓ '), 'Sites replaced by letter codes'),
            el('div',{}, el('span',{style:'color:var(--s1)'},'✓ '), `${DICTIONARY.length} variables, each defined in the data dictionary`)),
          el('div',{class:'row',style:'margin-top:14px;gap:8px'},
            el('button',{class:'btn sm',type:'button',onclick:()=>{
              downloadText(fileBase+'_dataset.csv', toCSV(DICTIONARY.map(d=>d[0]), datasetRows(fu)));
              logExport('Analysis dataset (CSV)', fu.length); toast(`Dataset downloaded — ${fu.length} patients`); go('reports'); }},
              `Download dataset (${fu.length} patients)`),
            exportBtn('Data dictionary', ()=>{ downloadText(fileBase+'_dictionary.csv', toCSV(['variable','definition','type'], DICTIONARY));
              logExport('Data dictionary', 0); toast('Data dictionary downloaded'); go('reports'); })))),
    ) : el('div',{class:'banner warn mt'}, el('span',{html:ICON.alert}), el('div',{},'No patients meet these filters.')),

    el('div',{class:'mt'}, card('Export log','Every export is recorded with who ran it and what it covered.',
      EXPORT_LOG.length
        ? tableEl([{label:'When',key:'w',mono:true},{label:'By',key:'b'},{label:'Scope',key:'s'},{label:'Export',key:'x'},{label:'Patients',key:'n',num:true}],
            EXPORT_LOG.slice(0,10).map(e=>({w:e.when.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),
              b:e.who, s:e.scope, x:e.what, n:e.n||'—'})))
        : el('div',{class:'hint',style:'margin:0'},'No exports yet in this session.'))),
  );
  return out;
}

