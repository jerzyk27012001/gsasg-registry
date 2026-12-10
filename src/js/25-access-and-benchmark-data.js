/* =====================================================================
   INDICATIONS, ACCESS, SETTING OF CARE, OUTSIDE CARE, BENCHMARKS
   Added Nov 2026. Every new demo value comes from its own seeded stream,
   so the cohort generated above stays exactly as it was.
   ===================================================================== */
const PAYERS = ['Commercial','Medicare','Medicare Advantage','Medicaid',"Workers' compensation",'VA / TRICARE','Self-pay'];
const PA_RESULTS = ['Approved','Denied','Not required','Pending'];
const DENIAL_REASONS = ['Not medically necessary','Considered experimental / investigational',
  'More levels than the policy covers','Age outside policy','Conservative care not documented',
  'Imaging criteria not met','Prior surgery at the level'];
const APPEALS = ['None','Peer-to-peer review','Written appeal','External review'];
const APPEAL_RESULTS = ['Overturned','Upheld','Pending'];
const ACCESS_OUTCOMES = ['Proceeded as planned','Proceeded after appeal','Self-pay',
  'Converted to fusion after denial','Delayed','Cancelled'];
const SETTINGS = ['Ambulatory surgery center','Hospital outpatient','Inpatient'];

const isMotionCase = c => c.construct.mobile>0 && !['fusion','decomp','none'].includes(c.construct.family);

function seedExtras(c, i){
  const r = mulberry32(5150 + i*97);
  const P = p => r()<p, R = (a,b)=>a+r()*(b-a), I = (a,b)=>Math.floor(R(a,b+1)), K = a=>a[Math.floor(r()*a.length)];
  const motion = isMotionCase(c), lum = c.region==='Lumbar';
  const adrN = Object.values(c.levels).filter(L=>L.tx==='adr').length;

  c.kyphosis = c.region==='Cervical' && P(.08);
  c.collapsedDisc = P(.06);

  /* payer */
  let payer;
  if(c.workersComp) payer="Workers' compensation";
  else if(c.age>=65) payer = P(.55)? 'Medicare' : 'Medicare Advantage';
  else payer = P(.80)? 'Commercial' : K(['Medicaid','Medicaid','VA / TRICARE','Self-pay']);

  /* prior authorization and what happened next */
  const a = {payer, plannedArthroplasty: motion, priorAuth:'Approved', denialReason:'', appeal:'None',
    appealResult:'', daysToDecision:I(3,18), outcome:'Proceeded as planned'};
  if(payer==='Self-pay' || (payer==='Medicare' && !lum)){ a.priorAuth='Not required'; a.daysToDecision=null; }
  else if(motion){
    const pDeny = c.construct.family==='facet' ? .32 : lum ? (adrN>1? .42 : .26) : (adrN>2? .5 : adrN===2? .17 : .07);
    if(P(pDeny + (c.age>=60 && lum ? .25 : 0))){
      a.priorAuth='Denied';
      a.denialReason = adrN>2 || (lum && adrN>1) ? DENIAL_REASONS[2]
        : c.age>=60 && lum ? DENIAL_REASONS[3] : K([DENIAL_REASONS[0],DENIAL_REASONS[0],DENIAL_REASONS[1],DENIAL_REASONS[4],DENIAL_REASONS[5]]);
      if(P(.12)){ a.outcome='Self-pay'; a.appeal='None'; }
      else { a.appeal=K(['Peer-to-peer review','Peer-to-peer review','Written appeal','External review']);
        a.appealResult='Overturned'; a.outcome='Proceeded after appeal'; }
      a.daysToDecision = I(21,84);
    }
  } else if(c.construct.family==='fusion' && P(.4)){
    /* arthroplasty was the plan, the payer said no, the patient was fused */
    a.plannedArthroplasty=true; a.priorAuth='Denied';
    a.denialReason = lum? K([DENIAL_REASONS[1],DENIAL_REASONS[0],DENIAL_REASONS[3]]) : K([DENIAL_REASONS[0],DENIAL_REASONS[2]]);
    a.appeal = K(['None','Peer-to-peer review','Written appeal']);
    a.appealResult = a.appeal==='None'? '' : 'Upheld';
    a.outcome='Converted to fusion after denial'; a.daysToDecision=I(25,90);
  }
  c.access = a;

  /* setting of care — outpatient arthroplasty grew over the last decade */
  const yrs = c.daysSince/365;
  let w = lum ? (c.construct.family==='adr'? [.12,.40,.48] : [.03,.27,.70])
              : (c.construct.indexLevels.length<=2? [.36,.46,.18] : [.10,.45,.45]);
  if(yrs>6) w=[w[0]*.3, w[1], w[2]+w[0]*.7];
  const u=r(), setting = u<w[0]? SETTINGS[0] : u<w[0]+w[1]? SETTINGS[1] : SETTINGS[2];
  const hrs = setting===SETTINGS[0]? I(3,7) : setting===SETTINGS[1]? I(6,23) : I(24, lum?96:54);
  const ed30 = P(setting===SETTINGS[2]? .06 : .04);
  const re30 = P(setting===SETTINGS[2]? .04 : .02);
  c.periop = {setting, dischargeHours:hrs, sameDay: hrs<24, ed30, readmit30:re30, readmit90: re30 || P(.015)};

  /* care elsewhere, reported by the patient at follow-up */
  c.outsideCare = [];
  TIMEPOINTS.forEach(tp=>{
    if(tp.k==='pre' || !c.proms[tp.k]) return;
    if(!P(.05)) return;
    const rep = {tp:tp.k, date:new Date(c.date.getTime()+tp.days*864e5).toISOString().slice(0,10),
      er:P(.55), admitted:P(.2), surgery:false, injection:P(.45), where:K(['Urgent care near home','Another hospital','Pain clinic','Out-of-state hospital']),
      details:'', status: (c.daysSince-tp.days)<300? 'To verify' : K(['Verified — spine related','Verified — not spine related'])};
    if(!rep.er && !rep.admitted && !rep.injection) rep.er=true;
    c.outsideCare.push(rep);
  });
  (c.external && c.external.outsideEvents || []).forEach(e=>{
    c.outsideCare.push({tp:null, date:e.date, er:false, admitted:true, surgery:true, injection:false,
      where:e.facility, details:e.type, status:'Verified — spine related'});
  });
  c.outsideCare.sort((x,y)=>x.date<y.date?-1:1);
  return c;
}
DEMO_CASES.forEach((c,i)=>seedExtras(c,i));

/* fill in the newer fields on records saved before they existed */
function ensureExtras(c){
  if(!c.access) c.access = {payer:'', plannedArthroplasty:isMotionCase(c), priorAuth:'', denialReason:'', appeal:'None',
    appealResult:'', daysToDecision:null, outcome:''};
  if(!c.periop) c.periop = {setting:'', dischargeHours:null, sameDay:null, ed30:null, readmit30:null, readmit90:null};
  if(!Array.isArray(c.outsideCare)) c.outsideCare = [];
  if(c.kyphosis==null) c.kyphosis=false;
  if(c.collapsedDisc==null) c.collapsedDisc=false;
  return c;
}

/* ---------------- indication category ----------------
   Compared with the general FDA labeling for each device class. Labels
   differ between devices, so this is a screening flag for analysis, and the
   case page says so. */
const IND = {
  levels:   'More than 2 disc replacement levels',
  outside:  'Level outside labeled range',
  hybrid:   'Hybrid with fusion',
  combined: 'Disc plus facet replacement',
  facetML:  'Multilevel facet arthroplasty',
  age:      'Age 60 or older',
  bone:     'Low bone density',
  prior:    'Prior surgery at the index level',
  kyph:     'Index-level kyphosis',
  collapsed:'Severely collapsed disc',
  spondy:   'Spondylolisthesis treated with disc replacement',
};
function indicationOf(c){
  if(!isMotionCase(c)) return {cat:'comparator', label:'Fusion or decompression (comparator)', flags:[]};
  const lv = c.levels, keys = Object.keys(lv);
  const adr = keys.filter(l=>lv[l].tx==='adr'), fac = keys.filter(l=>lv[l].tx==='facet');
  const f = [];
  if(adr.length>2) f.push('levels');
  const okC = ['C3-C4','C4-C5','C5-C6','C6-C7'], okL = ['L3-L4','L4-L5','L5-S1'];
  if(adr.some(l=> c.region==='Cervical'? !okC.includes(l) : !okL.includes(l))) f.push('outside');
  if(fac.some(l=>!['L3-L4','L4-L5'].includes(l))) f.push('outside');
  if(c.construct.family==='hybrid') f.push('hybrid');
  if(adr.length && fac.length) f.push('combined');
  if(fac.length>1) f.push('facetML');
  if(c.age>=60) f.push('age');
  if((c.tScore!=null && c.tScore<=-2.5) || c.osteoporosis) f.push('bone');
  if(c.priorSurgery) f.push('prior');
  if(c.kyphosis) f.push('kyph');
  if(c.collapsedDisc) f.push('collapsed');
  if(adr.length && c.region==='Lumbar' && /spondylolisthesis/i.test(c.dx||'')) f.push('spondy');
  const flags=[...new Set(f)];
  return {cat: flags.length? 'expanded' : 'on', label: flags.length? 'Expanded indication' : 'Within labeled indication', flags};
}
function indicationChip(c){
  const ind = indicationOf(c);
  if(ind.cat==='comparator') return el('span',{class:'st mute'},'Comparator');
  return ind.cat==='on' ? el('span',{class:'st good'},'Within label')
                        : el('span',{class:'st warn'},'Expanded · '+ind.flags.length);
}

/* ---------------- per-case outcomes used by every table below ---------------- */
function outcomeOf(c){
  const pre=c.proms.pre, y1=c.proms['1y'];
  const d1 = pre && y1 ? pre.primary - y1.primary : null;
  const due1 = c.daysSince>=365;
  const motion = isMotionCase(c);
  const r2 = motion && c.radio['2y'] ? romAt(c,'2y') : null;
  const surgOut = (c.outsideCare||[]).some(o=>o.surgery && /^Verified/.test(o.status));
  return {
    d1, mcid1: d1==null? null : d1>=MCID(c),
    cap1: due1? !!y1 : null,
    mobile2: r2==null? null : r2>=MOBILE_THRESHOLD,
    ho3: motion && c.region==='Cervical' ? c.hoGrade>=3 : null,
    reop: !!c.reop || surgOut,
    sae: (c.aes||[]).some(a=>a.serious==='Yes'),
    complete: completeness(c).pct,
  };
}
const share = (arr, key) => { const v=arr.map(o=>o[key]).filter(x=>x!=null); return {n:v.filter(Boolean).length, d:v.length}; };
const pctCell = (s, minD=1) => s.d<minD? '—' : `${Math.round(100*s.n/s.d)}%`;
const pctCellN = s => s.d? el('span',{}, `${Math.round(100*s.n/s.d)}%`, el('span',{class:'hint',style:'margin:0 0 0 6px;display:inline'},`${s.n}/${s.d}`)) : '—';
function medianOf(a){ return median(a.filter(x=>x!=null)); }
function csvOf(cols, rows){
  const q = v => { const s = v==null? '' : String(v); return /[",\n]/.test(s)? '"'+s.replace(/"/g,'""')+'"' : s; };
  return [cols.map(q).join(','), ...rows.map(r=>r.map(q).join(','))].join('\n');
}
function dlBtn(label, name, cols, rows, n){
  return el('button',{class:'btn sec sm',type:'button',onclick:()=>{
    if(downloadText(name, csvOf(cols,rows))){ logExport(label, n); toast('Downloaded '+name); }
  }},'Download CSV');
}

