/* ============================ COHORT ============================ */
let cq = {region:'all', family:'all', device:'all', minFu:'2y'};
function renderCohort(){
  const devices = [...new Set(CASES.flatMap(c=>c.construct.devices))].sort();
  const sel = CASES.filter(c=>{
    if(cq.region!=='all'&&c.region!==cq.region) return false;
    if(cq.family!=='all'&&c.construct.family!==cq.family) return false;
    if(cq.device!=='all'&&!c.construct.devices.includes(cq.device)) return false;
    if(cq.minFu!=='any'&&c.daysSince<TP[cq.minFu].days) return false;
    return true;
  });

  const withProm = sel.filter(c=>c.proms.pre && latestProm(c));
  const dPrimary = mean(withProm.map(c=>c.proms.pre.primary - latestProm(c).v.primary));
  const mcid = withProm.filter(c=>{
    const d=c.proms.pre.primary-latestProm(c).v.primary;
    return d>= MCID(c);
  }).length;
  const romCases = sel.filter(c=>c.construct.mobile>0).map(c=>{
    const lr=latestRadio(c); return lr? romAt(c,lr.k):null;}).filter(v=>v!=null);
  const stillMobile = romCases.filter(v=>v>=MOBILE_THRESHOLD).length;
  const hoHigh = sel.filter(c=>c.region==='Cervical'&&c.hoGrade>=3).length;
  const asdN = sel.filter(c=>c.asd).length;
  const reopN = sel.filter(c=>c.reop).length;
  const satN = withProm.filter(c=>latestProm(c).v.satisfied).length;

  const endpoints = [
    ['n in cohort', String(sel.length), 'Cases matching filters'],
    ['Mean improvement in '+(cq.region==='Lumbar'?'ODI':cq.region==='Cervical'?'NDI':'ODI / NDI'),
      dPrimary==null?'—':fmt(dPrimary,1)+' pts', 'Baseline minus latest available'],
    ['Reached MCID', withProm.length? `${pct(mcid,withProm.length)}% (${mcid}/${withProm.length})`:'—',
      'NDI \u2265 15 pts, ODI \u2265 12.8 pts'],
    ['Motion retained at latest X-ray', romCases.length? `${pct(stillMobile,romCases.length)}% (${stillMobile}/${romCases.length})`:'—',
      `Index level ≥ ${MOBILE_THRESHOLD}° flexion-extension`],
    ['Mean ROM at latest X-ray', romCases.length? fmt(mean(romCases),1)+'°':'—','Mobile index levels only'],
    ['Motion-restricting HO (III–IV)', `${hoHigh}`, 'Cervical cases only'],
    ['Symptomatic adjacent segment disease', sel.length? `${pct(asdN,sel.length)}% (${asdN})`:'—','Any timepoint'],
    ['Secondary surgical intervention', sel.length? `${pct(reopN,sel.length)}% (${reopN})`:'—','Revision, removal or supplemental fixation'],
    ['Satisfied at latest follow-up', withProm.length? `${pct(satN,withProm.length)}%`:'—','Would undergo again'],
  ];

  /* comparator: motion-preserving vs fusion arm within the same filter */
  const arms = [
    {name:'Motion preserving', color:CSS('--s1'), test:c=>c.construct.mobile>0&&!['fusion','decomp'].includes(c.construct.family)},
    {name:'Fusion comparator', color:CSS('--s2'), test:c=>c.construct.family==='fusion'},
  ];
  const cmpGroups=[{label:'Mean Δ primary PROM'},{label:'% reached MCID'},{label:'% reoperation'},{label:'% ASD'}];
  const armVals = arms.map(a=>{
    const s=sel.filter(a.test), wp=s.filter(c=>c.proms.pre&&latestProm(c));
    const d=mean(wp.map(c=>c.proms.pre.primary-latestProm(c).v.primary));
    const m=wp.filter(c=>(c.proms.pre.primary-latestProm(c).v.primary)>=MCID(c)).length;
    return {name:a.name,color:a.color,
      values:[d==null?null:d, wp.length?100*m/wp.length:null,
              s.length?100*s.filter(c=>c.reop).length/s.length:null,
              s.length?100*s.filter(c=>c.asd).length/s.length:null],
      notes:[`n=${wp.length}`,`n=${wp.length}`,`n=${s.length}`,`n=${s.length}`]};
  });

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'The sponsor- and investigator-facing view. Slice by construct, device or follow-up maturity and read the endpoints that matter for coverage decisions and post-approval commitments.')),

    card('Filters',null,
      el('div',{class:'grid g4',style:'gap:12px'},
        el('label',{class:'f'}, el('span',{},'Region'),
          el('select',{class:'inp',onchange:e=>{cq.region=e.target.value;go('cohort');}},
            [['all','All'],['Cervical','Cervical'],['Lumbar','Lumbar']].map(([v,l])=>
              el('option',{value:v,selected:cq.region===v?'selected':null},l)))),
        el('label',{class:'f'}, el('span',{},'Construct family'),
          el('select',{class:'inp',onchange:e=>{cq.family=e.target.value;go('cohort');}},
            [['all','All'],['adr','ADR only'],['facet','Facet arthroplasty'],['hybrid','Hybrid'],
             ['multi_arthro','Combined arthroplasty'],['dynamic','Dynamic'],['fusion','Fusion comparator']].map(([v,l])=>
              el('option',{value:v,selected:cq.family===v?'selected':null},l)))),
        el('label',{class:'f'}, el('span',{},'Device'),
          el('select',{class:'inp',onchange:e=>{cq.device=e.target.value;go('cohort');}},
            [el('option',{value:'all',selected:cq.device==='all'?'selected':null},'Any device'),
             ...devices.map(d=>el('option',{value:d,selected:cq.device===d?'selected':null},d))])),
        el('label',{class:'f'}, el('span',{},'Minimum follow-up'),
          el('select',{class:'inp',onchange:e=>{cq.minFu=e.target.value;go('cohort');}},
            [['any','Any'],['1y','1 year'],['2y','2 years'],['3y','3 years'],['5y','5 years'],['7y','7 years']].map(([v,l])=>
              el('option',{value:v,selected:cq.minFu===v?'selected':null},l))))),
      el('div',{class:'row'},
        el('span',{class:'tag b'},`${sel.length} cases selected`),
        el('span',{class:'hint',style:'margin:0'},'Minimum follow-up filters on time since surgery, not on data captured — so the denominator stays honest.'),
        el('div',{class:'spacer'}),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>toast('Export queued — CSV + data dictionary (prototype)')},'Export cohort'))),

    el('div',{class:'grid g21 mt'},
      card('Endpoints',null,
        tableEl([{label:'Endpoint',key:'e'},{label:'Value',key:'v',num:true},{label:'Definition',key:'d'}],
          endpoints.map(([e,v,d])=>({e:el('strong',{},e),v,d:el('span',{class:'hint',style:'margin:0'},d)})))),
      card('Construct mix in this cohort',null,
        barsH({bars:(()=>{const m=new Map();
          for(const c of sel) m.set(c.construct.type,(m.get(c.construct.type)||0)+1);
          return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([label,value])=>({label,value}));
        })(), labelW:248, width:520, maxLabel:38}))),

    el('div',{class:'mt'},
      card('Motion preserving vs fusion comparator','Within the current filter. Separate charts rather than a second axis — the units differ.',
        legendNode(armVals),
        el('div',{class:'grid',style:'grid-template-columns:0.62fr 1fr;gap:20px'},
          el('div',{},
            el('div',{class:'hint',style:'margin:0 0 6px'},'Mean improvement in primary PROM (points)'),
            barsV({groups:[{label:'Mean Δ ODI / NDI'}],
              series:armVals.map(a=>({name:a.name,color:a.color,values:[a.values[0]],notes:[a.notes[0]]})),
              yMax:Math.max(30,Math.ceil((Math.max(...armVals.map(a=>a.values[0]||0))+6))),
              height:210, width:300, valFmt:v=>fmt(v,0)})),
          el('div',{},
            el('div',{class:'hint',style:'margin:0 0 6px'},'Rates (%)'),
            barsV({groups:[{label:'MCID'},{label:'Reoperation'},{label:'ASD'}],
              series:armVals.map(a=>({name:a.name,color:a.color,values:a.values.slice(1),notes:a.notes.slice(1)})),
              yMax:100, height:210, width:470}))),
        el('p',{class:'hint',style:'margin-top:12px'},
          'With a real multi-site cohort this is the screen that answers the question the field has never answered at scale: does preserved segmental motion actually protect the adjacent segment, and in which constructs?')))
  );
}

