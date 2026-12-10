/* ========================== DASHBOARD ========================== */
function renderDashboard(){
  const motionCases = CASES.filter(c=>c.construct.mobile>0 && !['fusion','decomp'].includes(c.construct.family));
  const preserved = CASES.reduce((s,c)=>s+c.construct.mobile,0);
  const sacrificed = CASES.reduce((s,c)=>s+c.construct.fused,0);
  const fu2 = fuRate('2y');
  const mob = motionCases.map(c=>{
    const lr=latestRadio(c); if(!lr) return null;
    return romAt(c,lr.k);
  }).filter(v=>v!=null);
  const stillMobile = mob.filter(v=>v>=MOBILE_THRESHOLD).length;
  const queue = dueNow();
  const hybridN = CASES.filter(c=>c.construct.hybrid).length;

  const romSeries = groupRomSeries();
  const fuGroups = ['3m','1y','2y','3y','5y','7y','10y'].map(k=>({label:TP[k].label,k}));
  const mpsrVals = fuGroups.map(g=>fuRate(g.k).rate);
  const mpsrNotes = fuGroups.map(g=>{const r=fuRate(g.k);return `${r.n}/${r.d}`;});

  return el('div',{},
    el('div',{class:'grid g4'},
      tile('Cases enrolled', String(CASES.length), `${SITES.length} site${SITES.length===1?'':'s'} · ${hybridN} hybrid constructs`),
      tile('Motion segments preserved', String(preserved), `${sacrificed} segments fused across the cohort`),
      tile('2-year PROM capture', `${fmt(fu2.rate,0)}<small>%</small>`,
        `${fu2.n} of ${fu2.d} eligible · target 80%`, fu2.rate>=80?'good':'bad'),
      tile('Still mobile at latest X-ray', `${pct(stillMobile,mob.length)}<small>%</small>`,
        `${stillMobile}/${mob.length} index levels ≥ ${MOBILE_THRESHOLD}° flexion-extension`),
    ),

    el('div',{class:'grid g4 mt'},
      (()=>{const L=linkageStats(); return tile('Checked against outside records',
        `${Math.round(100*L.linked/L.total)}<small>%</small>`,
        `of cases matched to claims and death records · ${L.outsideReops} reoperation${L.outsideReops===1?'':'s'} done at other hospitals`, L.outsideReops?'bad':'good');})(),
      (()=>{const oq=allQueries().filter(q=>q.status==='Open').length;
        return tile('Open data queries', String(oq),
          oq? 'Routed to the sites that own them':'Queue clear', oq?'bad':'good');})(),
      (()=>{const n=CASES.filter(c=>(c.aes||[]).length).length;
        return tile('Cases with adverse events', String(n), 'Graded and assessed for relatedness');})(),
      (()=>{const avg=Math.round(mean(CASES.map(c=>completeness(c).pct)));
        return tile('Mean record completeness', `${avg}<small>%</small>`,
          'Across every enrolled case', avg>=85?'good':'bad');})()),

    el('div',{class:'mt'},
      el('div',{class:'banner warn'},
        el('span',{html:ICON.alert}),
        el('div',{html:`<b>${queue.length} follow-up visits are inside their capture window right now.</b>
          Long-term follow-up is what gives an arthroplasty registry its value, so capture rate is tracked as a
          registry endpoint in its own right.`}),
        el('button',{class:'btn sec sm',type:'button',style:'margin-left:auto;flex:0 0 auto',onclick:()=>go('proms')},'Open queue'))),

    el('div',{class:'grid g21 mt'},
      card('Segmental range of motion over time','Mean flexion-extension in degrees at index levels, by construct. Hover for n at each timepoint.',
        legendNode(groupRomSeries()),
        tableToggle(
          lineChart({series:romSeries, xLabels:RADIO_TPS.map(k=>TP[k].label),
            yLabel:'degrees', valFmt:v=>fmt(v,1)}),
          ()=>tableEl(
            [{label:'Construct',key:'g'},...RADIO_TPS.map(k=>({label:TP[k].label,key:k,num:true,mono:true}))],
            romSeries.map((s,i)=>{
              const row={g:s.name};
              RADIO_TPS.forEach((k,j)=>row[k]= s.points[j].y==null?'—':fmt(s.points[j].y,1));
              return row;
            }))
        ),
        el('p',{class:'hint',style:'margin-top:10px'},
          'Range of motion rises to about 24 months and then declines. Whether that decline predicts adjacent segment disease is one of the questions this registry is designed to answer.')),

      card('Construct mix','Top constructs by volume.',
        barsH({bars:constructMix(), labelW:252, width:520, maxLabel:38}))
    ),

    el('div',{class:'grid g2 mt'},
      card('Follow-up capture by timepoint','Percentage of eligible cases with a completed PROM set at each timepoint. Target: 80%.',
        barsV({groups:fuGroups,
          series:[{name:'Captured',color:CSS('--s1'),values:mpsrVals,notes:mpsrNotes}],
          yLabel:'% captured', yMax:100, width:520, height:250})),
      card('Follow-up queue','Visits inside the capture window, most overdue first.',
        tableEl(
          [{label:'Case',key:'id'},{label:'Timepoint',key:'tp'},{label:'Days past target',key:'od',num:true,mono:true},{label:'Construct',key:'cx'}],
          queue.slice(0,7).map(q=>({
            id:q.c.id, tp:TP[q.tp.k].label, od:'+'+q.overdue,
            cx: el('span',{class:'tag'}, q.c.construct.region+' · '+(q.c.construct.hybrid?'hybrid':q.c.construct.family)),
            __click:()=>openCase(q.c.id)
          })), {empty:'Nothing due'}),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'btn sec sm',type:'button',onclick:()=>go('proms')},'Open follow-up engine')))),

    el('div',{class:'mt'},
      card('Recently enrolled','',
        tableEl(
          [{label:'Case',key:'id'},{label:'Date',key:'d'},{label:'Construct',key:'cx'},{label:'Levels',key:'rail'}],
          [...CASES].sort((a,b)=>b.date-a.date).slice(0,7).map(c=>({
            id:c.id, d:c.date.toISOString().slice(0,10),
            cx: el('span',{class:'tag '+(c.construct.hybrid?'o':'b')}, c.construct.type),
            rail: railFor(c),
            __click:()=>openCase(c.id)
          }))))
    )
  );
}

