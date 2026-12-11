/* ====================== ENROLL (core dataset) ======================
   One screen built on the GSASG core dataset v0.1. Every section shows a short
   summary once it is complete and opens for editing on tap; anything still
   missing is shown as tap controls at the top. Optional items live on the full
   form ("More detail"). */
const DX_CATS = ['Radiculopathy','Myelopathy','Discogenic pain','Spondylolisthesis','Stenosis','Adjacent-segment disease','Other'];
const IO_COMP = ['None','Dural tear','Vascular injury','Neural injury','Wrong level','Other'];
const LOS_OPTS = [['0','Same day'],['1','1 night'],['2','2 nights'],['3','3 nights'],['4+','4 or more']];
const PRIOR_SPINE = ['None','Same region','Other region','At an index level'];
function dxCategory(s){
  const x=String(s||'');
  if(!x.trim()) return '';
  if(/adjacent[- ]segment|\bASD\b/i.test(x)) return 'Adjacent-segment disease';
  if(/myelopath/i.test(x)) return 'Myelopathy';
  if(/spondylolisthesis|listhesis/i.test(x)) return 'Spondylolisthesis';
  if(/radicul|sciatica/i.test(x)) return 'Radiculopathy';
  if(/stenosis|claudication/i.test(x)) return 'Stenosis';
  if(/discogenic|degenerative disc|\bDDD\b|axial|disc disease/i.test(x)) return 'Discogenic pain';
  return 'Other';
}
/* keep the comorbidity list and the explicit yes/no answers in step */
function syncCoreToComorb(d){
  const set=(name,on)=>{ const i=d.comorbidities.indexOf(name); if(on && i<0) d.comorbidities.push(name); if(!on && i>=0) d.comorbidities.splice(i,1); };
  if(d.diabetes) set('Diabetes mellitus', d.diabetes!=='No');
  if(d.osteoporosis) set('Osteoporosis / osteopenia', d.osteoporosis==='Yes');
}
const ENROLL_SECTIONS = [
  {k:'patient', t:'Patient', keys:['name','dob','sexAtBirth','ethnicity','race','heightCm','weightKg','phone','doctorInCharge']},
  {k:'history', t:'Health history', keys:['tobaccoStatus','diabetes','osteoporosis','priorSpine','wcLit']},
  {k:'indication', t:'Indication', keys:['dxCat','symptomMonths']},
  {k:'operation', t:'Operation', keys:['surgeryDate','levels','ioComp','losNights']},
  {k:'consent', t:'Consent', keys:['consentSigned']},
];
let enrollOpen = {};

function renderEnroll(){
  draft = draft && draft.region ? draft : (loadDraftLocal() || newDraft('Cervical', true));
  const d = draft;
  ['diabetes','osteoporosis','priorSpine','wcLit','dxCat','surgeryDate','ioComp','losNights'].forEach(k=>{ if(d[k]==null) d[k]=''; });
  if(!d.diabetes && d.comorbidities.includes('Diabetes mellitus')) d.diabetes='Yes, no insulin';
  if(!d.osteoporosis && d.comorbidities.includes('Osteoporosis / osteopenia')) d.osteoporosis='Yes';
  if(!d.dxCat && d.dx) d.dxCat = dxCategory(d.dx);
  const wrap = el('div',{class:'ik en2'});
  const saveLocal = () => { saveDraftLocal(); };

  const label = k => (ENROLL_REQ.find(r=>r.key===k)||{}).label || k;
  const missKeys = () => new Set(enrollMissing(d).map(x=>x.key.startsWith('dev_')? 'levels' : x.key));

  /* ---- controls ---- */
  const seg = (k, opts, after) => el('div',{class:'seg'}, opts.map(o=>{ const [v,t]=Array.isArray(o)? o : [o,o];
    return el('button',{type:'button','aria-pressed':String(String(d[k])===v),onclick:()=>{ d[k]=v; if(after) after(v); syncCoreToComorb(d); saveLocal(); draw(); }}, t); }));
  const input = (k, o={}) => el('input',{class:'inp',type:o.type||'text',inputmode:o.inputmode||null,value:d[k]??'',placeholder:o.ph||'',
    oninput:e=>{ d[k]=e.target.value; saveLocal(); paintTop(); }, onchange:()=>draw()});
  const select = (k, opts) => el('select',{class:'inp',onchange:e=>{ d[k]=e.target.value; saveLocal(); draw(); }},
    el('option',{value:''},'— select'), opts.map(o=>el('option',{value:o,selected:d[k]===o?'selected':null},o)));
  const CONTROL = {
    name: ()=>input('name',{ph:'First Last'}),
    dob: ()=>input('dob',{type:'date'}),
    sexAtBirth: ()=>seg('sexAtBirth', SEX_BIRTH),
    ethnicity: ()=>seg('ethnicity', ETHNICITY),
    race: ()=>select('race', RACE),
    heightCm: ()=>input('heightCm',{type:'number',inputmode:'decimal',ph:'cm'}),
    weightKg: ()=>input('weightKg',{type:'number',inputmode:'decimal',ph:'kg'}),
    phone: ()=>input('phone',{type:'tel',inputmode:'tel',ph:'(310) 555-0100'}),
    doctorInCharge: ()=>select('doctorInCharge', scopedSurgeons()),
    tobaccoStatus: ()=>seg('tobaccoStatus', TOBACCO),
    diabetes: ()=>seg('diabetes', ['No','Yes, no insulin','Yes, insulin']),
    osteoporosis: ()=>seg('osteoporosis', ['No','Yes']),
    priorSpine: ()=>seg('priorSpine', PRIOR_SPINE, v=>{ d.priorSurgeryYN = v==='None'? 'No' : 'Yes'; }),
    wcLit: ()=>seg('wcLit', ['No','Yes']),
    dxCat: ()=>el('div',{}, seg('dxCat', DX_CATS), d.dx? el('div',{class:'src'},'From the record: ', el('i',{},'“'+d.dx+'”')) : null),
    symptomMonths: ()=>input('symptomMonths',{type:'number',inputmode:'numeric',ph:'months'}),
    surgeryDate: ()=>input('surgeryDate',{type:'date'}),
    levels: ()=>levelsControl(),
    ioComp: ()=>seg('ioComp', IO_COMP),
    losNights: ()=>seg('losNights', LOS_OPTS),
    consentSigned: ()=>el('div',{}, seg('consentSigned', [['Yes','Signed'],['No','Not yet']]),
      el('div',{class:'g2',style:'margin-top:12px'},
        el('div',{}, el('span',{class:'lab'},'Images may be used for research'), seg('consentImaging',['Yes','No'])),
        el('div',{}, el('span',{class:'lab'},'De-identified data may be shared with device makers'), seg('consentIndustry',['Yes','No'])))),
  };
  function levelsControl(){
    const lv = d.region==='Lumbar'? LUMB : CERV;
    return el('div',{},
      el('div',{class:'seg',style:'max-width:320px;margin-bottom:10px'}, ['Cervical','Lumbar'].map(r=>el('button',{type:'button','aria-pressed':String(d.region===r),
        onclick:()=>{ if(d.region===r) return; d.region=r; d.levels=Object.fromEntries((r==='Cervical'?CERV:LUMB).map(l=>[l,{tx:'none',device:'',udi:''}])); saveLocal(); draw(); }}, r))),
      el('div',{class:'chips'}, lv.map(l=>el('button',{type:'button',class:'chip','aria-pressed':String(d.levels[l] && d.levels[l].tx!=='none'),
        onclick:()=>{ const L=d.levels[l]; if(L.tx!=='none'){ L.tx='none'; L.device=''; L.udi=''; } else L.tx='adr'; saveLocal(); draw(); }}, l))),
      Object.entries(d.levels).filter(([,L])=>L.tx!=='none').map(([l,L])=>el('div',{class:'svrow'}, el('b',{},l),
        el('select',{class:'inp','aria-label':'Procedure at '+l,onchange:e=>{ L.tx=e.target.value; L.device=''; saveLocal(); draw(); }},
          TX_ORDER.filter(k=>k!=='none').map(k=>el('option',{value:k,selected:L.tx===k?'selected':null},TX[k].label))),
        deviceList(L.tx,d.region).length
          ? el('select',{class:'inp','aria-label':'Device at '+l,onchange:e=>{ L.device=e.target.value; saveLocal(); draw(); }},
              el('option',{value:''},'Device…'), deviceList(L.tx,d.region).map(([n,mf])=>el('option',{value:n,selected:L.device===n?'selected':null}, mf&&mf!=='—'? `${n} — ${mf}`:n)))
          : el('span',{class:'hint',style:'margin:0'},'No device'))),
      el('div',{class:'hint',style:'margin-top:8px'},'UDI barcodes are scanned on the surgeon’s after-surgery screen.'));
  }
  /* ---- read-only summary of a value ---- */
  const show = k => {
    const v = d[k];
    if(k==='levels'){ const on=Object.entries(d.levels).filter(([,L])=>L.tx!=='none'); return on.length? `${d.region}: `+on.map(([l,L])=>`${l} ${TX[L.tx].short}${L.device?' ('+L.device+')':''}`).join(', ') : ''; }
    if(k==='heightCm') return v? `${v} cm` : '';
    if(k==='weightKg') { const b=bmiFrom(parseFloat(d.heightCm),parseFloat(v)); return v? `${v} kg${b?' · BMI '+b:''}` : ''; }
    if(k==='dob') { const a=ageFromDob(v); return v? `${v}${a!=null?' ('+a+' years)':''}` : ''; }
    if(k==='losNights') return (LOS_OPTS.find(o=>o[0]===v)||[,''])[1];
    if(k==='symptomMonths') return v? `${v} months` : '';
    if(k==='consentSigned') return v==='Yes'? 'Signed' : '';
    return v==null? '' : String(v);
  };

  const top = el('div',{});
  function paintTop(){
    top.innerHTML='';
    const miss = enrollMissing(d);
    const dups = findDuplicates(d);
    if(dups.length) top.append(el('div',{class:'banner crit',style:'margin-bottom:12px'}, el('span',{html:ICON.alert}),
      el('div',{}, el('b',{},'This patient may already be in the registry: '), dups.slice(0,3).map(c=>`${lastFirst(c.name)} (${c.id})`).join(', '))));
    saveBtn.disabled = !!miss.length;
    statusLine.textContent = miss.length? `${miss.length} still needed: ${miss.map(x=>x.label).join(', ')}` : 'Everything needed is here.';
  }
  const saveBtn = el('button',{class:'btn',type:'button',onclick:async()=>{ await saveDraftAsCase(); }},'Save to registry');
  const statusLine = el('div',{class:'msg'});

  const body = el('div',{class:'enbody'});
  function draw(){
    body.innerHTML='';
    const miss = missKeys();
    /* what still needs an answer comes first, so a nearly complete case fits one screen */
    const order = [...ENROLL_SECTIONS].sort((a,b)=>(b.keys.some(k=>miss.has(k))?1:0)-(a.keys.some(k=>miss.has(k))?1:0));
    order.forEach(sec=>{
      const secMiss = sec.keys.filter(k=>miss.has(k));
      const open = enrollOpen[sec.k] || secMiss.length>0;
      const card = el('div',{class:'card ensec'+(secMiss.length?' enmiss':'')+(open?' enopen':'')});
      card.append(el('div',{class:'enhead'},
        el('h3',{}, sec.t),
        secMiss.length? el('span',{class:'st crit'}, `${secMiss.length} needed`) : el('span',{class:'st ok'},'Complete'),
        el('div',{class:'spacer'}),
        !secMiss.length ? el('button',{class:'btn sec sm',type:'button',onclick:()=>{ enrollOpen[sec.k]=!enrollOpen[sec.k]; draw(); }}, open? 'Done' : 'Change') : null));
      if(open){
        sec.keys.forEach(k=>{
          const isMiss = miss.has(k);
          card.append(el('div',{class:'f enf'+(isMiss?' enfmiss':'')}, el('span',{class:'lab'}, label(k)), CONTROL[k]()));
        });
      } else {
        card.append(el('dl',{class:'ikrev'}, sec.keys.flatMap(k=>[el('dt',{},label(k)), el('dd',{}, show(k) || '—')])));
      }
      body.append(card);
    });
    body.append(el('div',{class:'card enopen',style:'display:flex;align-items:center;gap:14px;flex-wrap:wrap'},
      el('div',{style:'flex:1;min-width:220px'}, el('b',{},'More detail (optional)'),
        el('div',{class:'hint',style:'margin:2px 0 0'},'Contact details, medications, alcohol and cannabis, coverage, trial participation, implant UDIs.')),
      el('button',{class:'btn sec',type:'button',onclick:()=>go('newfull')},'Open the full form')));
    paintTop();
  }
  draw();
  return el('div',{class:'ik'}, intakeEnrollBanner(), top, body,
    el('div',{class:'ikbar'}, el('div',{class:'in'}, statusLine, saveBtn)));
}

/* Build a registry case from the draft. Used by both enrollment forms. */
async function saveDraftAsCase(){
  let liveId=null;
  if(LIVE){
    const {data,error}=await sb.rpc('next_case_id');
    if(error || !data){ toast('Could not get a case number — '+(error?error.message:'no access')); return null; }
    liveId=data;
  }
  syncCoreToComorb(draft);
  const i=ALL_CASES.length;
  const h=parseFloat(draft.heightCm)||null, w=parseFloat(draft.weightKg)||null;
  const opDate = draft.surgeryDate? new Date(draft.surgeryDate+'T12:00:00') : new Date();
  const nc = {
    id: liveId || 'GSASG-'+String(1000+i),
    name: draft.name || 'Unnamed patient',
    dob: draft.dob? new Date(draft.dob) : null,
    sex: draft.sexAtBirth==='Male'?'M':'F',
    heightCm:h, weightKg:w,
    ethnicity:draft.ethnicity||null, race:draft.race||null,
    education:draft.education||null, workType:draft.workType||null,
    consent:{given:draft.consentSigned==='Yes', version:'GSASG-ICF v0.1', date:new Date(),
      imaging:draft.consentImaging==='Yes', industryShare:draft.consentIndustry==='Yes', recontactYears:10},
    mrn: draft.mrn || '•••'+ri(100,999), site:(draft.intakeMeta&&draft.intakeMeta.site&&SITES.includes(draft.intakeMeta.site))? draft.intakeMeta.site : SITES[0], surgeon:draft.doctorInCharge||SURGEONS[0],
    age: ageFromDob(draft.dob) ?? ri(32,64),
    smoker: draft.tobaccoStatus==='Current',
    diabetes: draft.comorbidities.includes('Diabetes mellitus'), diabetesInsulin: draft.diabetes==='Yes, insulin',
    osteoporosis: draft.comorbidities.includes('Osteoporosis / osteopenia'), tScore:null,
    workersComp: draft.wcLit==='Yes', litigation:false,
    preopOpioid: draft.meds.some(m=>m.cls==='Opioid'),
    symptomMonths: parseInt(draft.symptomMonths)||null,
    priorSurgery: draft.priorSpine? draft.priorSpine!=='None' : draft.priorSurgeryYN==='Yes', priorSpine: draft.priorSpine||null,
    dx: draft.dx || draft.dxCat || 'Not specified', dxCat: draft.dxCat || dxCategory(draft.dx) || null,
    region:draft.region, levels:JSON.parse(JSON.stringify(draft.levels)),
    construct:classify(draft.levels), date:opDate, daysSince:Math.max(0, Math.round((Date.now()-opDate)/864e5)),
    proms:{}, radio:{}, reop:null, responder:null, ankylosed:false, hoGrade:0,
    asd:false, asdTp:null, preRom:null, __new:true,
    sexAtBirth:draft.sexAtBirth||null, genderIdentity:draft.genderIdentity||null,
    phone:draft.phone||'', email:draft.email||'', address:draft.address||'',
    referrer:draft.referrer||'', enrolled:draft.enrolled!=='No',
    trial: draft.trialYes==='Yes'
      ? {participating:true, name:draft.trialName||'', nct:draft.trialNct||'', arm:draft.trialArm||''}
      : {participating:false},
    comorbidities:[...draft.comorbidities],
    substances:{
      tobacco:{status:draft.tobaccoStatus||null, packYears:parseFloat(draft.tobaccoPackYears)||null, years:parseFloat(draft.tobaccoYears)||null},
      alcohol:{status:draft.alcoholStatus||null, years:parseFloat(draft.alcoholYears)||null},
      cannabis:{status:draft.cannabisStatus||null, years:parseFloat(draft.cannabisYears)||null},
      other:{status:draft.otherDrugs||null, years:parseFloat(draft.otherDrugsYears)||null},
    },
    meds: draft.meds.filter(m=>m.agent||m.cls).map(m=>({agent:m.agent, cls:m.cls, dose:m.dose, unit:m.unit,
      route:m.route, freq:m.freq, start:m.start||'',
      months: m.start? Math.max(0, Math.round((Date.now()-new Date(m.start+'-01'))/(30.44*864e5))) : null})),
    tests:[], visitsExtra:[], aes:[], queries:[], audit:[],
    external:{linked:false, outsideEvents:[]},
    kyphosis: draft.kyphosisYN==='Yes', collapsedDisc: draft.collapsedYN==='Yes',
    access:{payer:draft.payer||'', plannedArthroplasty:true, priorAuth:draft.priorAuth||'',
      denialReason: draft.priorAuth==='Denied'? draft.denialReason||'' : '', appeal:'None', appealResult:'',
      daysToDecision:null, outcome: draft.priorAuth==='Denied'? '' : (draft.priorAuth? 'Proceeded as planned' : '')},
    periop:{setting:draft.setting||'', dischargeHours:null,
      sameDay: draft.losNights? draft.losNights==='0' : null, losNights: draft.losNights||null,
      intraopComplication: draft.ioComp||null, ebl: draft.ebl||null, ed30:null, readmit30:null, readmit90:null},
    surgeonConfirmed: draft.intakeMeta && draft.intakeMeta.surgeonConfirmed || null,
    outsideCare:[],
    intakeImages: (draft.intakeImages||[]).map(x=>({...x})),
    contactPrefs: draft.intakeMeta? {textOk:draft.intakeMeta.textOk==='Yes', language:draft.intakeMeta.language||'English'} : null,
    intake: draft.intakeMeta? {id:draft.intakeId, by:draft.intakeMeta.by, sent:draft.intakeMeta.sent, autoFields:draft.intakeMeta.autoFields} : null,
  };
  nc.access.plannedArthroplasty = isMotionCase(nc);
  logAudit(nc,'Created','record');
  if(draft.intakeId) intakeQueueRemove(draft.intakeId);
  ALL_CASES.push(nc); applyScope(); draft=null; clearDraftLocal(); enrollOpen={};
  openCase(nc.id);
  return nc;
}


