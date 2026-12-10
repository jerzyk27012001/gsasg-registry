/* ======================= modal + add forms ======================= */
let modalEl=null;
function escClose(e){ if(e.key==='Escape') closeModal(); }
function closeModal(){ if(modalEl){ modalEl.remove(); modalEl=null;
  document.removeEventListener('keydown',escClose); } }
function openModal({title, sub, build, saveLabel, onSave}){
  closeModal();
  const form = build();
  const ov = el('div',{class:'ovl',onclick:e=>{ if(e.target===ov) closeModal(); }},
    el('div',{class:'mdl',role:'dialog','aria-label':title},
      el('header',{},
        el('div',{}, el('h3',{},title), sub? el('p',{},sub):null),
        el('button',{class:'xbtn',type:'button','aria-label':'Close',onclick:closeModal},'×')),
      el('div',{class:'mbody'}, form.node),
      el('footer',{},
        el('span',{class:'hint',style:'margin:0'},'Prototype — saved to this session only'),
        el('div',{class:'spacer'}),
        el('button',{class:'btn sec',type:'button',onclick:closeModal},'Cancel'),
        el('button',{class:'btn',type:'button',onclick:()=>{
          const v=form.get(); closeModal(); if(onSave) onSave(v);
        }}, saveLabel||'Save'))));
  document.body.append(ov);
  modalEl=ov;
  document.addEventListener('keydown',escClose);
}
/* small bound-field helpers for modal forms */
function mField(label, state, key, opts={}){
  return el('label',{class:'f'},
    el('span',{}, label, opts.calc? el('span',{class:'calc'},'calc'):null),
    el('input',{class:'inp',type:opts.type||'text',step:opts.step||null,
      min:opts.min!=null?opts.min:null, max:opts.max!=null?opts.max:null,
      placeholder:opts.ph||'', value:state[key]??'',
      oninput:e=>{ state[key]=e.target.value; if(opts.onInput) opts.onInput(); }}),
    opts.hint? el('div',{class:'hint'},opts.hint):null);
}
function mSelect(label, state, key, options, opts={}){
  return el('label',{class:'f'},
    el('span',{},label),
    el('select',{class:'inp',onchange:e=>{ state[key]=e.target.value; if(opts.onChange) opts.onChange(); }},
      [opts.blank===false? null : el('option',{value:''},'— select'),
       ...options.map(o=>{
         const v = Array.isArray(o)? o[0] : o;
         const lab = Array.isArray(o)? o[0] : o;
         return el('option',{value:v,selected:state[key]===v?'selected':null},lab);
       })].filter(Boolean)),
    opts.hint? el('div',{class:'hint'},opts.hint):null);
}
function mArea(label, state, key, ph){
  return el('label',{class:'f'},
    el('span',{},label),
    el('textarea',{class:'inp',rows:'3',placeholder:ph||'',
      oninput:e=>state[key]=e.target.value}, state[key]||''));
}
function uploadBox(state, key, note){
  const box = el('div',{class:'drop'},
    el('div',{}, note||'Attach imaging — DICOM, JPEG or PDF'),
    el('input',{type:'file',onchange:e=>{
      const f=e.target.files && e.target.files[0];
      state[key]= f? f.name : null;
      lbl.textContent = f? 'Attached: '+f.name : '';
    }}));
  const lbl = el('div',{class:'hint',style:'margin-top:7px;text-align:center'},'');
  box.append(lbl);
  return box;
}

/* Entry-time validation. Hard rules block the save; soft rules warn and are
   recorded as a query rather than silently accepted. */
function validateVisit(c, st){
  const P=[], W=[];
  const num=v=>v===''||v==null? null : Number(v);
  const rng=(v,lo,hi,label)=>{ const n=num(v); if(n==null) return;
    if(Number.isNaN(n) || n<lo || n>hi) P.push(`${label} must be between ${lo} and ${hi}`); };
  rng(st.primary,0,100, c.region==='Cervical'?'NDI':'ODI');
  rng(st.axial,0,10,'NRS '+(c.region==='Cervical'?'neck':'back'));
  rng(st.limb,0,10,'NRS '+(c.region==='Cervical'?'arm':'leg'));
  rng(st.eq5d,-0.59,1,'EQ-5D-5L index');
  if(st.imaging==='Yes'){
    Object.entries(st.rom||{}).forEach(([l,v])=>{
      const n=num(v); if(n==null) return;
      if(Number.isNaN(n) || n<0 || n>25) P.push(`Segmental ROM at ${l} must be between 0 and 25°`);
      const tx = c.levels[l]? c.levels[l].tx : null;
      if(tx && TX[tx] && TX[tx].motion===false && n>0)
        P.push(`${l} is recorded as fused — it cannot carry ${n}° of motion`);
    });
    if(!Object.values(st.rom||{}).some(v=>v!==''))
      W.push('Imaging marked as performed but no segmental angles entered');
  }
  if(st.tp){
    const t=TIMEPOINTS.find(x=>st.tp.startsWith(x.label));
    if(t){
      const over=c.daysSince - t.days;
      if(over > (DUE_WINDOW[t.k]||60))
        W.push(`${t.label} is past its capture window — it will be saved and flagged, not counted as on-time`);
      if(t.days>c.daysSince) W.push(`${t.label} is not due yet for this patient`);
    }
    if(st.primary==='') W.push('A registry timepoint was chosen but no PROM score entered');
  }
  return {problems:P, warnings:W};
}

/* ---------------------- add visit ---------------------- */
function addVisitForm(c){
  const st = {type:VISIT_TYPES[0], date:new Date().toISOString().slice(0,10), tp:'',
    primary:'', axial:'', limb:'', eq5d:'', satisfied:'', work:'', imaging:'No',
    modality:'X-ray — flexion/extension', ho:'', asd:'None', device:'Well seated',
    file:null, notes:'', rom:{}};
  const levels = [...c.construct.indexLevels, ...c.construct.adjacent];
  const due = TIMEPOINTS.filter(t=>t.k!=='pre').map(t=>{
    const s=fuStatus(c,t.k);
    return [t.k, `${t.label} — ${s==='captured'?'captured':s==='due'?'DUE NOW':s==='missed'?'missed':'not yet due'}`];
  });
  const imagingBlock = el('div',{});
  const vPanel = el('div',{});
  const drawV = ()=>{
    vPanel.innerHTML='';
    const {problems,warnings}=validateVisit(c,st);
    if(!problems.length && !warnings.length) return;
    problems.forEach(p=>vPanel.append(el('div',{class:'banner warn',style:'margin-bottom:8px'},
      el('span',{html:ICON.alert}), el('div',{html:'<b>Blocked:</b> '+esc(p)}))));
    warnings.forEach(w=>vPanel.append(el('div',{class:'banner',style:'margin-bottom:8px'},
      el('span',{html:ICON.info}), el('div',{html:esc(w)}))));
  };
  const drawImaging = ()=>{
    imagingBlock.innerHTML='';
    if(st.imaging!=='Yes') return;
    imagingBlock.append(
      el('div',{class:'subcard'},
        el('h5',{},'Radiographic capture at this visit'),
        el('div',{class:'fgrid c2'},
          mSelect('Modality',st,'modality',TEST_TYPES.filter(t=>t[2]==='imaging').map(t=>t[0]),{blank:false}),
          mSelect('Device status',st,'device',
            ['Well seated','Subsidence','Migration','Screw loosening','Polyethylene wear','Device fracture'],{blank:false})),
        el('div',{class:'hint',style:'margin:4px 0 9px'},'Segmental flexion-extension, degrees — index levels and the adjacent levels under surveillance.'),
        el('div',{class:'fgrid c4'},
          levels.map(l=>el('label',{class:'f'},
            el('span',{}, l + (c.construct.adjacent.includes(l)?' (adj)':'')),
            el('input',{class:'inp',type:'number',step:'0.1',placeholder:'0.0',
              oninput:e=>{st.rom[l]=e.target.value; drawV();}})))),
        el('div',{class:'fgrid c2'},
          mSelect('Heterotopic ossification (McAfee)',st,'ho',['0','1','2','3','4']),
          mSelect('Adjacent segment',st,'asd',['None','Radiographic only','Symptomatic (ASD)'],{blank:false})),
        uploadBox(st,'file','Attach the study — DICOM preferred, JPEG or PDF accepted'),
        el('div',{class:'hint',style:'margin-top:8px'},'Phase 1 stores the file against the study. Automated landmarking and ROM computation arrive in a later phase, validated against central reads first.')));
  };
  drawImaging(); drawV();

  const node = el('div',{},
    el('div',{class:'subcard'},
      el('h5',{},'Visit'),
      el('div',{class:'fgrid c3'},
        mSelect('Visit type',st,'type',VISIT_TYPES,{blank:false}),
        mField('Date',st,'date',{type:'date'}),
        mSelect('Registry timepoint',st,'tp',due.map(d=>d[1]),
          {hint:'Leave blank for an unscheduled visit',onChange:drawV}))),
    el('div',{class:'subcard'},
      el('h5',{},'Patient-reported outcomes'),
      el('div',{class:'fgrid c3'},
        mField((c.region==='Cervical'?'NDI':'ODI')+' (0–100)',st,'primary',{type:'number',min:0,max:100,onInput:drawV}),
        mField('NRS '+(c.region==='Cervical'?'neck':'back')+' (0–10)',st,'axial',{type:'number',min:0,max:10,step:'0.5',onInput:drawV}),
        mField('NRS '+(c.region==='Cervical'?'arm':'leg')+' (0–10)',st,'limb',{type:'number',min:0,max:10,step:'0.5',onInput:drawV})),
      el('div',{class:'fgrid c3'},
        mField('EQ-5D-5L index',st,'eq5d',{type:'number',step:'0.01',ph:'-0.59–1.00',onInput:drawV}),
        mSelect('Satisfied with result',st,'satisfied',['Very satisfied','Satisfied','Neutral','Dissatisfied']),
        mSelect('Work status',st,'work',['Original job','Modified duties','Not working','Retired','Student']))),
    outsideCareBlock(st),
    el('div',{class:'subcard'},
      el('h5',{},'Imaging performed at this visit?'),
      el('div',{class:'fgrid c2'},
        mSelect('Imaging performed',st,'imaging',['No','Yes'],{blank:false,onChange:drawImaging}),
        el('div',{}))),
    imagingBlock,
    vPanel,
    mArea('Clinical notes',st,'notes','Examination findings, new symptoms, plan…'));

  return {node, get:()=>({...st, _levels:levels})};
}

/* ---------------------- add surgery ---------------------- */
function addSurgeryForm(c){
  const st = {region:c.region, date:new Date().toISOString().slice(0,10),
    kind:'Revision / secondary intervention',
    indication:'', approach:'', orTime:'', ebl:'', los:'', complications:'', notes:'',
    levels:Object.fromEntries(levelsFor(c.region).map(l=>[l,{tx:'none',device:'',udi:''}]))};
  const builder = el('div',{});
  const readout = el('div',{});
  const draw = ()=>{
    builder.innerHTML=''; readout.innerHTML='';
    const region = st.region, all = levelsFor(region);
    const cls = classify(st.levels);
    builder.append(
      el('div',{class:'row',style:'margin-bottom:11px'},
        el('span',{class:'hint',style:'margin:0'},'Region'),
        el('div',{class:'chips'}, REGIONS.map(r=>
          el('button',{class:'chip',type:'button','aria-pressed':String(region===r),
            onclick:()=>{ st.region=r;
              st.levels=Object.fromEntries(levelsFor(r).map(l=>[l,{tx:'none',device:'',udi:''}]));
              draw(); }}, r))),
        el('div',{class:'spacer'}),
        region!==c.region? el('span',{class:'tag o'},'Different region from the index operation') : null),
      el('div',{class:'levels'},
        el('div',{class:'lvhead'}, el('div',{},'Level'), el('div',{},'Treatment'),
          el('div',{},'Device'), el('div',{},'UDI'), el('div',{})),
        all.map(l=>{
          const L=st.levels[l], devs=deviceList(L.tx,region), active=L.tx!=='none';
          return el('div',{class:'lvrow'+(active?' active':'')+(L.tx==='fusion'?' fuse':'')},
            el('div',{class:'lv'},l),
            el('select',{onchange:e=>{L.tx=e.target.value;L.device='';L.udi='';draw();}},
              TX_ORDER.map(k=>el('option',{value:k,selected:L.tx===k?'selected':null},TX[k].label))),
            devs.length? el('select',{onchange:e=>{L.device=e.target.value;draw();}},
                [el('option',{value:''},'— select device'),
                 ...devs.map(([n,m])=>el('option',{value:n,selected:L.device===n?'selected':null},`${n} (${m})`))])
              : el('span',{class:'hint',style:'margin:0'}, active?'No implant':''),
            devs.length && L.device? el('input',{placeholder:'UDI',value:L.udi,oninput:e=>L.udi=e.target.value})
              : el('span',{}),
            el('div',{class:'dot'}));
        })));
    readout.append(
      el('div',{class:'readout'},
        el('div',{class:'k'},'Derived construct'),
        el('div',{class:'cls'},cls.type),
        el('div',{class:'sig'},cls.signature),
        el('div',{class:'mini'},
          el('div',{}, el('div',{class:'mv'},cls.mobile), el('div',{class:'ml'},'preserved')),
          el('div',{}, el('div',{class:'mv'},cls.fused), el('div',{class:'ml'},'fused')),
          el('div',{}, el('div',{class:'mv'},cls.adjacent.length), el('div',{class:'ml'},'adjacent at risk')))));
  };
  draw();
  const node = el('div',{},
    el('div',{class:'subcard'},
      el('h5',{},'Procedure'),
      el('div',{class:'fgrid c3'},
        mField('Date',st,'date',{type:'date'}),
        mSelect('Type',st,'kind',['Index procedure','Revision / secondary intervention',
          'Adjacent-level surgery','Implant removal','Supplemental fixation'],{blank:false}),
        mSelect('Approach',st,'approach',['Anterior','Posterior','Lateral','Combined 360°','Endoscopic'])),
      mField('Indication',st,'indication',{ph:'e.g. symptomatic adjacent segment disease at C4-C5'})),
    el('div',{class:'subcard'},
      el('h5',{},'Construct'),
      builder, readout),
    el('div',{class:'subcard'},
      el('h5',{},'Operative detail'),
      el('div',{class:'fgrid c3'},
        mField('Operative time (min)',st,'orTime',{type:'number'}),
        mField('Estimated blood loss (mL)',st,'ebl',{type:'number'}),
        mField('Length of stay (days)',st,'los',{type:'number',step:'0.5'})),
      mField('Complications',st,'complications',{ph:'None, or describe'})),
    mArea('Notes',st,'notes'));
  return {node, get:()=>({...st})};
}

/* ---------------------- add test ---------------------- */
function addTestForm(c){
  const st = {type:'', date:new Date().toISOString().slice(0,10), orderedBy:c.surgeon,
    facility:'', findings:'', file:null,
    tscore:'', hounsfield:'', pfirrmann:'', modic:'', crp:'', concordant:'', emg:''};
  const extra = el('div',{});
  const drawExtra = ()=>{
    extra.innerHTML='';
    const t = TEST_TYPES.find(x=>x[0]===st.type);
    if(!t) return;
    const cat = t[2];
    const blocks = [];
    if(st.type==='DEXA') blocks.push(el('div',{class:'fgrid c2'},
      mField('T-score (lowest site)',st,'tscore',{type:'number',step:'0.1',ph:'-2.5'}),
      mField('Site',st,'facility',{ph:'Femoral neck / L1-L4'})));
    if(st.type==='CT'||st.type==='CT myelogram') blocks.push(
      mField('Vertebral Hounsfield units',st,'hounsfield',{type:'number',
        hint:'A practical surrogate for bone quality when no DEXA exists.'}));
    if(st.type.startsWith('MRI')) blocks.push(el('div',{class:'fgrid c2'},
      mField('Pfirrmann grade at index level',st,'pfirrmann',{type:'number',min:1,max:5}),
      mSelect('Modic changes',st,'modic',['None','Type I','Type II','Type III'])));
    if(st.type==='Laboratory') blocks.push(el('div',{class:'fgrid c2'},
      mField('CRP (mg/L)',st,'crp',{type:'number',step:'0.1'}),
      mField('Other values',st,'facility',{ph:'ESR, HbA1c, vitamin D…'})));
    if(st.type==='Discography') blocks.push(
      mSelect('Concordant pain response',st,'concordant',['Yes — concordant','Partially concordant','No — discordant','Non-diagnostic']));
    if(st.type==='EMG / nerve conduction') blocks.push(
      mSelect('Result',st,'emg',['Normal','Radiculopathy — single root','Radiculopathy — multiple roots',
        'Peripheral neuropathy','Myopathy','Equivocal']));
    if(cat==='imaging') blocks.push(uploadBox(st,'file'));
    if(blocks.length) extra.append(el('div',{class:'subcard'}, el('h5',{},'Structured findings'), blocks));
  };
  const node = el('div',{},
    el('div',{class:'subcard'},
      el('h5',{},'Test'),
      el('div',{class:'fgrid c2'},
        mSelect('Type',st,'type',TEST_TYPES.map(t=>t[0]),{onChange:drawExtra}),
        mField('Date',st,'date',{type:'date'})),
      el('div',{class:'fgrid c2'},
        mField('Ordered by',st,'orderedBy'),
        mField('Performed at',st,'facility'))),
    extra,
    mArea('Report / impression',st,'findings','Paste or summarize the radiologist’s impression…'));
  return {node, get:()=>({...st})};
}

/* wire the three buttons */
function addVisit(c){
  openModal({title:'Add visit', sub:'Captures the PROM set and, when imaging is performed, the radiographic measures for that visit.',
    build:()=>addVisitForm(c), saveLabel:'Save visit',
    onSave:v=>{
      const {problems}=validateVisit(c,v);
      if(problems.length){ toast('Not saved — '+problems[0]); return; }
      const tpk = TIMEPOINTS.find(t=>v.tp && v.tp.startsWith(t.label));
      if(tpk && v.primary!==''){
        c.proms[tpk.k] = {primary:+v.primary, axial:+v.axial||0, limb:+v.limb||0,
          eq5d:+v.eq5d||null, satisfied:/Very satisfied|Satisfied/.test(v.satisfied), workStatus:v.work||null};
      }
      if(tpk && v.imaging==='Yes'){
        const rom={}; Object.entries(v.rom).forEach(([l,x])=>{ if(x!=='') rom[l]=+x; });
        c.radio[tpk.k] = {rom, ho:+v.ho||0, asd:v.asd==='Symptomatic (ASD)',
          migration:v.device==='Migration', subsidence:v.device==='Subsidence'};
        if(v.asd==='Symptomatic (ASD)'){ c.asd=true; c.asdTp=c.asdTp||tpk.k; }
        if(+v.ho>c.hoGrade) c.hoGrade=+v.ho;
      }
      c.visitsExtra.push({date:v.date,type:v.type,notes:v.notes});
      const oc = saveOutsideFromVisit(c, v, tpk? tpk.k : null);
      logAudit(c,'Visit recorded', tpk? TP[tpk.k].label : v.type, '\u2014', 'entered');
      toast('Visit saved'+(tpk?' — '+tpk.label:'')+(oc?' · outside care sent for verification':''));
      go('case');
    }});
}
function addSurgery(c){
  openModal({title:'Add surgery', sub:'A secondary procedure is a registry event in its own right — it is the hard endpoint every analysis turns on.',
    build:()=>addSurgeryForm(c), saveLabel:'Save procedure',
    onSave:v=>{
      const cls = classify(v.levels);
      if(v.kind!=='Index procedure'){
        c.reop = {tp: (latestProm(c)||{k:'1y'}).k, reason: v.indication || v.kind};
      }
      c.procedures = c.procedures||[];
      c.procedures.push({...v, construct:cls, region:v.region});
      logAudit(c,'Procedure recorded', v.region+' '+v.kind, '\u2014', cls.type);
      toast('Procedure recorded — '+v.region+' · '+cls.type);
      go('case');
    }});
}
function addTest(c){
  openModal({title:'Add medical test', sub:'Imaging, physiology, laboratory and diagnostic procedures. Structured fields change with the test type.',
    build:()=>addTestForm(c), saveLabel:'Save test',
    onSave:v=>{
      if(!v.type){ toast('No test type selected'); return; }
      c.tests.push(v);
      logAudit(c,'Test recorded', v.type, '\u2014', v.date);
      toast(v.type+' recorded');
      go('case');
    }});
}

/* ------------------- searchable combo box -------------------
   Type to filter, arrow keys to move, Enter to pick. Options can carry a
   secondary label (a drug's class, say) so the picker teaches as it goes.
   ------------------------------------------------------------ */
function combo({placeholder, options, onPick, allowFree=true, value=''}){
  const wrap = el('div',{class:'cbox'});
  const input = el('input',{class:'inp',placeholder:placeholder||'Search…',value,
    autocomplete:'off',role:'combobox','aria-expanded':'false'});
  const pop = el('div',{class:'cpop',style:'display:none'});
  let idx=-1, shown=[];
  const norm = o => Array.isArray(o)? {v:o[0], s:o[1]} : {v:o, s:null};
  const render = ()=>{
    const q=input.value.trim().toLowerCase();
    shown = options.map(norm).filter(o=>!q || o.v.toLowerCase().includes(q) ||
      (o.s && o.s.toLowerCase().includes(q))).slice(0,60);
    pop.innerHTML='';
    if(!shown.length){
      pop.append(el('div',{class:'none'}, allowFree? 'No match — press Enter to add as free text' : 'No match'));
    } else {
      shown.forEach((o,i)=>pop.append(el('div',{role:'option','aria-selected':String(i===idx),
        onmousedown:e=>{e.preventDefault(); choose(o.v);}},
        el('span',{},o.v), o.s? el('small',{},o.s):null)));
    }
    pop.style.display='block';
    input.setAttribute('aria-expanded','true');
  };
  const hide = ()=>{ pop.style.display='none'; idx=-1; input.setAttribute('aria-expanded','false'); };
  const choose = v=>{ input.value=''; hide(); if(onPick) onPick(v); };
  input.addEventListener('focus',render);
  input.addEventListener('input',()=>{ idx=-1; render(); });
  input.addEventListener('blur',()=>setTimeout(hide,120));
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){ e.preventDefault(); idx=Math.min(idx+1, shown.length-1); render(); }
    else if(e.key==='ArrowUp'){ e.preventDefault(); idx=Math.max(idx-1,0); render(); }
    else if(e.key==='Enter'){
      e.preventDefault();
      if(idx>=0 && shown[idx]) choose(shown[idx].v);
      else if(shown.length) choose(shown[0].v);          // a match always wins over free text
      else if(allowFree && input.value.trim()) choose(input.value.trim());
    } else if(e.key==='Escape'){ hide(); }
  });
  wrap.append(input, pop);
  return wrap;
}
/* removable chips for a multi-select */
function chipSelect(list, onRemove){
  return el('div',{class:'chipsel'}, list.map(x=>
    el('span',{class:'cs'}, x,
      el('button',{type:'button','aria-label':'Remove '+x,onclick:()=>onRemove(x)},'×'))));
}

/* ---------------------- adverse event ---------------------- */
function addAEForm(c){
  const st={type:'', onset:new Date().toISOString().slice(0,10), severity:'', serious:'No',
    related:'', action:'', outcome:'', resolved:'', reported:'No', narrative:''};
  const typeWrap = el('div',{});
  const draw=()=>{
    typeWrap.innerHTML='';
    typeWrap.append(
      el('label',{class:'f'}, el('span',{},'Event'),
        combo({placeholder:'Search adverse events— e.g. dysphagia, migration…',
          options:AE_TYPES, value:st.type,
          onPick:v=>{ st.type=v; draw(); }}),
        st.type? el('div',{class:'hint'},'Selected: '+st.type) : null));
  };
  draw();
  const node = el('div',{},
    el('div',{class:'subcard'},
      el('h5',{},'Event'),
      typeWrap,
      el('div',{class:'fgrid c3'},
        mField('Onset date',st,'onset',{type:'date'}),
        mSelect('Severity',st,'severity',AE_SEVERITY),
        mSelect('Serious (SAE)',st,'serious',['No','Yes'],{blank:false,
          hint:'Death, life-threatening, hospitalization, disability or reoperation'}))),
    el('div',{class:'subcard'},
      el('h5',{},'Assessment'),
      el('div',{class:'fgrid c3'},
        mSelect('Relatedness to device',st,'related',AE_RELATED),
        mSelect('Action taken',st,'action',AE_ACTION),
        mSelect('Outcome',st,'outcome',AE_OUTCOME)),
      el('div',{class:'fgrid c2'},
        mField('Resolution date',st,'resolved',{type:'date'}),
        mSelect('Reported to manufacturer / FDA',st,'reported',['No','Yes — MDR filed','Pending'],{blank:false,
          hint:'Device-related serious events may be reportable under 21 CFR 803'}))),
    mArea('Narrative',st,'narrative','What happened, when, and what was done…'));
  return {node, get:()=>({...st})};
}
function addAE(c){
  openModal({title:'Report adverse event',
    sub:'Safety reporting is what separates a registry from a spreadsheet — and device-related serious events may carry a regulatory reporting duty.',
    build:()=>addAEForm(c), saveLabel:'Save event',
    onSave:v=>{
      if(!v.type){ toast('No event type selected'); return; }
      c.aes = c.aes||[];
      c.aes.push(v);
      logAudit(c,'Adverse event reported', v.type, '\u2014', v.severity||'ungraded');
      toast('Adverse event recorded — '+v.type);
      go('case');
    }});
}

/* Record completeness: what the registry still needs from this case. Each
   gap links to the section that fills it. */
function completeness(c){
  const dueFu = TIMEPOINTS.filter(t=>t.k!=='pre' && t.days<=c.daysSince);
  const checks=[
    ['Identity & demographics', !!(c.name && c.dob && c.ethnicity && c.race), 's_top'],
    ['Contact detail', !!(c.phone && c.email && c.address), 's_top'],
    ['Consent & enrollment', !!(c.consent && c.consent.given && c.enrolled), 's_top'],
    ['Height & weight', !!(c.heightCm && c.weightKg), 's_top'],
    ['Comorbidities', !!(c.comorbidities && c.comorbidities.length), 's_history'],
    ['Substance use', !!c.substances, 's_history'],
    ['Medications', !!(c.meds && c.meds.length), 's_history'],
    ['Operative record', c.construct.indexLevels.length>0, 's_construct'],
    ['Implant UDI', c.construct.indexLevels.every(l=>!c.levels[l].device || c.levels[l].udi), 's_construct'],
    ['Baseline PROM', !!c.proms.pre, 's_prom'],
    ['Baseline imaging', !!c.radio.pre, 's_align'],
    ['Follow-up to date', dueFu.length? dueFu.every(t=>c.proms[t.k]) : true, 's_prom'],
  ];
  const done=checks.filter(x=>x[1]).length;
  return {checks, done, total:checks.length, pct:Math.round(100*done/checks.length)};
}

