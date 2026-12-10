/* ================== DOSE-RESPONSE: motion vs outcome ==================
   The analysis the registry exists to run. Exposure is how much segmental
   motion the patient actually kept, integrated over time; outcome is the
   adjacent segment. Comparison is WITHIN the motion-preservation arm, which
   is what makes it immune to the selection-bias objection that has dogged
   every arthroplasty-versus-fusion comparison.
   ====================================================================== */
function motionYears(c){
  const ks = RADIO_TPS.filter(k=>c.radio[k] && romAt(c,k)!=null);
  if(ks.length<2) return null;
  let a=0;
  for(let i=0;i<ks.length-1;i++){
    const t1=TP[ks[i]].days/365, t2=TP[ks[i+1]].days/365;
    a += (romAt(c,ks[i])+romAt(c,ks[i+1]))/2*(t2-t1);
  }
  return +a.toFixed(1);                    /* degree-years */
}
function adjacentEventDay(c){
  const t=[];
  if(c.asd && c.asdTp) t.push(TP[c.asdTp].days);
  if(c.reop && /adjacent/i.test(c.reop.reason)) t.push(TP[c.reop.tp].days);
  ((c.external&&c.external.outsideEvents)||[]).forEach(e=>{
    if(/adjacent/i.test(e.type)) t.push((new Date(e.date)-c.date)/864e5);
  });
  return t.length? Math.min(...t) : null;
}
function doseCohort(){
  return CASES.filter(c=>c.construct.mobile>0 && !['fusion','decomp'].includes(c.construct.family))
    .map(c=>{
      const my=motionYears(c), lr=latestRadio(c);
      const retained = lr? romAt(c,lr.k) : null;
      const ev=adjacentEventDay(c);
      /* Cumulative motion-years is confounded by how long the patient was
         observed, so the primary exposure is the time-weighted average:
         motion-years divided by years of radiographic observation. */
      const obsYears = lr? TP[lr.k].days/365 : null;
      const avgRom = (my!=null && obsYears) ? +(my/obsYears).toFixed(2) : null;
      return {c, my, avgRom, obsYears, retained, eventDay:ev, followDay:c.daysSince};
    })
    .filter(x=>x.my!=null && x.retained!=null && x.avgRom!=null);
}
/* Kaplan-Meier, adjacent-event-free survival */
function km(rows, horizonDays){
  const pts=[{t:0,s:1,n:rows.length}];
  const times=[...new Set(rows.filter(r=>r.eventDay!=null).map(r=>r.eventDay))].sort((a,b)=>a-b);
  let S=1;
  times.forEach(t=>{
    if(t>horizonDays) return;
    const atRisk=rows.filter(r=>(r.eventDay??r.followDay)>=t).length;
    const d=rows.filter(r=>r.eventDay===t).length;
    if(atRisk>0){ S*= (1-d/atRisk); pts.push({t, s:S, n:atRisk}); }
  });
  pts.push({t:horizonDays, s:S, n:rows.filter(r=>(r.eventDay??r.followDay)>=horizonDays).length});
  return pts;
}
function renderDose(){
  const rows=doseCohort();
  /* Retained motion is bimodal — a level either keeps moving or stiffens — so a
     narrow 3–5° band holds only a handful of cases and its rate reads as noise
     beside bands ten times its size. Three bands keep every cell interpretable. */
  const BANDS=[['< 3°',0,3],['3–7°',3,7],['≥ 7°',7,99]];
  const banded=BANDS.map(([label,lo,hi])=>{
    const r=rows.filter(x=>x.retained>=lo && x.retained<hi);
    const ev=r.filter(x=>x.eventDay!=null).length;
    return {label, n:r.length, ev, rate: r.length? 100*ev/r.length : null};
  });
  /* tertiles of time-weighted average ROM, not cumulative motion-years */
  const sorted=[...rows].sort((a,b)=>a.avgRom-b.avgRom);
  const t1=sorted[Math.floor(sorted.length/3)], t2=sorted[Math.floor(2*sorted.length/3)];
  const cut1=t1?t1.avgRom:0, cut2=t2?t2.avgRom:0;
  const tertiles=[
    {name:`Low (≤ ${fmt(cut1,1)}° mean)`, rows:sorted.filter(r=>r.avgRom<=cut1), color:CSS('--s2')},
    {name:`Middle`, rows:sorted.filter(r=>r.avgRom>cut1&&r.avgRom<=cut2), color:CSS('--s4')},
    {name:`High (> ${fmt(cut2,1)}° mean)`, rows:sorted.filter(r=>r.avgRom>cut2), color:CSS('--s1')},
  ];
  const horizon=10*365;
  const xs=[0,1,2,3,5,7,10];
  const series=tertiles.map(t=>{
    const curve=km(t.rows,horizon);
    return {name:t.name, color:t.color,
      points: xs.map(y=>{
        const d=y*365;
        let s=1; curve.forEach(p=>{ if(p.t<=d) s=p.s; });
        return {y: 100*s, n:t.rows.length};
      })};
  });
  const overallEv=rows.filter(r=>r.eventDay!=null).length;
  const lowBand=banded[0], highBand=banded[banded.length-1];
  const rr = (lowBand.rate && highBand.rate!=null && highBand.rate>0)
    ? (lowBand.rate/highBand.rate) : null;

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{html:'The registry’s reason to exist. Exposure is <b>motion-years preserved</b> — each patient’s segmental range of motion integrated over the years it was measured. Outcome is the adjacent segment. Both arms of the comparison are motion-preservation patients, so the usual objection that arthroplasty patients were healthier to begin with does not apply.'})),

    el('div',{class:'grid g4'},
      tile('Analyzable cases', String(rows.length), 'Motion-preserving, ≥ 2 radiographic timepoints'),
      tile('Mean retained motion', fmt(mean(rows.map(r=>r.avgRom)),1)+'<small>°</small>',
        'Time-weighted average across follow-up'),
      tile('Adjacent events', String(overallEv),
        rows.length? pct(overallEv,rows.length)+'% of the analyzable cohort':''),
      tile('Risk ratio, lowest vs highest band', rr? fmt(rr,1)+'×':'—',
        'Adjacent event rate, < 3° versus ≥ 7°', rr&&rr>1?'bad':'')),

    el('div',{class:'mt'},
      card('Adjacent segment events by retained motion',
        'Each band is the segmental ROM still present at the most recent film. The published signal this tests is that at least 5° of retained motion was associated with significantly less adjacent-level degeneration at 8.7 years.',
        barsV({groups:banded.map(b=>({label:b.label})),
          series:[{name:'Adjacent event rate', color:CSS('--s1'),
            values:banded.map(b=>b.rate), notes:banded.map(b=>`${b.ev}/${b.n}`)}],
          yMax:Math.max(40, Math.ceil(Math.max(...banded.map(b=>b.rate||0))/10)*10+10),
          height:240, valFmt:v=>Math.round(v)+'%'}),
        tableEl([{label:'Retained motion',key:'b'},{label:'n',key:'n',num:true,mono:true},
                 {label:'Adjacent events',key:'e',num:true,mono:true},{label:'Rate',key:'r',num:true,mono:true}],
          banded.map(b=>({b:el('strong',{},b.label), n:b.n, e:b.ev,
            r:b.rate==null?'—':fmt(b.rate,0)+'%'}))),
        el('div',{class:'hint',style:'margin-top:10px'},
          'A monotone gradient across these bands is the dose-response finding. A flat line would be just as publishable — and would be the first good evidence that preserved motion does not protect the adjacent level.'))),

    el('div',{class:'mt'},
      card('Adjacent-event-free survival by retained-motion tertile',
        'Kaplan-Meier, censored at last contact. Patients split by the motion they actually kept, not by which device they received.',
        legendNode(series),
        lineChart({series, xLabels:xs.map(y=>y===0?'Surgery':y+(y===1?' yr':' yrs')),
          yMin:0, yMax:100, height:280, valFmt:v=>Math.round(v)+'%'}),
        el('div',{class:'hint',style:'margin-top:10px'},
          'Separation between these curves is the mechanism argument: not that arthroplasty beats fusion, but that motion itself is what protects the neighbour.'))),

    el('div',{class:'mt'},
      card('How this analysis has to be run to survive review',null,
        el('dl',{class:'kv'},
          el('dt',{},'Design'), el('dd',{},'Within-arm dose-response. The exposure is retained motion, not the operation, so the comparison is between motion-preservation patients and the selection-bias objection does not apply.'),
          el('dt',{},'Exposure'), el('dd',{html:'Motion-years is the area under each patient’s ROM curve — but it rises simply with longer observation, so cumulative exposure is <b>confounded by follow-up duration</b>. The primary exposure is therefore the <b>time-weighted average ROM</b> (motion-years divided by years observed), with cumulative motion-years reported as a secondary and observation time carried as a covariate.'}),
          el('dt',{},'Confounding'), el('dd',{},'Adjusted for age, sex, BMI, smoking, baseline adjacent-level Pfirrmann grade, number of index levels, construct type and surgeon, with site as a random effect.'),
          el('dt',{},'Competing risks'), el('dd',{},'Death and loss to follow-up treated as competing events, not as censoring-at-random.'),
          el('dt',{},'Reverse causation'), el('dd',{html:'The obvious trap: a patient whose adjacent level is failing may stop moving <em>because</em> of pain. Landmark analysis from 2 years, excluding events in the first 24 months, is the pre-specified defence.'}),
          el('dt',{},'Ascertainment'), el('dd',{},'External claims linkage, so adjacent-level surgery performed elsewhere is counted. Without it the outcome is undercounted in whichever group retained patients less well.')),
        el('div',{class:'banner warn',style:'margin-top:14px'},
          el('span',{html:ICON.alert}),
          el('div',{html:'<b>Synthetic data.</b> These curves are generated from the prototype’s simulated cohort and carry no clinical meaning. They show the analysis the dataset supports, not a result.'}))))
  );
}

