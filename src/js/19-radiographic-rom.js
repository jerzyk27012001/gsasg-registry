/* ====================== RADIOGRAPHIC / ROM ====================== */
let radioCaseId=null, radioTp='2y';
function renderRadio(){
  const cases = CASES.filter(c=>c.construct.mobile>0);
  radioCaseId = radioCaseId && cases.some(c=>c.id===radioCaseId) ? radioCaseId : (openCaseId && cases.some(c=>c.id===openCaseId)? openCaseId : cases[0].id);
  const c = CASES.find(x=>x.id===radioCaseId);
  const mobileLevels = c.construct.indexLevels.filter(l=>TX[c.levels[l].tx].motion!==false);
  const form = el('div',{});

  /* registry-level distributions */
  const hoCases = CASES.filter(c=>c.region==='Cervical'&&c.construct.family!=='fusion');
  const hoDist = [0,1,2,3,4].map(g=>({label:'Grade '+g,
    value:hoCases.filter(x=>x.hoGrade===g).length, unit:'Cases',
    color: g>=3? CSS('--s2') : CSS('--s1')}));
  const asdSeries = [{name:'Cumulative ASD',color:CSS('--s1'),
    points: RADIO_TPS.map(k=>{
      const elig=CASES.filter(x=>TP[k].days<=x.daysSince && x.construct.family!=='decomp');
      if(elig.length<5) return {y:null,n:elig.length};
      const n=elig.filter(x=>x.asd && TP[x.asdTp||'10y'].days<=TP[k].days).length;
      return {y:100*n/elig.length, n:elig.length};
    })}];

  const drawForm = ()=>{
    form.innerHTML='';
    const existing = c.radio[radioTp];
    form.append(
      el('div',{class:'grid g2',style:'gap:12px'},
        el('label',{class:'f'}, el('span',{},'Case'),
          el('select',{class:'inp',onchange:e=>{radioCaseId=e.target.value;go('radio');}},
            cases.map(x=>el('option',{value:x.id,selected:x.id===radioCaseId?'selected':null},
              `${x.id} — ${x.construct.type}`)))),
        el('label',{class:'f'}, el('span',{},'Timepoint'),
          el('select',{class:'inp',onchange:e=>{radioTp=e.target.value;drawForm();}},
            RADIO_TPS.filter(k=>k!=='pre').map(k=>el('option',{value:k,selected:k===radioTp?'selected':null},
              TP[k].label + (c.radio[k]?' — captured':(TP[k].days<=c.daysSince?' — outstanding':' — not yet due'))))))),
      el('h4',{style:'margin:6px 0 9px;font-size:12.5px'},'Segmental flexion-extension (degrees)'),
      el('div',{class:'grid',style:`grid-template-columns:repeat(${Math.min(4,Math.max(mobileLevels.length,1))},1fr);gap:10px`},
        mobileLevels.map(l=>el('label',{class:'f'},
          el('span',{},l+' — '+TX[c.levels[l].tx].short),
          el('input',{class:'inp',type:'number',step:'0.1',
            value: existing && existing.rom[l]!=null? existing.rom[l] : '',
            placeholder:'0.0'})))),
      el('div',{class:'grid g3',style:'gap:12px'},
        c.region==='Cervical'? el('label',{class:'f'}, el('span',{},'Heterotopic ossification — McAfee grade'),
          el('select',{class:'inp'}, [0,1,2,3,4].map(g=>
            el('option',{value:g,selected:existing&&existing.ho===g?'selected':null},
              `Grade ${g}${g===0?' — none':g>=3?' — motion restricting':''}`)))) : el('label',{class:'f'},
          el('span',{},'Facet / disc degeneration — Pfirrmann'),
          el('select',{class:'inp'},[1,2,3,4,5].map(g=>el('option',{value:g},'Grade '+g)))),
        el('label',{class:'f'}, el('span',{},'Adjacent segment degeneration'),
          el('select',{class:'inp'},
            ['None','Radiographic only','Symptomatic (ASD)'].map(o=>
              el('option',{value:o,selected:existing&&existing.asd&&o==='Symptomatic (ASD)'?'selected':null},o)))),
        el('label',{class:'f'}, el('span',{},'Device status'),
          el('select',{class:'inp'},
            ['Well seated','Subsidence','Migration','Screw loosening','Polyethylene wear','Device fracture'].map(o=>
              el('option',{value:o,selected:existing&&((existing.migration&&o==='Migration')||(existing.subsidence&&o==='Subsidence'))?'selected':null},o))))),
      el('div',{class:'row'},
        el('button',{class:'btn',type:'button',onclick:()=>toast('Radiographic timepoint saved (prototype — not persisted)')},'Save timepoint'),
        el('button',{class:'btn sec',type:'button',onclick:()=>openCase(c.id)},'Open case record'),
        el('div',{class:'spacer'}),
        existing? el('span',{class:'st good',html:ICON.check+'<span>Already captured at this timepoint</span>'})
                : el('span',{class:'st warn',html:ICON.clock+'<span>Outstanding</span>'}))
    );
  };
  drawForm();

  return el('div',{},
    el('div',{class:'sect'},
      el('h2',{},'Radiographic surveillance'),
      el('p',{},'Segmental motion, ossification, adjacent-level degeneration and device integrity on a 10-year schedule. This module is the reason the registry exists: no general spine registry captures any of it.')),
    card(null,null,form),
    el('div',{class:'grid g2 mt'},
      card('Heterotopic ossification distribution','Cervical motion-preservation cases, highest grade recorded. Grades III–IV are motion restricting.',
        barsH({bars:hoDist, labelW:88, width:460}),
        el('div',{class:'legend',style:'margin-top:10px;font-size:11.5px'},
          el('span',{}, el('b',{style:`background:${CSS('--s1')}`}),'Grade 0–II'),
          el('span',{}, el('b',{style:`background:${CSS('--s2')}`}),'Grade III–IV (motion restricting)'))),
      card('Cumulative adjacent segment disease','Percentage of eligible cases with symptomatic ASD recorded by each timepoint.',
        lineChart({series:asdSeries, xLabels:RADIO_TPS.map(k=>TP[k].label),
          yLabel:'% of cases', height:210, valFmt:v=>fmt(v,0)+'%'}))),
    corCohortCard()
  );
}

/* Quality of motion as a registry endpoint, not a per-patient curiosity. */
function corCohortCard(){
  const K = corCohort();
  /* a device with no still-mobile levels has no denominator, so no bar */
  const names = Object.keys(K.byTx).filter(n=>K.byTx[n].n-K.byTx[n].none>0)
    .sort((a,b)=>K.byTx[b].n-K.byTx[a].n);
  const bars = names.map(n=>{
    const b=K.byTx[n], meas=b.n-b.none;
    return {label:`${n} (n=${meas})`, value: meas? 100*b.disp/meas : 0, unit:'% of measurable levels',
            color: CSS('--s1')};
  });
  const tbl = el('table',{class:'tbl'});
  tbl.append(el('thead',{}, el('tr',{},
    el('th',{},'Axis at the treated level'), el('th',{class:'num'},'Cases'),
    el('th',{class:'num'},'\u0394 PROM'), el('th',{class:'num'},'MCID'))));
  const rows=[['Physiological',K.phys,'s1'],['Displaced',K.disp,'s2'],
              ['No measurable axis (<3\u00b0)',K.none,'s4']];
  const tb=el('tbody',{});
  rows.forEach(([lab,st,c])=>{
    tb.append(el('tr',{},
      el('td',{}, el('b',{style:`display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:7px;background:${CSS('--'+c)}`}), lab),
      el('td',{class:'num'}, String(st.n)),
      el('td',{class:'num'}, st.d==null?'\u2014':fmt(st.d,1)),
      el('td',{class:'num'}, st.mcid==null?'\u2014':fmt(st.mcid,0)+'%')));
  });
  tbl.append(tb);
  return el('div',{class:'grid g2 mt'},
    card('Displaced axis of rotation, by device',
      'Share of still-mobile treated levels whose instantaneous axis falls outside the normative envelope for that level. Levels below the 3\u00b0 computability floor are excluded from the denominator and counted separately.',
      barsH({bars, labelW:132, width:460, scaleMax:100, valFmt:v=>fmt(v,0)+'%'}),
      el('p',{class:'note',style:'margin-top:10px'},
        'Range of motion says a level still moves. The axis says whether it moves the way a disc moves. A construct can hold 8\u00b0 and still track badly \u2014 that is the mechanism behind facet pain and late ossification, and it is invisible to every registry that records degrees alone.')),
    card('Axis quality against patient-reported outcome',
      'Cases grouped by the worst axis among their treated mobile levels, against change in the region-specific primary PROM from baseline to latest capture.',
      el('div',{class:'tscroll'}, tbl),
      el('p',{class:'note',style:'margin-top:10px'},
        'Points of improvement on NDI (cervical) or ODI (lumbar), baseline to latest capture; MCID is the share clearing 15 and 12.8 points respectively. Note the ordering the design can detect: a level that still moves but moves off-axis does worse than one that has stiffened into a de facto fusion. Synthetic data \u2014 these are the contrasts the registry would estimate, not findings.')));
}

