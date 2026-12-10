/* ============================ CASES ============================ */
let caseFilter = {region:'all', family:'all', q:''};
function renderCases(){
  const fam = [['all','All constructs'],['adr','ADR'],['facet','Facet arthroplasty'],
               ['hybrid','Hybrid'],['dynamic','Dynamic'],['fusion','Fusion (comparator)']];
  const filtered = ()=>CASES.filter(c=>{
    if(caseFilter.region!=='all' && c.region!==caseFilter.region) return false;
    if(caseFilter.family!=='all' && c.construct.family!==caseFilter.family) return false;
    if(caseFilter.q){
      /* Every word typed must appear somewhere: name in either order, date of
         birth in either format, case ID, construct, surgeon or diagnosis. */
      const dob = c.dob? [c.dob.toISOString().slice(0,10), dateStr(c.dob)].join(' ') : '';
      const hay = [c.id, c.name, lastFirst(c.name), dob, c.construct.type, c.construct.signature,
        c.site, c.surgeon, c.dx].join(' ').toLowerCase();
      const words = caseFilter.q.toLowerCase().split(/[\s,]+/).filter(Boolean);
      if(!words.every(w=>hay.includes(w))) return false;
    }
    return true;
  });
  const body = el('div',{});
  const countEl = el('strong',{});
  /* Searching repaints the table only. Re-rendering the screen would rebuild
     the search box itself, dropping focus and closing the phone keyboard. */
  const draw = ()=>{
    const rows = filtered();
    countEl.textContent = `${rows.length} case${rows.length===1?'':'s'}`;
    body.innerHTML='';
    body.append(tableEl(
      [{label:'Patient',key:'pt'},{label:'Date of birth',key:'dob',mono:true},
       {label:'Case · surgery',key:'id'},{label:'Construct',key:'cx'},
       {label:'Levels',key:'rail'},{label:'Last X-ray',key:'lr',mono:true},
       {label:'ROM',key:'rom',num:true,mono:true},{label:'Last PROM',key:'lp',mono:true},
       {label:'Flags',key:'flags'}],
      rows.map(c=>{
        const lr=latestRadio(c), lp=latestProm(c);
        const rv = lr? romAt(c,lr.k) : null;
        const flags=[];
        if(c.construct.hybrid) flags.push(el('span',{class:'tag o'},'Hybrid'));
        if(c.ankylosed) flags.push(el('span',{class:'tag r'},'Ankylosed'));
        if(c.hoGrade>=3) flags.push(el('span',{class:'tag r'},'HO '+c.hoGrade));
        if(c.asd) flags.push(el('span',{class:'tag r'},'ASD'));
        if(c.reop) flags.push(el('span',{class:'tag r'},'Reop'));
        return {
          pt: el('strong',{style:'white-space:nowrap'}, lastFirst(c.name)),
          dob: c.dob? el('span',{style:'white-space:nowrap'},dateStr(c.dob)) : '—',
          id: el('div',{style:'white-space:nowrap;line-height:1.35'}, c.id,
                el('div',{style:'font-size:11.5px;color:var(--muted)'}, dateStr(c.date))),
          cx: el('span',{class:'tag '+(c.construct.hybrid?'o':c.construct.family==='fusion'?'':'b')}, c.construct.type),
          rail: railFor(c),
          lr: lr? TP[lr.k].label : '—',
          rom: rv==null? '—' : fmt(rv,1)+'°',
          lp: lp? TP[lp.k].label : '—',
          flags: flags.length? el('span',{class:'row',style:'gap:4px'},flags) : el('span',{class:'st mute'},'—'),
          __click:()=>openCase(c.id)
        };
      }), {empty:'No cases match these filters'}));
  };
  draw();

  const waiting = intakeVisibleQueue();
  return el('div',{},
    waiting.length ? el('div',{class:'card',style:'margin-bottom:14px'},
      el('div',{style:'font-weight:650;margin-bottom:4px'}, `Waiting for the operation details (${waiting.length})`),
      el('div',{class:'hint',style:'margin:0 0 6px'},'Added at the front desk. Open one to confirm the operation and save it to the registry.'),
      waiting.slice().reverse().map(it=>el('div',{class:'ikq'},
        el('div',{class:'who'}, el('b',{}, it.name? lastFirst(it.name) : 'Unnamed'),
          el('small',{}, [it.dob, it.region, it.doctorInCharge, it.surgeonConfirmed? 'operation confirmed' : 'operation not confirmed yet'].filter(Boolean).join(' · '))),
        el('button',{class:'btn sm',type:'button',onclick:()=>intakeStartEnroll(it.id)},'Check and save')))) : null,
    el('div',{class:'row',style:'margin-bottom:14px'},
      el('div',{class:'chips'}, [['all','All regions'],['Cervical','Cervical'],['Lumbar','Lumbar']].map(([v,l])=>
        el('button',{class:'chip',type:'button','aria-pressed':String(caseFilter.region===v),
          onclick:()=>{caseFilter.region=v;go('cases');}},l))),
      el('div',{class:'chips'}, fam.map(([v,l])=>
        el('button',{class:'chip',type:'button','aria-pressed':String(caseFilter.family===v),
          onclick:()=>{caseFilter.family=v;go('cases');}},l))),
      el('div',{class:'spacer'}),
      el('input',{class:'inp',style:'width:300px;max-width:100%',type:'search',
        placeholder:'Search name, date of birth or case ID…',value:caseFilter.q,
        oninput:e=>{caseFilter.q=e.target.value;draw();}})),
    card(null,null,
      el('div',{class:'row',style:'margin-bottom:10px'},
        countEl,
        el('span',{class:'hint',style:'margin:0'},'Click a row to open the case record'),
        el('div',{class:'spacer'}),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>{ draft=null; clearDraftLocal(); draft=newDraft('Cervical',false); go('new'); }},'Enroll by hand'),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>go('import')},'Import CSV'),
        el('button',{class:'btn sm',type:'button',onclick:()=>go('intake')},'Add patient')),
      body)
  );
}

/* --------------------------- case detail --------------------------- */
let openCaseId = null;
function openCase(id){ openCaseId=id; go('case'); }
function spineDiagram(c){
  const all = c.region==='Cervical'?CERV:LUMB;
  return el('div',{class:'spine'}, all.map(l=>{
    const tx = c.levels[l]? c.levels[l].tx : 'none';
    const adj = c.construct.adjacent.includes(l);
    return el('div',{class:'seg '+(tx&&tx!=='none'?tx:'')+(adj?' adjacent':''),
      title: tx&&tx!=='none'? `${l}: ${TX[tx].label}` : (adj? `${l}: adjacent segment at risk`:l)},
      l);
  }));
}
