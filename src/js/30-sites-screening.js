/* ===================== SITES & SCREENING ===================== */
function renderSites(){
  const st=siteStats();
  const L=linkageStats();
  const sc=SCREENING;
  const enrolled=CASES.length;
  const funnel=[
    ['Screened', sc.screened],
    ['Eligible', sc.screened-sc.ineligible],
    ['Approached', sc.screened-sc.ineligible-sc.eligibleNotApproached],
    ['Consented', sc.screened-sc.ineligible-sc.eligibleNotApproached-sc.declined],
    ['Enrolled', enrolled],
  ];
  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'Sites contribute data when they get something back. This is also where selection bias becomes measurable instead of assumed.')),

    el('div',{class:'grid g4'},
      tile('Participating sites', String(SITES.length), 'Coordinating center plus '+(SITES.length-1)),
      tile('Linked to outside records', `${Math.round(100*L.linked/L.total)}<small>%</small>`,
        `${L.linked} of ${L.total} cases`),
      tile('Reoperations found only by linkage', `${L.sharePct}<small>%</small>`,
        `${L.outsideReops} of ${L.inHouseReops+L.outsideReops} total`, L.sharePct>0?'bad':'good'),
      tile('Screened to enrolled', `${Math.round(100*enrolled/sc.screened)}<small>%</small>`,
        `${enrolled} of ${sc.screened} screened`)),

    el('div',{class:'mt'},
      card('Site scorecard','What each site sees about itself. Outcome columns are unadjusted here — in production they are risk-adjusted before any site sees another site’s numbers.',
        tableEl([{label:'Site',key:'s'},{label:'Cases',key:'n',num:true,mono:true},
                 {label:'2-yr capture',key:'c2',num:true,mono:true},{label:'5-yr capture',key:'c5',num:true,mono:true},
                 {label:'Linked',key:'lk',num:true,mono:true},{label:'Open queries',key:'q',num:true,mono:true},
                 {label:'Queries/case',key:'qp',num:true,mono:true},{label:'Mean Δ PROM',key:'d',num:true,mono:true}],
          st.map(x=>({
            s: el('strong',{},x.site),
            n: x.n,
            c2: x.cap2==null?'—':el('span',{class:'st '+(x.cap2>=75?'good':x.cap2>=60?'warn':'crit')},x.cap2+'%'),
            c5: x.cap5==null?'—':el('span',{class:'st '+(x.cap5>=70?'good':x.cap5>=55?'warn':'crit')},x.cap5+'%'),
            lk: x.linkPct+'%',
            q: x.openQ,
            qp: x.qPer,
            d: x.dPrim==null?'—':fmt(x.dPrim,1)}))))),

    el('div',{class:'grid g21 mt'},
      card('Enrollment funnel','CONSORT-style accounting. Reviewers ask for it, and without it selection bias cannot be quantified.',
        barsH({bars:funnel.map(([label,value])=>({label,value,unit:'Patients'})),
          labelW:120, width:520}),
        el('div',{class:'hint',style:'margin-top:10px'},
          `${sc.declined} declined · ${sc.eligibleNotApproached} eligible but not approached · ${sc.ineligible} ineligible`)),
      card('Reasons for ineligibility','',
        barsH({bars:sc.reasons.map(([label,value])=>({label,value,unit:'Patients'})),
          labelW:210, width:460, maxLabel:34}))),

    el('div',{class:'mt'},
      card('Why linkage matters','',
        el('div',{class:'banner warn'},
          el('span',{html:ICON.alert}),
          el('div',{html:`<b>${L.outsideReops} reoperations in this cohort happened somewhere the registry cannot see</b> —
            an out-of-network hospital, another health system, an ambulatory surgery center. They are ${L.sharePct}% of all
            reoperations recorded. A registry without external linkage would have counted them as none, and every
            survivorship curve built on it would be wrong in the direction that flatters whichever arm retained patients better.
            That is the specific flaw that has undermined earlier arthroplasty-versus-fusion comparisons.`}))))
  );
}

