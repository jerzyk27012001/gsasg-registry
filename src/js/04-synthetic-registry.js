/* ---------------------- synthetic registry ------------------------ */
/* Construct templates, weighted so the registry looks like a real motion-
   preservation practice: mostly cervical ADR, a real hybrid tail, a fusion arm. */
const TEMPLATES = [
  {w:20, region:'Cervical', build:()=>{const l=pick(['C4-C5','C5-C6','C6-C7']);return {[l]:{tx:'adr'}};}},
  {w:13, region:'Cervical', build:()=>({'C5-C6':{tx:'adr'},'C6-C7':{tx:'adr'}})},
  {w:5,  region:'Cervical', build:()=>({'C4-C5':{tx:'adr'},'C5-C6':{tx:'adr'},'C6-C7':{tx:'adr'}})},
  {w:7,  region:'Cervical', build:()=>({'C5-C6':{tx:'adr'},'C6-C7':{tx:'fusion'}})},
  {w:4,  region:'Cervical', build:()=>({'C6-C7':{tx:'adr'},'C7-T1':{tx:'fusion'}})},
  {w:6,  region:'Cervical', build:()=>({'C5-C6':{tx:'fusion'},'C6-C7':{tx:'fusion'}})},
  {w:11, region:'Lumbar',   build:()=>{const l=pick(['L4-L5','L5-S1']);return {[l]:{tx:'adr'}};}},
  {w:6,  region:'Lumbar',   build:()=>({'L4-L5':{tx:'adr'},'L5-S1':{tx:'adr'}})},
  {w:8,  region:'Lumbar',   build:()=>({'L4-L5':{tx:'facet'}})},
  {w:5,  region:'Lumbar',   build:()=>({'L4-L5':{tx:'facet'},'L5-S1':{tx:'adr'}})},
  {w:4,  region:'Lumbar',   build:()=>({'L4-L5':{tx:'adr'},'L5-S1':{tx:'fusion'}})},
  {w:3,  region:'Lumbar',   build:()=>({'L3-L4':{tx:'dynamic'},'L4-L5':{tx:'dynamic'}})},
  {w:8,  region:'Lumbar',   build:()=>({'L4-L5':{tx:'fusion'}})},
];
const TPOOL = TEMPLATES.flatMap(t=>Array(t.w).fill(t));

/* Seed the safety record. Perioperative events at published incidences, plus
   the events the rest of this case already implies — a reoperation, symptomatic
   adjacent segment disease and motion-restricting ossification are all reportable
   adverse events, so the safety table has to agree with the outcome tables. */
function seedAEs(c){
  const out=[]; const d0=c.date.getTime();
  const on = (lo,hi)=> new Date(d0+ri(lo,hi)*864e5).toISOString().slice(0,10);
  const add = (type,onset,severity,serious,related,action,outcome,resolved)=>
    out.push({type,onset,severity,serious,related,action,outcome,resolved:resolved||'',
      reported: serious==='Yes'?'Yes':'No', narrative:'', seeded:true});
  const isC = c.region==='Cervical';
  if(isC && chance(.16)) add('Dysphagia', on(0,3), 'Grade 1 — mild','No','Possibly related',
      'None','Resolved', new Date(d0+ri(14,70)*864e5).toISOString().slice(0,10));
  if(isC && chance(.045)) add('Dysphonia / hoarseness', on(0,3),'Grade 1 — mild','No','Possibly related',
      'None','Resolved', new Date(d0+ri(20,120)*864e5).toISOString().slice(0,10));
  if(chance(.016)) add('Dural tear / CSF leak', on(0,1),'Grade 2 — moderate','No','Unrelated',
      'Medical management','Resolved', new Date(d0+ri(3,21)*864e5).toISOString().slice(0,10));
  if(chance(.012)) add('Superficial surgical site infection', on(5,24),'Grade 2 — moderate','No',
      'Unlikely related','Medical management','Resolved', new Date(d0+ri(25,60)*864e5).toISOString().slice(0,10));
  if(chance(.008)) add('Deep vein thrombosis', on(2,21),'Grade 2 — moderate','No','Unrelated',
      'Medical management','Resolved','');
  if(chance(.013)) add('New or worsened radiculopathy', on(1,60),'Grade 2 — moderate','No',
      'Possibly related','Physical therapy', chance(.6)?'Resolved':'Ongoing','');
  if(chance(.006)) add('New neurological deficit', on(0,2),'Grade 3 — severe','Yes','Possibly related',
      'Medical management', chance(.5)?'Resolved with sequelae':'Ongoing','');
  if(c.hoGrade>=3) add('Motion-restricting heterotopic ossification',
      new Date(d0+ri(400, Math.max(500,c.daysSince))*864e5).toISOString().slice(0,10),
      'Grade 2 — moderate','No','Probably related','None','Ongoing','');
  if(c.asd) add('Adjacent segment disease',
      new Date(d0+TP[c.asdTp||'5y'].days*864e5).toISOString().slice(0,10),
      'Grade 2 — moderate','No','Possibly related', chance(.4)?'Injection':'Physical therapy','Ongoing','');
  if(c.reop) add('Unplanned reoperation',
      new Date(d0+(TP[c.reop.tp]?TP[c.reop.tp].days:365)*864e5).toISOString().slice(0,10),
      'Grade 3 — severe','Yes',
      /migrat|subsid|loosen|fracture|wear/i.test(c.reop.reason||'')?'Probably related':'Possibly related',
      'Reoperation','Resolved with sequelae','');
  return out.sort((a,b)=>a.onset<b.onset?-1:1);
}
function makeCase(i){
  const t = pick(TPOOL);
  const levels = t.build();
  const region = t.region;
  for(const k of Object.keys(levels)){
    const tx = levels[k].tx;
    const dl = deviceList(tx, region);
    if(dl.length){ const d=pick(dl); levels[k].device=d[0]; levels[k].mfr=d[1];
      levels[k].udi = `(01)0${ri(10000000,99999999)}${ri(100,999)}(17)2${ri(70,99)}0${ri(1,9)}`; }
  }
  const c = classify(levels);
  /* surgery date spread over the last 11 years so the 10-yr column is populated */
  const daysAgo = Math.round(rr(40, 4015));
  const dt = new Date(Date.now()-daysAgo*864e5);
  const age = ri(28,69);
  const motionCase = c.mobile>0 && c.family!=='fusion' && c.family!=='decomp';

  /* --- PROMs: baseline + decaying follow-up capture --- */
  const isCerv = region==='Cervical';
  const base = {
    primary: isCerv? Math.round(rr(32,62)) : Math.round(rr(38,68)),  // NDI or ODI
    axial:   +rr(5.5,9).toFixed(1),   // NRS neck/back
    limb:    +rr(4.5,9).toFixed(1),   // NRS arm/leg
    eq5d:    +rr(0.28,0.56).toFixed(2),
  };
  /* progressive loss of motion in a subset, so retained ROM is continuous
     rather than a binary mobile/ankylosed split. In this synthetic model decay
     stands for how well the construct tracks: a level that moves off-axis loads
     the facets, ossifies, stiffens and does worse. That is the hypothesis the
     registry exists to test, so it is the hypothesis the demo data encodes. */
  const decay = chance(.42)? rr(0.84,0.975) : 1;
  const offAxis = clamp((1-decay)/0.16, 0, 1);          // 0 = tracks true, 1 = worst
  /* responder or not: ~78% achieve MCID overall, fewer among the off-axis */
  const responder = chance((motionCase?0.84:0.72) - (motionCase? 0.46*offAxis : 0));
  const gain = (responder? rr(0.62,0.86) : rr(0.12,0.38)) - (motionCase? 0.20*offAxis : 0);

  const proms={}, radio={};
  let ankylosed=false, hoGrade=0, asd=false, asdTp=null, reop=null;
  const preRom = isCerv? +rr(6.5,11.5).toFixed(1) : +rr(5.0,9.0).toFixed(1);

  for(const tp of TIMEPOINTS){
    if(tp.days>daysAgo) break;              // not yet due
    const yrs = tp.days/365;
    /* capture probability — the attrition curve this registry fights */
    const pcap = tp.k==='pre'?1 : tp.k==='6w'?0.95 : tp.k==='3m'?0.93 : tp.k==='6m'?0.90
               : tp.k==='1y'?0.87 : tp.k==='2y'?0.80 : tp.k==='3y'?0.74
               : tp.k==='5y'?0.68 : tp.k==='7y'?0.60 : 0.52;
    if(tp.k!=='pre' && !chance(pcap)) continue;

    if(tp.k==='pre'){
      proms.pre={...base};
    } else {
      const ramp = Math.min(1, tp.days/140);                 // most gain by ~4-5 mo
      const drift = 1 - Math.min(0.17, Math.max(0, (yrs-2))*0.035); // slow late drift
      const g = gain*ramp*drift;
      proms[tp.k]={
        primary: Math.max(0, Math.round(base.primary*(1-g)+rr(-3,3))),
        axial:   Math.max(0, +(base.axial*(1-g)+rr(-.7,.7)).toFixed(1)),
        limb:    Math.max(0, +(base.limb*(1-g*1.05)+rr(-.7,.7)).toFixed(1)),
        eq5d:    Math.min(1, +(base.eq5d+(0.92-base.eq5d)*g*0.86+rr(-.04,.04)).toFixed(2)),
        satisfied: responder? chance(0.93) : chance(0.42),
        workStatus: pick(responder?['Original job','Original job','Original job','Modified duties']:['Modified duties','Not working','Original job']),
      };
    }

    if(!tp.radio) continue;
    if(tp.k==='pre'){ radio.pre={rom:Object.fromEntries(c.indexLevels.map(l=>[l,preRom+ +rr(-1,1).toFixed(1)])),ho:0,asd:false}; continue; }
    /* ROM: modest rise to 24 mo, then decline — matches the published pattern */
    let f = yrs<=2 ? 1+0.11*Math.min(yrs,2)/2 : 1.11-0.042*(yrs-2);
    f *= Math.pow(decay, yrs);
    /* Ossification and ankylosis are downstream of how the level tracks, so a
       construct that moves off-axis is the one that stiffens and ossifies. */
    if(!ankylosed && motionCase && yrs>=2 && chance(0.050*(yrs-1)*(0.45+2.4*offAxis))) ankylosed=true;
    if(hoGrade<4 && isCerv && motionCase && yrs>=1 && chance(0.15+0.32*offAxis)) hoGrade=Math.min(4,hoGrade+ri(1,2));
    if(!asd && yrs>=2 && chance(0.055*(yrs-1))){ asd=true; asdTp=tp.k; }
    const rom={};
    for(const l of c.indexLevels){
      if(TX[levels[l].tx].motion===false){ rom[l]=0; continue; }
      if(levels[l].tx==='decomp'){ rom[l]=+Math.max(1.5,preRom*f*rr(.9,1.1)).toFixed(1); continue; }
      rom[l]= ankylosed ? +rr(0.3,2.4).toFixed(1)
                        : +Math.max(0.4, preRom*f*rr(0.84,1.16)).toFixed(1);
    }
    radio[tp.k]={rom, ho:hoGrade, asd, migration: chance(0.025), subsidence: chance(0.03)};
  }
  if(chance(0.075)){
    const pool = TIMEPOINTS.filter(t=>t.days>120 && t.days<=daysAgo);
    if(pool.length) reop={tp:pick(pool).k, reason:pick(['Adjacent segment surgery','Device revision','Supplemental fixation','Decompression at index level','Implant removal'])};
  }

  /* anthropometrics — height and weight are captured, BMI is always derived */
  const sex = chance(.52)?'F':'M';
  const heightCm = sex==='F'? Math.round(rr(152,176)) : Math.round(rr(165,190));
  const weightKg = Math.round(rr(18.5,33) * Math.pow(heightCm/100,2));
  const dob = new Date(dt.getTime() - age*365.25*864e5 - ri(0,364)*864e5);

  let _site;
  const rec = {
    id:'GSASG-'+String(1000+i),
    name: pick(FIRSTNAMES)+' '+pick(SURNAMES),
    dob, sex, heightCm, weightKg,
    sexAtBirth: sex==='F'?'Female':'Male',
    genderIdentity: sex==='F'?'Woman':'Man',
    phone: '(555) '+ri(200,989)+'-'+String(ri(1000,9999)),
    email: 'patient'+ri(1000,9999)+'@example.com',
    address: ri(100,9899)+' '+pick(['Ocean','Wilshire','Montana','Pico','Lincoln','Barrington'])+
      ' '+pick(['Blvd','Ave','St'])+', '+pick(['Santa Monica','Los Angeles','Culver City','Torrance'])+', CA '+ri(90001,90899),
    referrer: pick(['Dr. L. Prasad (PM&R)','Dr. S. Okonkwo (Neurology)','Self-referred','Dr. M. Byrne (Primary care)']),
    enrolled: true,
    trial: chance(.17)? {participating:true, name:pick(TRIALS), nct:'NCT0'+ri(4000000,5999999),
      arm:pick(['Investigational','Control','Registry arm'])} : {participating:false},
    comorbidities: (()=>{const n=ri(0,4),p=[...COMORBIDITIES];const out=[];
      for(let k=0;k<n;k++) out.push(...p.splice(Math.floor(rnd()*p.length),1)); return out;})(),
    substances: (()=>{
      const tob=pick([TOBACCO[0],TOBACCO[0],TOBACCO[1],TOBACCO[2]]);
      return {
        tobacco:{status:tob, packYears: tob==='Never'?null:ri(2,40), years: tob==='Never'?null:ri(3,35)},
        alcohol:{status:pick(ALCOHOL), years: chance(.7)? ri(2,40):null},
        cannabis:{status:pick([CANNABIS[0],CANNABIS[0],CANNABIS[0],CANNABIS[2],CANNABIS[4]]), years: chance(.3)? ri(1,25):null},
        other:{status:pick([OTHER_DRUGS[0],OTHER_DRUGS[0],OTHER_DRUGS[0],OTHER_DRUGS[1]]), years:null},
      };})(),
    meds: (()=>{const out=[];
      if(chance(.72)) out.push({cls:'NSAID',detail:'Daily',months:ri(2,48)});
      if(chance(.30)) out.push({cls:'Neuropathic agent',detail:'Gabapentin 300–900 mg',months:ri(1,24)});
      if(chance(.26)) out.push({cls:'Muscle relaxant',detail:'PRN',months:ri(1,18)});
      if(chance(.22)) out.push({cls:'Corticosteroid (injected)',detail:String(ri(1,3))+' injections',months:ri(1,12)});
      if(chance(.12)) out.push({cls:'Corticosteroid (oral)',detail:'Taper courses',months:ri(1,6)});
      if(chance(.09)) out.push({cls:'Bone agent',detail:'Bisphosphonate',months:ri(6,60)});
      return out;})(),
    tests: [],
    visitsExtra: [],
    /* external linkage: the registry's defence against reoperations that
       happened somewhere it cannot see */
    external: (()=>{
      const linked = chance(.86);
      const ev=[];
      if(linked && chance(.028)) ev.push({
        date:new Date(dt.getTime()+ri(400, Math.max(500,daysAgo))*864e5).toISOString().slice(0,10),
        type:pick(OUTSIDE_EVENTS), facility:pick(['Out-of-network hospital','Another health system','Ambulatory surgery center']),
        source:pick([OUTSIDE_SOURCES[0],OUTSIDE_SOURCES[0],OUTSIDE_SOURCES[1],OUTSIDE_SOURCES[3]]),
      });
      return {linked, lastChecked:linked? new Date(Date.now()-ri(5,80)*864e5):null,
        outsideEvents:ev, ndiChecked:linked, vitalStatus: chance(.02)?'Deceased':'Alive'};
    })(),
    queries: (()=>{
      const n = chance(.26)? ri(1,2) : 0, out=[];
      for(let k=0;k<n;k++){
        const open = chance(.55);
        out.push({id:'Q'+ri(1000,9999), field:pick(['Segmental ROM C5-C6','ODI at 2 yr','Implant UDI',
            'Height','HO grade','Adverse event severity','Operative time']),
          section:pick(['s_align','s_prom','s_construct','s_top','s_ae']),
          reason:pick(QUERY_REASONS),
          raised:new Date(Date.now()-ri(3,120)*864e5).toISOString().slice(0,10),
          raisedBy:'Data management', status: open?'Open':'Resolved',
          response: open? null : pick(['Corrected from source document','Confirmed as entered','Value re-measured','Record updated']),
        });
      }
      return out;
    })(),
    audit: (()=>{
      const base=new Date(dt.getTime()+ri(1,20)*864e5);
      return [
        {ts:base.toISOString().slice(0,16).replace('T',' '), user:'coordinator@nsg', action:'Case created', field:'—', from:'—', to:'—'},
        {ts:new Date(base.getTime()+864e5).toISOString().slice(0,16).replace('T',' '),
         user:'coordinator@nsg', action:'Operative record entered', field:'construct', from:'—', to:'recorded'},
      ];
    })(),
    ethnicity: chance(.22)? ETHNICITY[0] : (chance(.95)? ETHNICITY[1] : ETHNICITY[2]),
    race: pick([RACE[4],RACE[4],RACE[4],RACE[1],RACE[2],RACE[5],RACE[6]]),
    education: chance(.85)? pick(EDUCATION) : null,
    workType: chance(.9)? pick(WORK_TYPE) : null,
    consent: {given:true, version:'GSASG-ICF v0.1', date:new Date(dt.getTime()-ri(3,30)*864e5),
      imaging:true, industryShare:chance(.88), recontactYears:10},
    diabetes: chance(.14), osteoporosis: chance(.09),
    tScore: chance(.55)? +rr(-2.9,0.8).toFixed(1) : null,
    workersComp: chance(.11), litigation: chance(.06),
    preopOpioid: chance(.38),
    symptomMonths: ri(4,60),
    mrn:'•••'+ri(100,999),
    site: (_site = i%7===0? pick(SITES) : (chance(.52)? SITES[0] : pick(SITES))),
    /* Same random draws as before, so the rest of the synthetic cohort is
       unchanged; the draw is then mapped onto a surgeon who works at this site. */
    surgeon: (()=>{
      const list = surgeonsAt(_site);
      if(chance(.45)) return list[0];
      const x = pick(SURGEONS);
      return list[SURGEONS.indexOf(x) % list.length];
    })(),
    age,
    smoker: chance(.17), priorSurgery: chance(.21),
    dx: region==='Cervical'
        ? pick(['Cervical DDD with radiculopathy','Cervical DDD with myelopathy','Herniated disc with radiculopathy'])
        : pick(['Lumbar DDD, discogenic pain','Grade I degenerative spondylolisthesis with stenosis','Lumbar stenosis','Recurrent disc herniation']),
    region, levels, construct:c, date:dt, daysSince:daysAgo,
    proms, radio, reop, responder, ankylosed, hoGrade, asd, asdTp, preRom, decay,
  };
  rec.aes = seedAEs(rec);
  /* Randomized trials report similar or slightly better patient-reported
     outcomes after disc replacement than after fusion. Scale the synthetic
     fusion arm's improvement to match, after the random draws are made. */
  if(rec.construct.family==='fusion' && rec.proms.pre){
    const pre=rec.proms.pre.primary;
    Object.keys(rec.proms).forEach(k=>{ if(k==='pre') return;
      const v=rec.proms[k]; v.primary = Math.round(pre - (pre - v.primary)*0.74); });
  }
  /* Real registries lose patients over time, and a patient who stops answering
     usually stays lost. About one in four patients here drops out for good after
     6 months to 3 years, and the rest miss some questionnaires, giving roughly
     two thirds captured at 1 year and under 60% at 2 years. Chosen by a fixed
     hash of the case number, so the rest of the synthetic cohort is unchanged. */
  { const hh = n => ((i*7919 + n*104729 + 17)*2654435761>>>0)%100;
    const dropAfter = hh(1)<26? ['6m','1y','2y','3y'][hh(2)%4] : null;
    const miss = {'6w':14,'3m':16,'6m':18,'1y':20,'2y':22,'3y':24,'5y':26,'7y':28,'10y':30};
    let dropped=false;
    TIMEPOINTS.forEach((t,ti)=>{ if(t.k==='pre') return;
      if(dropped || hh(10+ti)<miss[t.k]){ delete rec.proms[t.k]; }
      if(t.k===dropAfter) dropped=true; });
    rec.lostAfter = dropAfter; }
  /* About one in ten patients with a BMI of 27 or more is on a GLP-1 drug.
     Chosen by a fixed hash of the case number rather than the random stream,
     so adding it changes nothing else in the synthetic cohort. */
  { const b=bmiFrom(rec.heightCm, rec.weightKg), h=((i+7)*2654435761>>>0)%100;
    if(b!=null && b>=27 && h<22){
      const sema = h%3!==0;
      rec.meds.push(sema
        ? {agent:'Semaglutide (Ozempic, Wegovy)', cls:'GLP-1 receptor agonist', dose:h%2?'1':'0.5', unit:'mg', route:'SC', freq:'Weekly', months:3+h%20}
        : {agent:'Tirzepatide (Mounjaro, Zepbound)', cls:'GLP-1 receptor agonist', dose:'5', unit:'mg', route:'SC', freq:'Weekly', months:2+h%14});
    } }
  return rec;
}
const DEMO_CASES = Array.from({length:112},(_,i)=>makeCase(i));
const ALL_CASES = (window.GSASG_CONFIG && window.SupabaseLib)? [] : DEMO_CASES;
let CASES = ALL_CASES;   /* every screen reads CASES, so narrowing it scopes the whole app */

