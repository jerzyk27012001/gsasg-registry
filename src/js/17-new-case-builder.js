/* ========================= NEW CASE / BUILDER ========================= */
let draft = null;
function newDraft(region='Cervical', seeded=false){
  const all = region==='Cervical'?CERV:LUMB;
  const d = {region, levels:Object.fromEntries(all.map(l=>[l,{tx:'none',device:'',udi:''}])),
    name:'', dob:'', sex:'Female', sexAtBirth:'', genderIdentity:'',
    phone:'', email:'', address:'',
    doctorInCharge:scopedSurgeons()[0], referrer:'',
    enrolled:'Yes', consentSigned:'No', consentImaging:'Yes', consentIndustry:'Yes',
    trialYes:'No', trialName:'', trialNct:'', trialArm:'',
    ethnicity:'', race:'', education:'', workType:'',
    heightCm:'', weightKg:'', dx:'', symptomMonths:'',
    comorbidities:[],
    tobaccoStatus:'', tobaccoPackYears:'', tobaccoYears:'',
    alcoholStatus:'', alcoholYears:'',
    cannabisStatus:'', cannabisYears:'',
    otherDrugs:'', otherDrugsYears:'',
    meds:[],
    priorSurgeryYN:'No',
    payer:'', priorAuth:'', denialReason:'', setting:'', kyphosisYN:'No', collapsedYN:'No'};
  /* Seed the first visit with a hybrid, because the hybrid case is the one no
     existing registry can represent — it should be the first thing anyone sees. */
  if(seeded && region==='Cervical'){
    d.levels['C5-C6'] = {tx:'adr', device:'Cervical disc A1', udi:'(01)00999900010014(17)280412'};
    d.levels['C6-C7'] = {tx:'fusion', device:'ACDF cage + plate', udi:'(01)00999900010021(17)280412'};
    d.dx = 'Cervical DDD with radiculopathy, C5-C6 and C6-C7';
    d.name = 'Maya Alvarez'; d.dob = '1979-03-14';
    d.sex='Female'; d.ethnicity = ETHNICITY[1];
    d.education = EDUCATION[3]; d.workType = WORK_TYPE[0];
    d.heightCm = '168'; d.weightKg = '74';
    d.sexAtBirth = 'Female'; d.genderIdentity = 'Woman';
    d.phone='(555) 204-8817'; d.email='patient4471@example.com';
    d.address='1420 Montana Ave, Santa Monica, CA 90403';
    d.referrer='Dr. L. Prasad (PM&R)'; d.consentSigned='Yes';
    d.payer='Commercial'; d.priorAuth='Approved'; d.setting='Ambulatory surgery center';
    d.comorbidities=['Hypertension','Anxiety disorder'];
    d.tobaccoStatus='Former'; d.tobaccoPackYears='8'; d.tobaccoYears='11';
    d.alcoholStatus='Occasional (\u2264 2 /wk)'; d.alcoholYears='20';
    d.cannabisStatus='Occasional'; d.cannabisYears='4';
    d.otherDrugs='None';
    d.diabetes='No'; d.osteoporosis='No'; d.priorSpine='None'; d.wcLit='No'; d.dxCat='Radiculopathy';
    d.surgeryDate=new Date().toISOString().slice(0,10); d.ioComp='None'; d.losNights='0';
    d.meds=[{agent:'Naproxen',cls:'NSAID',dose:'500',unit:'mg',route:'PO',freq:'BID',start:'2025-09'},
            {agent:'Gabapentin',cls:'Neuropathic agent',dose:'300',unit:'mg',route:'PO',freq:'TID',start:'2026-05'},
            {agent:'Semaglutide (Ozempic, Wegovy)',cls:'GLP-1 receptor agonist',dose:'0.5',unit:'mg',route:'SC',freq:'Weekly',start:'2026-02'}];
  }
  return d;
}
function ageFromDob(s){
  if(!s) return null;
  const d=new Date(s); if(isNaN(d)) return null;
  const now=new Date();
  let a=now.getFullYear()-d.getFullYear();
  const m=now.getMonth()-d.getMonth();
  if(m<0||(m===0&&now.getDate()<d.getDate())) a--;
  return a>=0&&a<120? a : null;
}
/* Required fields for a complete enrollment. Each entry: key, label, section,
   and optionally a test (defaults to "has a value") and a condition that
   decides whether the field applies at all. */
/* Core dataset v0.1: what must be there before a case is saved as complete.
   Optional items (contact details beyond phone, medications, alcohol, cannabis,
   coverage, trial) live on the full form. */
const ENROLL_REQ = [
  {key:'name',          label:'Full name',          sec:'Patient'},
  {key:'dob',           label:'Date of birth',      sec:'Patient'},
  {key:'sexAtBirth',    label:'Sex at birth',       sec:'Patient'},
  {key:'ethnicity',     label:'Ethnicity',          sec:'Patient'},
  {key:'race',          label:'Race',               sec:'Patient'},
  {key:'heightCm',      label:'Height',             sec:'Patient'},
  {key:'weightKg',      label:'Weight',             sec:'Patient'},
  {key:'phone',         label:'Mobile phone',       sec:'Patient'},
  {key:'doctorInCharge',label:'Surgeon',            sec:'Patient'},
  {key:'tobaccoStatus', label:'Tobacco',            sec:'Health history'},
  {key:'diabetes',      label:'Diabetes',           sec:'Health history'},
  {key:'osteoporosis',  label:'Osteoporosis or osteopenia', sec:'Health history'},
  {key:'priorSpine',    label:'Prior spine surgery',sec:'Health history'},
  {key:'wcLit',         label:"Workers' compensation or litigation", sec:'Health history'},
  {key:'dxCat',         label:'Primary diagnosis',  sec:'Indication'},
  {key:'symptomMonths', label:'Symptom duration',   sec:'Indication'},
  {key:'surgeryDate',   label:'Date of surgery',    sec:'Operation'},
  {key:'levels',        label:'Levels and procedure', sec:'Operation',
    test:d=>Object.values(d.levels).some(L=>L.tx!=='none')},
  {key:'ioComp',        label:'Intra-operative complications', sec:'Operation'},
  {key:'losNights',     label:'Length of stay',     sec:'Operation'},
  {key:'consentSigned', label:'Signed consent',     sec:'Consent', test:d=>d.consentSigned==='Yes'},
];
const DRAFT_KEY = 'mpsr_enroll_draft_v1';
function saveDraftLocal(){ try{ localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); return true; }catch(e){ return false; } }
function loadDraftLocal(){ try{ const s=localStorage.getItem(DRAFT_KEY); const d=s&&JSON.parse(s); return d&&d.region&&d.levels? d : null; }catch(e){ return null; } }
function clearDraftLocal(){ try{ localStorage.removeItem(DRAFT_KEY); }catch(e){} }

function enrollMissing(d){
  const out = ENROLL_REQ.filter(r=>!r.when || r.when(d))
    .filter(r=> r.test? !r.test(d) : !(d[r.key]!=null && String(d[r.key]).trim()!==''))
    .map(r=>({key:r.key, label:r.label, sec:r.sec}));
  /* every implant level needs its device */
  Object.entries(d.levels).forEach(([l,L])=>{
    if(L.tx!=='none' && deviceList(L.tx, d.region).length && !L.device)
      out.push({key:'dev_'+l, label:'Device at '+l, sec:'Operative record'});
  });
  return out;
}
function enrollRequiredCount(d){
  return ENROLL_REQ.filter(r=>!r.when || r.when(d)).length +
    Object.values(d.levels).filter(L=>L.tx!=='none' && deviceList(L.tx, d.region).length).length;
}
/* Same person already in the registry? Same date of birth plus the same last
   name, or the same full name in any word order. */
function findDuplicates(d){
  if(!d.name || !d.dob) return [];
  const toks = n => n.toLowerCase().replace(/,/g,' ').split(/\s+/).filter(Boolean);
  const mine = toks(d.name), myLast = mine[mine.length-1];
  return CASES.filter(c=>{
    if(!c.dob || !c.name) return false;
    if(c.dob.toISOString().slice(0,10)!==d.dob) return false;
    const t = toks(c.name);
    const sameSet = t.length===mine.length && t.every(x=>mine.includes(x));
    return sameSet || t.includes(myLast);
  });
}

function renderNew(){
  draft = draft && draft.region ? draft : (loadDraftLocal() || newDraft('Cervical', true));
  let showMiss = false, saveMsgOpen = false;
  const wrap = el('div',{class:'enroll'});

  /* ---- the sticky bar and the to-collect panel live outside draw(), so they
     can repaint on every keystroke without rebuilding the form ---- */
  const progTxt = el('div',{class:'t'});
  const progBar = el('i',{});
  const savedTxt = el('div',{class:'saved'});
  const nextBtn = el('button',{class:'btn sec sm',type:'button',onclick:()=>{
    const m=enrollMissing(draft); if(m.length) jumpTo(m[0].key); }},'Next missing ↓');
  let fieldIndex = [];
  const finder = el('div',{class:'enfind'});
  const bar = el('div',{class:'enbar'},
    finder,
    el('div',{class:'enprog'}, progTxt, el('div',{class:'bar'}, progBar)),
    nextBtn, savedTxt);
  const collect = el('div',{});
  const saveMsg = el('div',{});

  function jumpTo(key){
    const n = document.getElementById('fld_'+key) || document.getElementById('sec_'+key);
    if(!n) return;
    n.scrollIntoView({behavior:'smooth', block:'center'});
    const box = n.closest('.f') || n.closest('.pcard') || n;
    box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
    setTimeout(()=>{ try{ n.focus({preventScroll:true}); }catch(e){} }, 350);
  }

  function updateStatus(){
    const miss = enrollMissing(draft);
    const total = enrollRequiredCount(draft), done = Math.max(0,total-miss.length);
    progTxt.innerHTML = miss.length
      ? `<b>${done} of ${total}</b> required fields complete`
      : `<b>All ${total} required fields complete</b>`;
    progBar.style.transform = `scaleX(${total? done/total : 1})`;
    progBar.style.background = miss.length? 'var(--s1)' : 'var(--good,var(--s1))';
    nextBtn.style.display = miss.length? '' : 'none';
    savedTxt.textContent = saveDraftLocal()? 'Draft saved '+new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}) : '';

    /* label markers */
    const missKeys = new Set(miss.map(m=>m.key));
    wrap.querySelectorAll('.f[data-key]').forEach(n=>{
      n.classList.toggle('miss', missKeys.has(n.dataset.key));
    });
    wrap.classList.toggle('showmiss', showMiss);

    /* the to-collect panel */
    const dups = findDuplicates(draft);
    collect.innerHTML='';
    if(dups.length) collect.append(el('div',{class:'banner crit',style:'margin-bottom:12px'},
      el('span',{html:ICON.alert}),
      el('div',{}, el('b',{},'Possible duplicate patient. '),
        'A patient with this name and date of birth is already enrolled: ',
        ...dups.slice(0,3).map((c,i)=>el('span',{},
          i? ', ':'',
          el('a',{href:'#',onclick:e=>{e.preventDefault();openCase(c.id);}}, `${lastFirst(c.name)} (${c.id})`))),
        '. Check before enrolling again.')));
    const groups = {};
    miss.forEach(m=>{ (groups[m.sec]=groups[m.sec]||[]).push(m); });
    collect.append(el('div',{class:'tocollect'+(miss.length?'':' ok')},
      el('div',{class:'hd'},
        el('h4',{}, miss.length? `Still to collect — ${miss.length} required field${miss.length===1?'':'s'} missing`
                               : 'Every required field is complete'),
        miss.length? el('span',{class:'hint',style:'margin:0'},'Click any item to jump to it.') : null),
      miss.length? el('div',{class:'mgroups'}, Object.entries(groups).map(([sec,items])=>
        el('div',{class:'mg'},
          el('div',{class:'mgh'},sec),
          el('div',{class:'mchips'}, items.map(m=>el('button',{class:'misschip',type:'button',
            onclick:()=>jumpTo(m.key)}, m.label)))))) : null,
      el('div',{class:'after'},
        el('span',{class:'k'},'Collected after saving: '),
        'baseline PROMs (ODI/NDI, NRS, EQ-5D-5L) · pre-operative flexion-extension films · segmental ROM and alignment · operative detail (time, blood loss, approach)')));

    /* field search options stay in sync with what is on screen */
    finder.innerHTML='';
    finder.append(combo({placeholder:'Jump to a field — e.g. "cannabis", "consent", "C5-C6"…',
      options: fieldIndex.map(x=>[x.label, x.sec]), allowFree:false,
      onPick:v=>{ const x=fieldIndex.find(y=>y.label===v); if(x) jumpTo(x.key); }}));
  }

  const draw = ()=>{
    wrap.innerHTML='';
    fieldIndex = [];
    let curSec = '';
    const all = draft.region==='Cervical'?CERV:LUMB;
    const c = classify(draft.levels);
    const reqKeys = new Set(ENROLL_REQ.filter(r=>!r.when || r.when(draft)).map(r=>r.key));
    /* H() opens a section: it sets the section name that the fields built
       after it are filed under, for the field finder and the missing list */
    let curSub = '';
    const H = (t, id) => { curSec=t; curSub=''; if(id) fieldIndex.push({key:id,label:t,sec:'Section'}); return el('h4',{id:id?'sec_'+id:null},t); };
    const H5 = t => { curSub=t; return el('h5',{},t); };
    const reg = (key,label) => fieldIndex.push({key, label: curSub? curSub+' — '+label.toLowerCase() : label, sec:curSec});

    const ageOut = el('div',{class:'inp',style:'background:var(--page)'});
    const bmiOut = el('div',{class:'inp',style:'background:var(--page);display:flex;align-items:center;gap:9px'});
    const derive = ()=>{
      const age = ageFromDob(draft.dob);
      ageOut.innerHTML='';
      ageOut.append(age==null? el('span',{class:'unrec q'},'enter date of birth')
                             : document.createTextNode(String(age)+' years'));
      const bmi = bmiFrom(parseFloat(draft.heightCm), parseFloat(draft.weightKg));
      const band = bmiBand(bmi);
      bmiOut.innerHTML='';
      if(bmi==null) bmiOut.append(el('span',{class:'unrec q'},'enter height and weight'));
      else bmiOut.append(el('strong',{}, String(bmi)), el('span',{class:'st '+band[1]}, band[0]));
    };

    const f = (label, key, opts={}) => { reg(key,label); return el('label',{class:'f'+(reqKeys.has(key)?' req':''),'data-key':key},
      el('span',{}, label, opts.calc? el('span',{class:'calc'},'calc') : null),
      el('input',{class:'inp', id:'fld_'+key, type:opts.type||'text', step:opts.step||null,
        inputmode: opts.type==='number'? 'decimal' : null,
        placeholder:opts.ph||'', value:draft[key]??'',
        oninput:e=>{ draft[key]=e.target.value; if(opts.derive) derive(); updateStatus(); }}),
      opts.hint? el('div',{class:'hint'},opts.hint):null); };
    const sel = (label, key, options, blank, after) => { reg(key,label); return el('label',{class:'f'+(reqKeys.has(key)?' req':''),'data-key':key},
      el('span',{},label),
      el('select',{class:'inp', id:'fld_'+key, onchange:e=>{draft[key]=e.target.value; if(after) draw(); else updateStatus();}},
        [blank!==false? el('option',{value:''},'— select'):null,
         ...options.map(o=>el('option',{value:o,selected:draft[key]===o?'selected':null},o))].filter(Boolean))); };

    const rows = all.map(l=>{
      const L = draft.levels[l];
      const devs = deviceList(L.tx, draft.region);
      const active = L.tx!=='none';
      reg('tx_'+l, l+' treatment');
      if(devs.length) reg('dev_'+l, l+' device');
      return el('div',{class:'lvrow'+(active?' active':'')+(L.tx==='fusion'?' fuse':'')},
        el('div',{class:'lv'},l),
        el('select',{id:'fld_tx_'+l, onchange:e=>{L.tx=e.target.value;L.device='';L.udi='';draw();}},
          TX_ORDER.map(k=>el('option',{value:k,selected:L.tx===k?'selected':null},TX[k].label))),
        devs.length
          ? el('select',{id:'fld_dev_'+l, class:(!L.device?'needdev':''), onchange:e=>{L.device=e.target.value;draw();}},
              [el('option',{value:''},'— select device'),
               ...devs.map(([n,m])=>el('option',{value:n,selected:L.device===n?'selected':null},`${n} (${m})`))])
          : el('span',{class:'hint',style:'margin:0'}, active? 'No implant' : ''),
        devs.length && L.device
          ? el('input',{placeholder:'Scan or paste UDI',value:L.udi,
              oninput:e=>{L.udi=e.target.value;}})
          : el('span',{}),
        el('div',{class:'dot'}));
    });

    wrap.append(
      bar,
      el('div',{class:'sect',style:'margin-top:6px'}, el('h2',{},'Enroll a case')),
      intakeEnrollBanner(),
      collect,

      /* ---------------- patient ---------------- */
      el('div',{class:'pgrid mt',style:'grid-template-columns:1fr 1fr 1fr'},
        el('div',{class:'pcard'},
          H('Identity','identity'),
          f('Full name','name',{ph:'First Last'}),
          f('Date of birth','dob',{type:'date',derive:true}),
          el('label',{class:'f'}, el('span',{},'Age', el('span',{class:'calc'},'calc')), ageOut),
          sel('Sex at birth','sexAtBirth',SEX_BIRTH),
          sel('Gender identity','genderIdentity',GENDER)),

        el('div',{class:'pcard'},
          H('Demographics','demographics'),
          sel('Ethnicity','ethnicity',ETHNICITY),
          sel('Race','race',RACE),
          sel('Highest education','education',EDUCATION),
          sel('Occupational demand','workType',WORK_TYPE)),

        el('div',{class:'pcard accent'},
          H('Anthropometrics','anthro'),
          el('div',{class:'grid g2',style:'gap:11px'},
            f('Height (cm)','heightCm',{type:'number',step:'0.5',derive:true,ph:'168'}),
            f('Weight (kg)','weightKg',{type:'number',step:'0.1',derive:true,ph:'74'})),
          el('label',{class:'f'}, el('span',{},'BMI', el('span',{class:'calc'},'calc')),
            bmiOut,
            el('div',{class:'hint'},'Calculated from height and weight.'))) ),

      el('div',{class:'pgrid mt',style:'grid-template-columns:1fr 1fr 1fr'},
        el('div',{class:'pcard'},
          H('Contact','contact'),
          f('Phone','phone',{ph:'(555) 000-0000'}),
          f('Email','email',{ph:'name@example.com'}),
          f('Address','address',{ph:'Street, city, state, ZIP'}),
          el('div',{class:'hint'},'Used for follow-up reminders at every timepoint up to ten years.')),

        el('div',{class:'pcard'},
          H('Care team','care'),
          sel('Doctor in charge','doctorInCharge',scopedSurgeons()),
          f('Referring physician','referrer',{ph:'Name and specialty'}),
          el('label',{class:'f'}, el('span',{},'Site'),
            el('div',{class:'inp',style:'background:var(--page)'}, SITES[0]))),

        el('div',{class:'pcard'},
          H('Enrollment, consent & trial','consent'),
          el('div',{class:'fgrid c2'},
            sel('Registry enrollment','enrolled',['Yes','No'],false),
            sel('Consent signed','consentSigned',['Yes','No'],false)),
          el('div',{class:'fgrid c2'},
            sel('Imaging consent','consentImaging',['Yes','No'],false),
            sel('Industry data sharing','consentIndustry',['Yes','No'],false)),
          sel('Participating in a clinical trial','trialYes',['Yes','No'],false,true),
          draft.trialYes==='Yes'
            ? el('div',{},
                sel('Which trial','trialName',TRIALS),
                el('div',{class:'fgrid c2'},
                  f('Identifier','trialNct',{ph:'NCT…'}),
                  sel('Arm','trialArm',['Investigational','Control','Registry arm','Blinded'])))
            : null)),

      el('div',{class:'pcard mt'},
        H('Comorbidities','comorb'),
        el('div',{class:'hint',style:'margin:-4px 0 11px'},'Start typing to search, or click the box to browse. Anything missing from the list can be typed in.'),
        combo({placeholder:'Search conditions — diabetes, osteoporosis, depression…',
          options:COMORBIDITIES.filter(x=>!draft.comorbidities.includes(x)),
          onPick:v=>{ if(!draft.comorbidities.includes(v)) draft.comorbidities.push(v); draw(); }}),
        draft.comorbidities.length
          ? chipSelect(draft.comorbidities, x=>{ draft.comorbidities=draft.comorbidities.filter(y=>y!==x); draw(); })
          : el('div',{class:'hint',style:'margin-top:10px'},'None recorded.')),

      el('div',{class:'mt'},
        el('div',{class:'pcard'},
          H('Substance use','substance'),
          el('div',{class:'subgrid'},
          el('div',{class:'subcard'},
            H5('Tobacco'),
            el('div',{class:'fgrid c3'},
              sel('Status','tobaccoStatus',TOBACCO,undefined,true),
              f('Pack-years','tobaccoPackYears',{type:'number'}),
              f('Years of use','tobaccoYears',{type:'number'}))),
          el('div',{class:'subcard'},
            H5('Alcohol'),
            el('div',{class:'fgrid c2'},
              sel('Status','alcoholStatus',ALCOHOL),
              f('Years of use','alcoholYears',{type:'number'}))),
          el('div',{class:'subcard'},
            H5('Cannabis'),
            el('div',{class:'fgrid c2'},
              sel('Status','cannabisStatus',CANNABIS,undefined,true),
              f('Years of use','cannabisYears',{type:'number'}))),
          el('div',{class:'subcard',style:'margin-bottom:0'},
            H5('Other drugs'),
            el('div',{class:'fgrid c2'},
              sel('Status','otherDrugs',OTHER_DRUGS),
              f('Years of use','otherDrugsYears',{type:'number'})))))),

      el('div',{class:'mt'},
        el('div',{class:'pcard'},
          H('Medications','meds'),
          el('div',{class:'hint',style:'margin:-4px 0 12px'},'Current and recent. Picking a drug fills in its usual dose, route and frequency; correct anything that differs. The start month matters most for GLP-1 drugs and steroids.'),
          el('div',{},
            draft.meds.map((m,i)=>{
              const pickSel=(key,opts,ph)=>el('select',{class:'inp',onchange:e=>{m[key]=e.target.value; saveDraftLocal();}},
                [el('option',{value:''},ph), ...opts.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];
                  return el('option',{value:v,title:t,selected:m[key]===v?'selected':null}, Array.isArray(o)? v+' — '+t : v);})]);
              const L=(t,node)=>el('label',{class:'f',style:'margin:0'}, el('span',{},i===0?t:''), node);
              return el('div',{class:'medrow'},
                L('Medication',
                  m.agent
                    ? el('div',{class:'inp',style:'display:flex;align-items:center;gap:8px;min-width:0'},
                        el('strong',{style:'font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'},m.agent),
                        m.cls? el('span',{class:'tag b',style:'font-size:10.5px;white-space:nowrap'},m.cls):null,
                        el('button',{class:'revealbtn',type:'button',style:'margin-left:auto',
                          onclick:()=>{m.agent='';m.cls='';draw();}},'change'))
                    : combo({placeholder:'Search drugs — gabapentin, semaglutide…', options:DRUGS,
                        onPick:v=>{ const d=DRUGS.find(x=>x[0]===v); m.agent=v; m.cls=d?d[1]:(m.cls||'');
                          Object.assign(m, medDefaults(v, m.cls)); draw(); }})),
                L('Dose', el('input',{class:'inp',type:'number',inputmode:'decimal',step:'any',min:'0',value:m.dose||'',
                  placeholder:'500', oninput:e=>{ m.dose=e.target.value; saveDraftLocal(); }})),
                L('Unit', pickSel('unit',DOSE_UNITS,'unit')),
                L('Route', pickSel('route',ROUTES,'route')),
                L('Frequency', pickSel('freq',FREQS,'how often')),
                L('Started', el('input',{class:'inp',type:'month',value:m.start||'',
                  oninput:e=>{ m.start=e.target.value; saveDraftLocal(); }})),
                el('button',{class:'rmbtn',type:'button',title:'Remove',
                  onclick:()=>{ draft.meds.splice(i,1); draw(); }},'×'));
            }),
            draft.meds.length? null : el('div',{class:'hint',style:'margin:0 0 10px'},'None recorded.')),
          el('button',{class:'addbtn',type:'button',
            onclick:()=>{ draft.meds.push({agent:'',cls:'',dose:'',unit:'mg',route:'',freq:'',start:''}); draw(); },
            html:ICON.plus+'<span>Add medication</span>'}))),

      el('div',{class:'pcard mt'},
        H('Presentation','presentation'),
        el('div',{class:'fgrid c3'},
          f('Diagnosis','dx',{ph:'e.g. Cervical DDD with radiculopathy'}),
          f('Symptom duration (months)','symptomMonths',{type:'number',ph:'18'}),
          sel('Prior surgery at the index level','priorSurgeryYN',['No','Yes'],false)),
        el('div',{class:'fgrid c2'},
          sel('Kyphosis at the index level','kyphosisYN',['No','Yes'],false),
          sel('Severely collapsed disc (under 50% of adjacent height)','collapsedYN',['No','Yes'],false))),

      el('div',{class:'pcard mt'},
        H('Coverage & setting','coverage'),
        el('div',{class:'fgrid c3'},
          sel('Payer','payer',PAYERS),
          sel('Prior authorization','priorAuth',PA_RESULTS,true,true),
          sel('Setting of care','setting',SETTINGS)),
        draft.priorAuth==='Denied'
          ? el('div',{class:'fgrid c2'}, sel('Denial reason','denialReason',DENIAL_REASONS),
              el('div',{class:'hint',style:'align-self:end'},'Record the appeal and its result on the case page after saving.'))
          : null),

      /* ---------------- construct ---------------- */
      el('div',{class:'sect mt'},
        (curSec='Operative record', el('h2',{id:'sec_operative'},'Operative record — construct builder')),
        el('p',{},'Record each level with its own treatment and implant. The registry classifies the construct, counts the preserved motion segments and flags the adjacent levels for surveillance.')),

      el('div',{class:'row',style:'margin-bottom:14px'},
        el('div',{class:'chips'}, ['Cervical','Lumbar'].map(r=>
          el('button',{class:'chip',type:'button','aria-pressed':String(draft.region===r),
            onclick:()=>{const keep={...draft}; draft=newDraft(r);
              Object.keys(keep).forEach(k=>{ if(k!=='region' && k!=='levels') draft[k]=keep[k]; });
              draw();}},r)))),

      el('div',{class:'grid g21'},
        el('div',{},
          el('div',{class:'levels f','data-key':'levels',id:'fld_levels',tabindex:'-1'},
            el('div',{class:'lvhead'}, el('div',{},'Level'), el('div',{},'Treatment'),
              el('div',{},'Device'), el('div',{},'UDI'), el('div',{})),
            rows),
          el('div',{class:'readout'},
            el('div',{class:'k'},'Derived construct'),
            el('div',{class:'cls'}, c.type),
            el('div',{class:'sig'}, c.signature),
            el('div',{class:'mini'},
              el('div',{}, el('div',{class:'mv'},c.mobile), el('div',{class:'ml'},'motion segments preserved')),
              el('div',{}, el('div',{class:'mv'},c.fused), el('div',{class:'ml'},'segments fused')),
              el('div',{}, el('div',{class:'mv'},c.indexLevels.length), el('div',{class:'ml'},'index levels')),
              el('div',{}, el('div',{class:'mv'},c.adjacent.length), el('div',{class:'ml'},'adjacent at risk')),
              el('div',{}, el('div',{class:'mv'},c.hybrid?'Yes':'No'), el('div',{class:'ml'},'hybrid construct')))),
          saveMsg,
          el('div',{class:'row',style:'margin-top:14px'},
            el('button',{class:'btn',type:'button',onclick:()=>{
              const miss=enrollMissing(draft);
              if(!miss.length) return doSave();
              showMiss=true; saveMsgOpen=true; paintSaveMsg(); updateStatus();
            }},'Save operative record'),
            el('button',{class:'btn sec',type:'button',onclick:()=>{
              draft=newDraft(draft.region); showMiss=false; saveMsgOpen=false; clearDraftLocal(); draw();}},'Clear form'))),

        el('div',{},
          card('Construct preview','Red ring = adjacent segment entering surveillance.',
            spineDiagram({region:draft.region, levels:draft.levels, construct:c}))))
    );
    derive();
    paintSaveMsg();
    updateStatus();
    requestAnimationFrame(()=>{ const tb=document.querySelector('.topbar');
      bar.style.top = (tb && getComputedStyle(tb).display!=='none'? tb.offsetHeight : 0)+'px'; });
  };

  function paintSaveMsg(){
    saveMsg.innerHTML='';
    const miss=enrollMissing(draft);
    if(!saveMsgOpen || !miss.length) return;
    saveMsg.append(el('div',{class:'banner crit',style:'margin-top:14px'},
      el('span',{html:ICON.alert}),
      el('div',{style:'flex:1'},
        el('b',{},`${miss.length} required field${miss.length===1?' is':'s are'} missing.`),
        ' They are outlined in red above. You can fill them in now, or save the case as incomplete and finish it later from the case record.',
        el('div',{class:'row',style:'margin-top:10px;gap:8px'},
          el('button',{class:'btn sm',type:'button',onclick:()=>jumpTo(miss[0].key)},'Go to first missing field'),
          el('button',{class:'btn sec sm',type:'button',onclick:()=>doSave()},'Save as incomplete')))));
  }

  async function doSave(){ await saveDraftAsCase(); }

  /* Enter moves to the next field, the way paper forms are filled */
  wrap.addEventListener('keydown', e=>{
    if(e.key!=='Enter' || e.shiftKey) return;
    const t=e.target;
    if(!(t.matches && t.matches('input.inp, select')) || t.closest('.cbox')) return;
    const all=[...wrap.querySelectorAll('input.inp:not([type=hidden]), select')]
      .filter(n=>!n.disabled && n.offsetParent && !n.closest('.enbar'));
    const i=all.indexOf(t);
    if(i>-1 && all[i+1]){ e.preventDefault(); all[i+1].focus(); }
  });

  draw();
  wrap.prepend(el('div',{class:'banner',style:'margin-bottom:12px;align-items:center'}, el('span',{html:ICON.info}),
    el('div',{style:'flex:1'}, el('b',{},'Full form. '),'Optional details. Required items are on the core enrollment screen.'),
    el('button',{class:'btn sm',type:'button',onclick:()=>go('new')},'Back to enrollment')));
  return wrap;
}

