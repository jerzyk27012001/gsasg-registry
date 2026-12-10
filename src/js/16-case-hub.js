/* ============================ CASE HUB ============================
   One patient at a time: picker and summary on the left, five section
   tiles, a sub-section list on the right, and one sub-section below.
   The full record (renderCaseFull) still builds every section; the hub
   shows the one you pick. Section ids match the full record's anchors.
   ================================================================== */
/* Sub-sections follow the core dataset; optional data (coverage, setting, tests,
   derived analyses) stays in the record but is not shown here. */
const CASE_HUB = [
  {k:'profile', t:'Patient', subs:[['id','Demographics & risk factors'],['history','Medical history'],['surg','Prior spine surgery'],['contact','Contact & care team'],['consent','Consent']]},
  {k:'surgery', t:'Operation', subs:[['construct','Levels, procedure & implants']]},
  {k:'visits',  t:'Outcomes', subs:[['prom','Questionnaires'],['timeline','Follow-up timeline']]},
  {k:'imaging', t:'Imaging', subs:[['films','Films'],['align','Motion & alignment'],['imaging','Ossification & adjacent levels']]},
  {k:'events',  t:'Events', subs:[['ae','Adverse events'],['external','Reoperations & outside records'],['audit','Audit trail',true]]},
];
const CASE_HUB_IDS = {contact:'s_contact', history:'s_history', surg:'s_surg', construct:'s_construct', implants:'s_implants',
  access:'s_access', timeline:'s_timeline', prom:'s_prom', derived:'s_derived', align:'s_align', imaging:'s_imaging',
  tests:'s_tests', ae:'s_ae', external:'s_external', audit:'s_audit'};
let caseHub = {tile:'profile', sub:'id'};
let caseHubJump = null;   /* set while the hub is on screen; the full record's jump links use it */

function renderCase(){
  const c = CASES.find(x=>x.id===openCaseId);
  if(!c) return el('div',{class:'empty'},'Select a case');
  const full = renderCaseFull();
  /* each section node is built once; keep hold of it so it can be shown again after switching away */
  const partCache = {};
  const part = id => partCache[id] || (partCache[id] = full.querySelector('#'+id));
  const topCards = [...(part('s_top')||el('div')).children];
  const bmi = bmiFrom(c.heightCm, c.weightKg), band = bmiBand(bmi);
  const lp = latestProm(c), lr = latestRadio(c);
  const romNow = lr? romAt(c,lr.k) : null, romPre = romAt(c,'pre');
  const romKept = (romNow!=null && romPre) ? Math.round(100*romNow/romPre) : null;
  const dPrim = (c.proms.pre && lp) ? c.proms.pre.primary - lp.v.primary : null;
  const comp = completeness(c);
  const openQ = (c.queries||[]).filter(q=>q.status==='Open').length;
  const nr = 'Not yet recorded';

  const wrap = el('div',{class:'hub'});
  const content = el('div',{class:'hubbody'});

  /* ---- left: patient picker and summary ---- */
  const pick = el('select',{class:'hubpick','aria-label':'Choose patient', onchange:e=>{ openCaseId=e.target.value; go('case'); }},
    CASES.slice().sort((a,b)=>lastFirst(a.name).localeCompare(lastFirst(b.name))).map(x=>
      el('option',{value:x.id, selected:x.id===c.id?'selected':null}, `${lastFirst(x.name)} (${dateStr(x.dob)})`)));
  const sumRow = (k,v) => [el('dt',{},k), el('dd',{}, v==null||v===''? el('span',{class:'unrec'},nr) : v)];
  const summary = el('div',{class:'hubcard hubsum'},
    el('dl',{},
      sumRow('Registry ID', c.id),
      sumRow('Registry consent', el('span',{class:'consent'}, c.consent && c.consent.given? 'YES':'NO')),
      sumRow('Age', c.age!=null? c.age+' years' : null),
      sumRow('Sex', c.sex==='F'?'Female':c.sex==='M'?'Male':null),
      sumRow('Region', c.region),
      sumRow('Surgeon', c.surgeon),
      sumRow('Surgery', dateStr(c.date)),
      sumRow('Construct', c.construct && c.construct.type),
      sumRow('Record', el('span',{}, comp.pct+'% complete')),
    ),
    el('div',{class:'hubbar'}, el('i',{style:`width:${comp.pct}%;background:${comp.pct>=90?'var(--good)':comp.pct>=70?'var(--warn)':'var(--crit)'}`})));

  /* ---- centre: tiles with a short summary each ---- */
  const line = (k,v) => el('div',{}, el('b',{},k+': '), v==null||v===''? nr : v);
  const tileBody = {
    profile: ()=>[line('Height', c.heightCm? c.heightCm+' cm' : null),
                  line('Weight/BMI', c.weightKg? `${c.weightKg} kg · BMI ${bmi??'—'}${band?' ('+band[0].toLowerCase()+')':''}` : null),
                  line('Smoking', smokeLabel(c))],
    surgery: ()=>[line('Date', dateStr(c.date)), line('Levels', (c.construct.indexLevels||[]).join(', ')), line('Construct', c.construct.type)],
    visits:  ()=>[line('Last PROM', lp? TP[lp.k].label : null),
                  line('Change', dPrim!=null? (Math.round(dPrim)===0? 'No change from baseline' : `${Math.abs(Math.round(dPrim))}-point ${dPrim>0?'improvement':'worsening'}`) : null),
                  line('Due now', String(dueNow().filter(d=>d.c===c).length))],
    imaging: ()=>[line('Last imaging', lr? TP[lr.k].label : null), line('Motion kept', romKept!=null? romKept+'% of baseline' : null),
                  line('Ossification', c.hoGrade? 'Grade '+['0','I','II','III','IV'][c.hoGrade] : null)],
    events:  ()=>[line('Adverse events', String((c.aes||[]).length)), line('Reoperation', c.reop? 'Yes' : 'None'),
                  isINI()? line('Open queries', String(openQ)) : null],
  };
  const tiles = el('div',{class:'hubtiles'}, CASE_HUB.map(h=>el('button',{type:'button',class:'hubcard hubtile',
      'aria-pressed':String(caseHub.tile===h.k), onclick:()=>{ caseHub={tile:h.k, sub:h.subs[0][0]}; draw(); }},
    el('h4',{}, h.t), el('div',{class:'hubmeta'}, tileBody[h.k]()))));

  /* ---- right: sub-sections of the chosen tile ---- */
  const side = el('div',{});
  const subsOf = h => h.subs.filter(sb=>!sb[2] || isINI());

  function subNode(sub){
    if(sub==='id') return el('div',{class:'pgrid',style:'grid-template-columns:1fr 1fr'}, topCards[0]||'', topCards[1]||'');
    if(sub==='consent') return el('div',{class:'pgrid',style:'grid-template-columns:1fr 1fr'}, topCards[2]||'',
      (()=>{ const n=part('s_contact'); const enr = n && n.children[2]; return enr || el('div'); })());
    if(sub==='contact'){ const n=part('s_contact'); if(n){ const kids=[...n.children].slice(0,2); return el('div',{class:'pgrid',style:'grid-template-columns:1fr 1fr'}, kids); } }
    if(sub==='construct') return el('div',{}, part('s_construct')||'', part('s_implants')? el('div',{class:'mt'}, part('s_implants')) : '');
    if(sub==='films') return renderFilmViewer(c);
    const n = part(CASE_HUB_IDS[sub]);
    return n || el('div',{class:'empty'},'Nothing recorded yet');
  }
  function draw(){
    const h = CASE_HUB.find(x=>x.k===caseHub.tile) || CASE_HUB[0];
    if(!subsOf(h).some(s=>s[0]===caseHub.sub)) caseHub.sub = subsOf(h)[0][0];
    tiles.querySelectorAll('.hubtile').forEach((b,i)=>b.setAttribute('aria-pressed', String(CASE_HUB[i].k===h.k)));
    side.innerHTML='';
    side.append(el('div',{class:'hubhead'}, h.t),
      el('div',{class:'hubcard hubnav'}, subsOf(h).map(([k,t])=>el('button',{type:'button','aria-current':String(k===caseHub.sub),
        onclick:()=>{ caseHub.sub=k; draw(); }}, t))));
    content.innerHTML='';
    const subT = h.subs.find(s=>s[0]===caseHub.sub)[1];
    const node = subNode(caseHub.sub);
    node.classList && node.classList.remove('mt');
    content.append(el('h2',{class:'hubtitle'}, subT), node);
  }
  caseHubJump = id => {
    let sub = Object.keys(CASE_HUB_IDS).find(k=>CASE_HUB_IDS[k]===id);
    if(sub==='implants') sub='construct';
    const h = sub && CASE_HUB.find(x=>subsOf(x).some(s=>s[0]===sub));
    if(!h) return false;
    caseHub = {tile:h.k, sub}; draw();
    content.scrollIntoView({behavior:'smooth', block:'start'});
    return true;
  };

  const toolbar = full.firstElementChild;   /* ← All cases + add buttons */
  wrap.append(
    toolbar,
    el('div',{class:'hubtop'},
      el('div',{}, el('div',{class:'hubpickwrap'}, pick), summary),
      el('div',{}, el('div',{class:'hubhead'},'Patient data'), tiles),
      side),
    content);
  draw();
  return wrap;
}

function renderCaseFull(){
  const c = CASES.find(x=>x.id===openCaseId);
  if(!c) return el('div',{class:'empty'},'Select a case');
  ensureExtras(c);
  const bmi = bmiFrom(c.heightCm, c.weightKg);
  const band = bmiBand(bmi);
  const lp = latestProm(c), lr = latestRadio(c);
  const dPrim = (c.proms.pre && lp) ? c.proms.pre.primary - lp.v.primary : null;
  const mcid = MCID(c);
  const romNow = lr? romAt(c,lr.k) : null;
  const romPre = romAt(c,'pre');
  const romKept = (romNow!=null && romPre) ? Math.round(100*romNow/romPre) : null;

  const sec = (id,node)=>el('div',{id},node);
  const jump = id=>{ if(caseHubJump && caseHubJump(id)) return; const n=document.getElementById(id); if(n) n.scrollIntoView({behavior:'smooth',block:'start'}); };

  return el('div',{},
    el('div',{class:'row',style:'margin-bottom:14px'},
      el('button',{class:'btn sec sm',type:'button',onclick:()=>go('cases')},'← All patients'),
      el('div',{class:'spacer'}),
      el('div',{class:'addbar'},
        el('button',{class:'addbtn',type:'button',onclick:()=>addVisit(c),html:ICON.plus+'<span>Add visit</span>'}),
        el('button',{class:'addbtn',type:'button',onclick:()=>addSurgery(c),html:ICON.plus+'<span>Add surgery</span>'}),
        isINI()? el('button',{class:'addbtn',type:'button',onclick:()=>addTest(c),html:ICON.plus+'<span>Add test</span>'}) : null,
        el('button',{class:'addbtn',type:'button',onclick:()=>addAE(c),html:ICON.alert+'<span>Report AE</span>'}))),

    /* ---------- row 1: identity, anthropometrics, visits, section nav ---------- */
    el('div',{class:'pgrid',id:'s_top',style:'grid-template-columns:1.05fr 1fr 1fr 0.85fr'},
      el('div',{class:'pcard'},
        el('dl',{class:'frow'},
          el('dt',{},'Registry ID'), el('dd',{}, c.id),
          el('dt',{},'Name'), el('dd',{},
            el('span',{class:'masked',id:'nm_'+c.id}, maskName(c.name)),
            el('button',{class:'revealbtn',type:'button',onclick:e=>{
              const t=document.getElementById('nm_'+c.id);
              const hidden = t.textContent===maskName(c.name);
              t.textContent = hidden? c.name : maskName(c.name);
              e.target.textContent = hidden? 'hide':'reveal';
            }},'reveal')),
          el('dt',{},'Consent'), el('dd',{}, c.consent.given
            ? el('span',{class:'consent'},'YES') : fval(null)),
          el('dt',{},'Date of birth'), el('dd',{}, fval(dateStr(c.dob))),
          el('dt',{},'Age at surgery'), el('dd',{}, fval(c.age,'years')),
          el('dt',{},'Sex'), el('dd',{}, fval(c.sex==='F'?'Female':'Male')),
          el('dt',{},'Ethnicity'), el('dd',{}, fval(c.ethnicity)),
          el('dt',{},'Race'), el('dd',{}, fval(c.race)),
          el('dt',{},'Education'), el('dd',{}, fval(c.education)),
          el('dt',{},'Work type'), el('dd',{}, fval(c.workType)))),

      el('div',{class:'pcard accent'},
        el('h4',{},'Patient profile'),
        el('dl',{class:'frow'},
          el('dt',{},'Height'), el('dd',{}, fval(c.heightCm,'cm')),
          el('dt',{},'Weight'), el('dd',{}, fval(c.weightKg,'kg')),
          el('dt',{},'BMI'), el('dd',{}, bmi==null? fval(null)
            : el('span',{}, String(bmi), el('span',{class:'calc'},'calc'))),
          el('dt',{},'BMI category'), el('dd',{}, band
            ? el('span',{class:'st '+band[1]}, band[0]) : fval(null)),
          el('dt',{},'Smoking'), el('dd',{}, fval(smokeLabel(c))),
          el('dt',{},'Diabetes'), el('dd',{}, fval(c.diabetes?'Yes':'No')),
          el('dt',{},'Osteoporosis'), el('dd',{}, fval(c.osteoporosis?'Yes':'No')),
          el('dt',{},'DEXA T-score'), el('dd',{}, fval(c.tScore)),
          el('dt',{},'Workers’ comp'), el('dd',{}, fval(c.workersComp?'Yes':'No')),
          el('dt',{},'Pre-op opioids'), el('dd',{}, fval(c.preopOpioid?'Yes':'No')))),

      el('div',{class:'pcard'},
        el('h4',{},'Visits'),
        el('dl',{class:'frow'},
          el('dt',{},'Surgery'), el('dd',{}, dateStr(c.date)),
          el('dt',{},'Time since'), el('dd',{}, (c.daysSince/365).toFixed(1)+' yrs'),
          el('dt',{},'Last PROM'), el('dd',{}, lp? TP[lp.k].label : fval(null)),
          el('dt',{},'Last imaging'), el('dd',{}, lr? TP[lr.k].label : fval(null)),
          el('dt',{},'Site'), el('dd',{class:'l'}, c.site),
          el('dt',{},'Surgeon'), el('dd',{}, c.surgeon)),
        el('h4',{class:'sm',style:'margin-top:16px'},'Consent detail'),
        el('dl',{class:'frow'},
          el('dt',{},'Form'), el('dd',{}, c.consent.version),
          el('dt',{},'Signed'), el('dd',{}, dateStr(c.consent.date)),
          el('dt',{},'Imaging'), el('dd',{}, c.consent.imaging?'Granted':'Declined'),
          el('dt',{},'Industry sharing'), el('dd',{}, c.consent.industryShare?'Granted':'Declined'),
          el('dt',{},'Re-contact'), el('dd',{}, c.consent.recontactYears+' yrs'))),

      el('div',{class:'pcard'},
        (()=>{ const k=completeness(c); const miss=k.checks.filter(x=>!x[1]);
          return el('div',{style:'margin-bottom:14px'},
            el('h4',{style:'margin-bottom:8px'},'Record completeness'),
            el('div',{class:'row',style:'gap:9px;margin-bottom:7px'},
              el('strong',{style:'font-size:20px;letter-spacing:-0.02em'}, k.pct+'%'),
              el('span',{class:'hint',style:'margin:0'}, k.done+' of '+k.total+' items')),
            el('div',{style:'height:6px;border-radius:3px;background:var(--grid);overflow:hidden'},
              el('div',{style:'height:100%;width:'+k.pct+'%;background:'+
                (k.pct>=90?'var(--good)':k.pct>=70?'var(--warn)':'var(--crit)')})),
            miss.length
              ? el('div',{style:'margin-top:10px'},
                  el('div',{class:'hint',style:'margin:0 0 5px'},'Outstanding:'),
                  miss.slice(0,4).map(([lab,,target])=>
                    el('div',{}, el('button',{class:'revealbtn',type:'button',
                      style:'margin:0;display:block;text-align:left',
                      onclick:()=>jump(target)}, lab))))
              : el('div',{class:'st good',style:'margin-top:10px',html:ICON.check+'<span>Complete</span>'}));
        })(),
        el('h4',{},'Sections'),
        el('div',{class:'secnav'},
          [['s_construct','Construct & implants'],['s_access','Indication, coverage & setting'],['s_history','History & medications'],
           ['s_surg','Surgical history'],['s_external','Outside records & queries'],
           ['s_ae','Adverse events'],
           ['s_tests','Medical tests'],['s_align','Alignment & motion'],['s_timeline','Care timeline'],
           ['s_imaging','Radiographic surveillance'],['s_prom','Patient-reported outcomes'],
           ['s_derived','Derived endpoints'],['s_audit','Audit trail']].map(([id,lab])=>
            el('button',{type:'button',onclick:()=>jump(id)},lab))))),

    /* ---------- row 1b: contact, care team, enrollment ---------- */
    el('div',{class:'pgrid mt',id:'s_contact',style:'grid-template-columns:1fr 1fr 1fr'},
      el('div',{class:'pcard'},
        el('h4',{},'Contact'),
        el('dl',{class:'frow'},
          el('dt',{},'Phone'), el('dd',{},
            el('span',{class:'masked',id:'ph_'+c.id},'(•••) •••-'+(c.phone||'').slice(-4)),
            el('button',{class:'revealbtn',type:'button',onclick:e=>{
              const t=document.getElementById('ph_'+c.id);
              const hid=t.textContent.indexOf('•')>=0;
              t.textContent = hid? c.phone : '(•••) •••-'+c.phone.slice(-4);
              e.target.textContent = hid?'hide':'reveal';
            }},'reveal')),
          el('dt',{},'Email'), el('dd',{class:'l'}, fval(c.email)),
          el('dt',{},'Address'), el('dd',{class:'l',style:'font-size:12.5px'}, fval(c.address))),
        el('div',{class:'hint',style:'margin-top:10px'},'Contact detail drives the follow-up engine — it is the strongest practical predictor of ten-year capture.')),

      el('div',{class:'pcard'},
        el('h4',{},'Care team'),
        el('dl',{class:'frow'},
          el('dt',{},'Doctor in charge'), el('dd',{}, fval(c.surgeon)),
          el('dt',{},'Referring physician'), el('dd',{class:'l'}, fval(c.referrer)),
          el('dt',{},'Site'), el('dd',{class:'l'}, c.site))),

      el('div',{class:'pcard'},
        el('h4',{},'Enrollment & clinical trial'),
        el('dl',{class:'frow'},
          el('dt',{},'Registry enrollment'), el('dd',{},
            el('span',{class:'consent'}, c.enrolled? 'YES':'NO')),
          el('dt',{},'Consent signed'), el('dd',{},
            el('span',{class:'consent'}, c.consent.given? 'YES':'NO')),
          el('dt',{},'In a clinical trial'), el('dd',{},
            el('span',{class:'consent'}, c.trial && c.trial.participating? 'YES':'NO'))),
        c.trial && c.trial.participating
          ? el('div',{class:'dlist',style:'margin-top:10px'},
              el('div',{}, el('span',{class:'v'}, c.trial.name)),
              el('div',{}, el('span',{class:'d'},'Identifier: '), c.trial.nct),
              el('div',{}, el('span',{class:'d'},'Arm: '), c.trial.arm))
          : el('div',{class:'hint',style:'margin-top:10px'},'Recorded so co-enrolled patients can be flagged or excluded from registry analyses.'))),

    /* ---------- row 2: diagnosis, construct, milestones ---------- */
    sec('s_construct', el('div',{class:'pgrid mt',style:'grid-template-columns:1.1fr 1fr 1fr'},
      el('div',{class:'pcard'},
        el('h4',{},'Diagnosis'),
        el('div',{class:'dlist'},
          el('div',{}, el('span',{class:'v'}, c.dx)),
          el('div',{}, el('span',{class:'d'},'Region: '), c.region),
          el('div',{}, el('span',{class:'d'},'Symptom duration: '),
            Math.floor(c.symptomMonths/12)+' yr '+(c.symptomMonths%12)+' mo'),
          el('div',{}, el('span',{class:'d'},'Prior index-level surgery: '), c.priorSurgery?'Yes':'No'))),

      el('div',{class:'pcard'},
        el('h4',{},'Construct'),
        el('div',{class:'dlist'},
          el('div',{}, el('strong',{}, c.construct.type)),
          el('div',{style:'font-variant-numeric:tabular-nums'}, c.construct.signature),
          el('div',{}, el('span',{class:'d'},'Motion segments preserved: '),
            el('span',{class:'v'}, String(c.construct.mobile))),
          el('div',{}, el('span',{class:'d'},'Segments fused: '),
            el('span',{class:'v o'}, String(c.construct.fused))),
          el('div',{}, el('span',{class:'d'},'Adjacent under surveillance: '),
            c.construct.adjacent.join(', ')||'—'))),

      el('div',{class:'pcard'},
        el('h4',{},'Status & milestone events'),
        el('dl',{class:'frow'},
          el('dt',{},'Motion at index level'), el('dd',{},
            romNow==null? fval(null) : el('span',{class:'st '+(romNow>=MOBILE_THRESHOLD?'good':'crit')},
              romNow>=MOBILE_THRESHOLD? 'Preserved' : 'Lost')),
          el('dt',{},'Heterotopic ossification'), el('dd',{},
            c.region==='Cervical'? el('span',{class:'st '+(c.hoGrade>=3?'crit':c.hoGrade?'warn':'good')},
              'McAfee '+c.hoGrade) : fval(null)),
          el('dt',{},'Adjacent segment disease'), el('dd',{},
            el('span',{class:'st '+(c.asd?'crit':'good')}, c.asd? 'Present ('+TP[c.asdTp].label+')':'None')),
          el('dt',{},'Secondary surgery'), el('dd',{},
            el('span',{class:'st '+(c.reop?'crit':'good')}, c.reop? TP[c.reop.tp].label : 'None')),
          el('dt',{},'Work status'), el('dd',{}, lp? fval(lp.v.workStatus) : fval(null))))) ),

    /* ---------- implants ---------- */
    el('div',{class:'mt',id:'s_implants'},
      card('Implants','Device and UDI captured at the level, not the case.',
        tableEl([{label:'Level',key:'l'},{label:'Treatment',key:'tx'},{label:'Device',key:'dev'},{label:'UDI',key:'udi',mono:true}],
          c.construct.indexLevels.map(l=>({
            l, tx:TX[c.levels[l].tx].label,
            dev: c.levels[l].device? `${c.levels[l].device} — ${c.levels[l].mfr}`:'—',
            udi: c.levels[l].udi || '—'}))))),

    accessCards(c),

    /* ---------- history: comorbidity, substances, medication ---------- */
    sec('s_history', el('div',{class:'pgrid mt',style:'grid-template-columns:1fr 1fr 1.1fr'},
      el('div',{class:'pcard'},
        el('h4',{},'Comorbidities'),
        c.comorbidities && c.comorbidities.length
          ? el('div',{class:'taglist'}, c.comorbidities.map(x=>el('span',{class:'tag'},x)))
          : el('span',{class:'unrec'},'None recorded'),
        el('div',{class:'hint',style:'margin-top:11px'},
          String((c.comorbidities||[]).length)+' recorded · these are the propensity-matching covariates')),

      el('div',{class:'pcard'},
        el('h4',{},'Substance use'),
        el('dl',{class:'frow'},
          el('dt',{},'Tobacco'), el('dd',{}, fval(c.substances.tobacco.status)),
          el('dt',{},' pack-years'), el('dd',{}, fval(c.substances.tobacco.packYears)),
          el('dt',{},' duration'), el('dd',{}, fval(c.substances.tobacco.years,'yrs')),
          el('dt',{},'Alcohol'), el('dd',{}, fval(c.substances.alcohol.status)),
          el('dt',{},' duration'), el('dd',{}, fval(c.substances.alcohol.years,'yrs')),
          el('dt',{},'Cannabis'), el('dd',{}, fval(c.substances.cannabis.status)),
          el('dt',{},' duration'), el('dd',{}, fval(c.substances.cannabis.years,'yrs')),
          el('dt',{},'Other drugs'), el('dd',{}, fval(c.substances.other.status)))),

      el('div',{class:'pcard'},
        el('h4',{},'Medications'),
        c.meds && c.meds.length
          ? tableEl([{label:'Medication',key:'a'},{label:'Dose · route · frequency',key:'d'},{label:'Duration',key:'m',num:true,mono:true}],
              c.meds.map(m=>({a: el('span',{}, el('strong',{}, m.agent||m.cls), m.agent? el('div',{class:'hint',style:'margin:0'},m.cls):null),
                d: medSig(m), m: m.months!=null? m.months+' mo' : '—'})))
          : el('span',{class:'unrec'},'None recorded'),
        c.preopOpioid? el('div',{class:'banner warn',style:'margin-top:11px'},
          el('span',{html:ICON.alert}),
          el('div',{html:'<b>Opioid use at baseline.</b> Baseline MME is a required covariate and the denominator for the cessation endpoint.'})):null))),

    /* ---------- surgical history ---------- */
    sec('s_surg', el('div',{class:'mt'},
      card('Surgical history','A patient treated in one region may be operated in another years later. Every procedure is recorded against its own region and construct.',
        tableEl([{label:'Date',key:'d',mono:true},{label:'Region',key:'rg'},{label:'Type',key:'k'},
                 {label:'Construct',key:'cx'},{label:'Indication',key:'ind'}],
          [{d:dateStr(c.date), rg:el('span',{class:'tag b'},c.region), k:'Index procedure',
            cx:el('strong',{},c.construct.type), ind:c.dx},
           ...(c.procedures||[]).map(p=>({
             d:p.date, rg:el('span',{class:'tag '+(p.region!==c.region?'o':'b')},p.region),
             k:p.kind, cx:el('strong',{},p.construct.type),
             ind:p.indication||'—'}))]),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'addbtn',type:'button',onclick:()=>addSurgery(c),
            html:ICON.plus+'<span>Add surgery</span>'}),
          (c.procedures||[]).some(p=>p.region!==c.region)
            ? el('span',{class:'hint',style:'margin:0'},'Operated in more than one region — each construct is analyzed separately.')
            : null)))),

    /* ---------- external records + queries + audit ---------- */
    sec('s_external', el('div',{class:'pgrid mt',style:'grid-template-columns:1.15fr 1fr'},
      el('div',{class:'pcard'},
        el('h4',{},'Outside records & linkage'),
        el('dl',{class:'frow'},
          el('dt',{},'Claims linkage'), el('dd',{},
            c.external.linked? el('span',{class:'consent'},'LINKED') : el('span',{class:'unrec'},'Not linked')),
          el('dt',{},'Last checked'), el('dd',{}, fval(dateStr(c.external.lastChecked))),
          el('dt',{},'Vital status'), el('dd',{},
            el('span',{class:'st '+(c.external.vitalStatus==='Alive'?'good':'crit')}, c.external.vitalStatus)),
          el('dt',{},'Death index'), el('dd',{}, c.external.ndiChecked? 'Checked':'Not checked')),
        c.external.outsideEvents.length
          ? el('div',{style:'margin-top:12px'},
              el('div',{class:'banner warn'},
                el('span',{html:ICON.alert}),
                el('div',{html:'<b>Surgery detected outside this registry.</b> Found by linkage, not by the site — without it this event would be missing from the reoperation count.'})),
              tableEl([{label:'Date',key:'d',mono:true},{label:'Event',key:'e'},
                       {label:'Where',key:'w'},{label:'Source',key:'s'}],
                c.external.outsideEvents.map(x=>({d:x.date, e:el('strong',{},x.type),
                  w:x.facility, s:el('span',{class:'tag o'},x.source)}))))
          : el('div',{class:'hint',style:'margin-top:11px'},
              c.external.linked? 'No outside events detected at the last check.'
                               : 'This patient is not linked. Reoperations performed elsewhere would not be visible.')),

      el('div',{class:'pcard'},
        el('h4',{},'Data queries'),
        (c.queries&&c.queries.length)
          ? tableEl([{label:'ID',key:'id',mono:true},{label:'Field',key:'f'},{label:'Status',key:'s'}],
              c.queries.map(q=>({id:q.id, f:el('span',{}, el('strong',{},q.field),
                  el('div',{class:'hint',style:'margin:2px 0 0'},q.reason)),
                s: q.status==='Open'
                  ? el('button',{class:'btn sec sm',type:'button',onclick:()=>{
                      q.status='Resolved'; q.response='Resolved from source document';
                      logAudit(c,'Query resolved',q.field,'Open','Resolved'); go('case');}},'Resolve')
                  : el('span',{class:'st good',html:ICON.check+'<span>Resolved</span>'})})))
          : el('div',{class:'hint'},'No open queries on this record.'),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'addbtn',type:'button',onclick:()=>{
            c.queries=c.queries||[];
            c.queries.push({id:'Q'+Math.floor(1000+Math.random()*9000), field:'Manual query',
              section:'s_top', reason:'Raised from the record', raised:new Date().toISOString().slice(0,10),
              raisedBy:'you@nsg', status:'Open', response:null});
            logAudit(c,'Query raised','Manual query','\u2014','Open');
            toast('Query raised'); go('case');
          }, html:ICON.plus+'<span>Raise query</span>'})))) ),

    el('div',{class:'mt'}, outsideCareCard(c)),

    /* ---------- audit ---------- */
    sec('s_audit', el('div',{class:'mt'},
      card('Audit trail','Every change attributable and timestamped.',
        tableEl([{label:'When',key:'ts',mono:true},{label:'User',key:'u'},{label:'Action',key:'a'},
                 {label:'Field',key:'f'},{label:'From',key:'from'},{label:'To',key:'to'}],
          (c.audit||[]).slice().reverse().map(a=>({ts:a.ts,u:a.user,a:a.action,f:a.field,from:a.from,to:a.to})),
          {empty:'No changes recorded'})))),

    /* ---------- adverse events ---------- */
    sec('s_ae', el('div',{class:'mt'},
      card('Adverse events','Graded, assessed for device relatedness, and flagged where a regulatory report may be due.',
        (c.aes&&c.aes.length)
          ? tableEl([{label:'Onset',key:'o',mono:true},{label:'Event',key:'e'},{label:'Severity',key:'s'},
                     {label:'SAE',key:'sae'},{label:'Relatedness',key:'r'},{label:'Outcome',key:'out'},
                     {label:'Reported',key:'rep'}],
              c.aes.slice().reverse().map(a=>({
                o:a.onset, e:el('strong',{},a.type),
                s:a.severity||el('span',{class:'unrec'},'Not graded'),
                sae:a.serious==='Yes'? el('span',{class:'st crit',html:ICON.alert+'<span>SAE</span>'})
                                     : el('span',{class:'st mute'},'No'),
                r:a.related||'—', out:a.outcome||'—',
                rep:/Yes|Pending/.test(a.reported)? el('span',{class:'tag o'},a.reported)
                    : el('span',{class:'st mute'},'No')})))
          : el('div',{class:'empty'},'No adverse events recorded. Use “Report AE” above.'),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'addbtn',type:'button',onclick:()=>addAE(c),
            html:ICON.alert+'<span>Report adverse event</span>'}),
          (c.aes||[]).some(a=>a.serious==='Yes'&&/Possibly|Probably|Definitely/.test(a.related||''))
            ? el('span',{class:'st crit',html:ICON.alert+'<span>Device-related SAE — check reporting obligation</span>'})
            : null)))),

    /* ---------- medical tests ---------- */
    sec('s_tests', el('div',{class:'mt'},
      card('Medical tests','Imaging, physiology, laboratory and diagnostic procedures recorded against this case.',
        c.tests && c.tests.length
          ? tableEl([{label:'Date',key:'d',mono:true},{label:'Test',key:'t'},{label:'Ordered by',key:'o'},
                     {label:'Findings',key:'f'},{label:'File',key:'file'}],
              c.tests.slice().reverse().map(t=>({
                d:t.date, t:el('strong',{},t.type), o:t.orderedBy||'—',
                f:(t.findings||'').slice(0,70)||el('span',{class:'unrec'},'Not yet recorded'),
                file:t.file? el('span',{class:'tag b'},t.file) : el('span',{class:'st mute'},'none')})))
          : el('div',{class:'empty'},'No tests recorded yet — MRI, CT, DEXA, flexion-extension films, EMG, discography, laboratory and more.'),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'addbtn',type:'button',onclick:()=>addTest(c),html:ICON.plus+'<span>Add test</span>'}))))),

    /* ---------- alignment & motion ---------- */
    sec('s_align', el('div',{class:'mt'},
      card('Alignment & segmental motion','Schematic lateral film generated from this patient’s recorded data, with every parameter measured off the drawn geometry.',
        alignmentViewer(c)))),

    /* ---------- care timeline ---------- */
    sec('s_timeline', el('div',{class:'mt'},
      card('Care timeline','Everything on one time axis: treatments, events, imaging and visits above; outcome curves below. Hover any marker or point.',
        careTimeline(c),
        el('div',{class:'legend',style:'margin-top:12px;font-size:11.5px'},
          el('span',{}, el('b',{style:`background:${CSS('--s2')}`}),'Surgery'),
          el('span',{}, el('b',{style:`background:${CSS('--crit')}`}),'Adverse event'),
          el('span',{}, el('b',{style:`background:${CSS('--s3')}`}),'Imaging'),
          el('span',{}, el('b',{style:`background:${CSS('--s1')}`}),'Visit captured'),
          el('span',{}, el('b',{style:`background:${CSS('--warn')}`}),'Visit due'))))),

    /* ---------- derived endpoints ---------- */
    sec('s_derived', el('div',{class:'grid g4 mt'},
      tile('Δ '+(c.region==='Cervical'?'NDI':'ODI'),
        dPrim==null? '—' : fmt(dPrim,0)+'<small> pts</small>',
        dPrim==null? 'No paired scores yet' : (dPrim>=mcid? 'MCID reached ('+mcid+' pts)' : 'Below MCID ('+mcid+' pts)'),
        dPrim==null? '' : (dPrim>=mcid?'good':'bad')),
      tile('Motion retained',
        romKept==null? '—' : romKept+'<small>%</small>',
        romPre? 'of '+fmt(romPre,1)+'° pre-operative' : 'No baseline film'),
      tile('Index ROM now', romNow==null? '—' : fmt(romNow,1)+'<small>°</small>',
        lr? 'at '+TP[lr.k].label : 'No imaging'),
      tile('Follow-up captured',
        (()=>{const e=TIMEPOINTS.filter(t=>t.k!=='pre'&&t.days<=c.daysSince);
          return e.length? pct(e.filter(t=>c.proms[t.k]).length,e.length)+'<small>%</small>':'—';})(),
        'of visits due to date'))),

    /* ---------- imaging + PROM tables ---------- */
    sec('s_imaging', el('div',{class:'mt'},
      card('Radiographic surveillance','',
        tableEl([{label:'Timepoint',key:'t'},{label:'Mean ROM',key:'rom',num:true,mono:true},
                 {label:'HO grade',key:'ho',num:true},{label:'ASD',key:'asd'},{label:'Device',key:'dev'}],
          RADIO_TPS.filter(k=>k!=='pre'&&c.radio[k]).map(k=>({
            t:TP[k].label, rom:fmt(romAt(c,k),1)+'°',
            ho: c.region==='Cervical'? 'McAfee '+c.radio[k].ho : '—',
            asd: c.radio[k].asd? el('span',{class:'st crit',html:ICON.alert+'<span>Present</span>'})
                               : el('span',{class:'st good',html:ICON.check+'<span>None</span>'}),
            dev: c.radio[k].migration? 'Migration' : c.radio[k].subsidence? 'Subsidence' : 'Well seated'
          })), {empty:'No post-op imaging captured'})))),

    sec('s_prom', el('div',{class:'mt'},
      card('Patient-reported outcomes', (c.region==='Cervical'?'NDI':'ODI')+', NRS pain, EQ-5D-5L index.',
        tableEl([{label:'Timepoint',key:'t'},
                 {label:c.region==='Cervical'?'NDI':'ODI',key:'p',num:true,mono:true},
                 {label:c.region==='Cervical'?'NRS neck':'NRS back',key:'a',num:true,mono:true},
                 {label:c.region==='Cervical'?'NRS arm':'NRS leg',key:'li',num:true,mono:true},
                 {label:'EQ-5D',key:'e',num:true,mono:true},
                 {label:'Work',key:'w'},{label:'Status',key:'s'}],
          TIMEPOINTS.filter(t=>t.days<=c.daysSince).map(t=>{
            const p=c.proms[t.k];
            return {t:t.label, p:p?p.primary:'—', a:p?fmt(p.axial,1):'—', li:p?fmt(p.limb,1):'—',
              e:p?fmt(p.eq5d,2):'—', w:p?(p.workStatus||'—'):'—', s:statusChip(fuStatus(c,t.k))};
          }))),
      c.reop? el('div',{class:'banner warn',style:'margin-top:14px'},
        el('span',{html:ICON.alert}),
        el('div',{html:`<b>Secondary surgical intervention at ${esc(TP[c.reop.tp].label)}:</b> ${esc(c.reop.reason)}.`})):null))
  );
}

