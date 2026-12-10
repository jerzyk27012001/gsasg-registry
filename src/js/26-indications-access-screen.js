/* =============== INDICATIONS & ACCESS SCREEN =============== */
function indicationRows(cs){
  const groups = [['Within labeled indication', cs.filter(c=>indicationOf(c).cat==='on')],
    ['Any expanded indication', cs.filter(c=>indicationOf(c).cat==='expanded')],
    ...Object.entries(IND).map(([k,lab])=>['   '+lab, cs.filter(c=>indicationOf(c).flags.includes(k))]),
    ['Fusion or decompression (comparator)', cs.filter(c=>indicationOf(c).cat==='comparator')]];
  return groups.map(([lab, g])=>{
    const o=g.map(outcomeOf);
    const d=o.map(x=>x.d1).filter(x=>x!=null);
    return {lab, n:g.length, mcid:share(o,'mcid1'), dMean: d.length? mean(d) : null,
      mobile:share(o,'mobile2'), ho:share(o,'ho3'), reop:share(o,'reop'), cap:share(o,'cap1')};
  });
}
function renderAccess(){
  const cs = CASES.map(ensureExtras);
  const motion = cs.filter(isMotionCase);
  const expanded = motion.filter(c=>indicationOf(c).cat==='expanded');
  const needPA = cs.filter(c=>c.access.priorAuth && c.access.priorAuth!=='Not required');
  const denied = needPA.filter(c=>c.access.priorAuth==='Denied');
  const overturned = denied.filter(c=>c.access.appealResult==='Overturned');
  const deniedFused = cs.filter(c=>c.access.outcome==='Converted to fusion after denial');
  const withSetting = cs.filter(c=>c.periop.setting);
  const sameDay = withSetting.filter(c=>c.periop.sameDay);

  /* ---- indications table ---- */
  const ir = indicationRows(cs);
  const indTbl = tableEl([
      {label:'Indication',key:'lab'},{label:'Patients',key:'n',num:true,mono:true},
      {label:'Reached MCID at 1 yr',key:'mcid',num:true},{label:'Mean improvement at 1 yr',key:'dm',num:true,mono:true},
      {label:'Still moving at 2 yr',key:'mob',num:true},{label:'HO grade III–IV',key:'ho',num:true},
      {label:'Secondary surgery',key:'re',num:true}],
    ir.filter(r=>r.n>0).map(r=>({
      lab: /^   /.test(r.lab)? el('span',{style:'padding-left:16px;color:var(--ink-2)'}, r.lab.trim())
         : el('strong',{}, r.lab),
      n: r.n<10? el('span',{}, String(r.n), el('span',{class:'tag o',style:'margin-left:6px;font-size:10px'},'small')) : String(r.n),
      mcid:pctCellN(r.mcid), dm: r.dMean==null?'—':fmt(r.dMean,1),
      mob:pctCellN(r.mobile), ho:pctCellN(r.ho), re:pctCellN(r.reop)})));
  const indCsv = ()=>dlBtn('Outcomes by indication','gsasg_outcomes_by_indication.csv',
    ['Indication','Patients','MCID 1yr n','MCID 1yr denominator','Mean improvement 1yr','Mobile 2yr n','Mobile 2yr denominator',
     'HO III-IV n','HO denominator','Secondary surgery n','Secondary surgery denominator','1yr captured n','1yr due'],
    ir.map(r=>[r.lab.trim(), r.n, r.mcid.n, r.mcid.d, r.dMean==null?'':r.dMean.toFixed(1), r.mobile.n, r.mobile.d,
      r.ho.n, r.ho.d, r.reop.n, r.reop.d, r.cap.n, r.cap.d]), cs.length);

  /* ---- coverage by payer ---- */
  const payRows = PAYERS.map(p=>{
    const g=cs.filter(c=>c.access.payer===p); if(!g.length) return null;
    const pa=g.filter(c=>c.access.priorAuth && c.access.priorAuth!=='Not required');
    const dn=pa.filter(c=>c.access.priorAuth==='Denied');
    const ov=dn.filter(c=>c.access.appealResult==='Overturned');
    const fz=g.filter(c=>c.access.outcome==='Converted to fusion after denial');
    return {p, n:g.length, pa:pa.length, appr:{n:pa.length-dn.length,d:pa.length}, den:{n:dn.length,d:pa.length},
      ov:{n:ov.length,d:dn.length}, fz:fz.length, days: medianOf(pa.map(c=>c.access.daysToDecision))};
  }).filter(Boolean);
  const payTbl = tableEl([
      {label:'Payer',key:'p'},{label:'Patients',key:'n',num:true,mono:true},{label:'Prior auth required',key:'pa',num:true,mono:true},
      {label:'Approved first time',key:'appr',num:true},{label:'Denied',key:'den',num:true},
      {label:'Overturned on appeal',key:'ov',num:true},{label:'Fused after denial',key:'fz',num:true,mono:true},
      {label:'Median days to decision',key:'days',num:true,mono:true}],
    payRows.map(r=>({p:el('strong',{},r.p), n:String(r.n), pa:String(r.pa), appr:pctCellN(r.appr), den:pctCellN(r.den),
      ov:pctCellN(r.ov), fz:String(r.fz), days: r.days==null?'—':String(Math.round(r.days))})));
  const reasons = DENIAL_REASONS.map(x=>({label:x, value:denied.filter(c=>c.access.denialReason===x).length}))
    .filter(b=>b.value>0).sort((a,b)=>b.value-a.value);

  /* denied-and-fused against approved arthroplasty */
  const approvedMp = motion.filter(c=>c.access.priorAuth==='Approved' || c.access.outcome==='Proceeded after appeal');
  const cmp = [['Arthroplasty performed', approvedMp], ['Fused after denial', deniedFused]].map(([lab,g])=>{
    const o=g.map(outcomeOf); const d=o.map(x=>x.d1).filter(x=>x!=null);
    return {lab, n:g.length, mcid:share(o,'mcid1'), dm:d.length?mean(d):null, re:share(o,'reop')};
  });

  /* ---- setting of care ---- */
  const setRows = SETTINGS.map(s=>{
    const g=cs.filter(c=>c.periop.setting===s); if(!g.length) return null;
    const P=k=>({n:g.filter(c=>c.periop[k]).length, d:g.length});
    return {s, n:g.length, hrs:medianOf(g.map(c=>c.periop.dischargeHours)), same:P('sameDay'), ed:P('ed30'), r30:P('readmit30'), r90:P('readmit90')};
  }).filter(Boolean);
  const setTbl = tableEl([
      {label:'Setting',key:'s'},{label:'Patients',key:'n',num:true,mono:true},{label:'Median hours to discharge',key:'h',num:true,mono:true},
      {label:'Home the same day',key:'same',num:true},{label:'ED visit ≤ 30 days',key:'ed',num:true},
      {label:'Readmitted ≤ 30 days',key:'r30',num:true},{label:'Readmitted ≤ 90 days',key:'r90',num:true}],
    setRows.map(r=>({s:el('strong',{},r.s), n:String(r.n), h:r.hrs==null?'—':String(Math.round(r.hrs)),
      same:pctCellN(r.same), ed:pctCellN(r.ed), r30:pctCellN(r.r30), r90:pctCellN(r.r90)})));

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'The evidence payers and FDA ask for before they widen access: outcomes in patients outside today’s labeled indications, what insurers decide and why, and how patients do by setting of care.')),
    el('div',{class:'grid g4'},
      tile('Expanded indications', motion.length? pct(expanded.length,motion.length)+'%' : '—',
        `${expanded.length} of ${motion.length} motion-preservation patients`),
      tile('Prior authorization denied', needPA.length? pct(denied.length,needPA.length)+'%' : '—',
        `${denied.length} of ${needPA.length} requests`),
      tile('Denials overturned', denied.length? pct(overturned.length,denied.length)+'%' : '—',
        `${overturned.length} won on appeal`),
      tile('Home the same day', withSetting.length? pct(sameDay.length,withSetting.length)+'%' : '—',
        `${sameDay.length} of ${withSetting.length} with setting recorded`)),

    el('div',{class:'mt'}, card('Outcomes by indication',
      'Indications are compared with the general FDA labeling for each device class; device labels differ, so treat these as screening categories. A patient can carry more than one expanded indication. Groups under 10 patients are marked small.',
      indTbl, el('div',{class:'row',style:'margin-top:12px'}, indCsv()))),

    el('div',{class:'mt'}, card('Coverage by payer','Prior-authorization decisions, appeals and what happened to the patient.',
        payTbl, el('div',{class:'row',style:'margin-top:12px'},
          dlBtn('Coverage by payer','gsasg_coverage_by_payer.csv',
            ['Payer','Patients','Prior auth required','Approved first time','Denied','Overturned on appeal','Fused after denial','Median days to decision'],
            payRows.map(r=>[r.p,r.n,r.pa,r.appr.n,r.den.n,r.ov.n,r.fz,r.days==null?'':Math.round(r.days)]), cs.length)))),
    el('div',{class:'grid mt accgrid'},
      card('Why requests were denied', `${denied.length} denials`,
        reasons.length? barsH({bars:reasons.map(b=>({...b,unit:'Denials'})), labelW:230, width:520}) : el('div',{class:'empty'},'No denials recorded')),
      card('Patients fused after an arthroplasty denial',
      'These patients were planned for motion preservation and fused because the insurer declined. The insurer, rather than the surgeon, chose their treatment, which makes them an unusually clean comparison group.',
      tableEl([{label:'Group',key:'lab'},{label:'Patients',key:'n',num:true,mono:true},{label:'Reached MCID at 1 yr',key:'m',num:true},
               {label:'Mean improvement at 1 yr',key:'d',num:true,mono:true},{label:'Secondary surgery',key:'r',num:true}],
        cmp.map(r=>({lab:el('strong',{},r.lab), n:String(r.n), m:pctCellN(r.mcid), d:r.dm==null?'—':fmt(r.dm,1), r:pctCellN(r.re)}))),
      el('div',{class:'hint',style:'margin-top:10px'},'Unadjusted. Payer, age and region differ between the groups, so any paper needs matching or adjustment.'))),
    el('div',{class:'mt'}, card('Setting of care','Ambulatory surgery center, hospital outpatient or inpatient, with discharge timing and returns to hospital.',
      setTbl, el('div',{class:'row',style:'margin-top:12px'},
        dlBtn('Outcomes by setting','gsasg_setting_of_care.csv',
          ['Setting','Patients','Median hours to discharge','Same day','ED 30d','Readmit 30d','Readmit 90d'],
          setRows.map(r=>[r.s,r.n,r.hrs==null?'':Math.round(r.hrs),r.same.n,r.ed.n,r.r30.n,r.r90.n]), cs.length))))
  );
}

