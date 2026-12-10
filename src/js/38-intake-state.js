/* ============================ iPAD INTAKE ============================
   Front-desk capture for medical assistants on an iPad: read a referral or
   intake sheet, confirm the patient's details with large touch controls,
   attach the films, and hand the patient to the surgeon's queue. The surgeon
   then opens Enroll case with all of this already filled in.
   In this build the queue lives in this browser, and images stay in this tab.
   ===================================================================== */
const ikAppend = (n,...k)=>{ k.flat().forEach(x=>{ if(x!=null && x!==false) n.append(x); }); return n; };
/* confirm() is blocked in some embedded viewers, so destructive taps ask twice instead */
function ikTwoTap(btn, action, prompt){
  if(btn.dataset.armed){ action(); return; }
  const t=btn.textContent; btn.dataset.armed='1'; btn.textContent=prompt||'Tap again to confirm';
  setTimeout(()=>{ if(btn.isConnected && btn.dataset.armed){ delete btn.dataset.armed; btn.textContent=t; } }, 3500);
}
const INTAKE_CUR_KEY = 'gsasg_intake_current_v1';
const INTAKE_Q_KEY   = 'gsasg_intake_queue_v1';
const INTAKE_FILES   = new Map();   /* image id -> {url, file}; never leaves this tab in the demo */
const INTAKE_REQ = [
  ['name','Full name'],['dob','Date of birth'],['sexAtBirth','Sex at birth'],
  ['phone','Mobile phone'],['region','Spine region'],['doctorInCharge','Surgeon'],
];
const IK_TIMEPOINTS = ['Pre-op','6 weeks','3 months','6 months','1 year','2 years'];
const IK_SLOTS = {
  Cervical:[['ap','AP'],['lat','Neutral lateral'],['flex','Flexion lateral'],['ext','Extension lateral'],
            ['mri','MRI',true],['other','Other',true]],
  Lumbar:  [['ap','AP'],['lat','Neutral lateral'],['flex','Flexion lateral'],['ext','Extension lateral'],
            ['long','Standing full-length',true],['mri','MRI',true],['other','Other',true]],
};
const IK_SAMPLE = `NEUROSURGICAL SPINE GROUP — NEW PATIENT REFERRAL
Date: 11/24/2026
Patient: Brennan, Daniel James
DOB: 07/22/1971     Sex: Male     MRN: NSG-204817
Phone: (310) 555-0147     Email: dbrennan.demo@example.com
Address: 2210 Ocean Park Blvd, Santa Monica, CA 90405
Primary insurance: Blue Shield of California PPO
Referred by: Dr. K. Tanaka (PM&R)
Vitals: Ht 5'11"   Wt 192 lb   BP 128/82
Ethnicity: Not Hispanic or Latino     Race: White
Preferred language: English

Reason for referral: Cervical radiculopathy, C5-C6 and C6-C7, with neck pain.
HPI: 55-year-old man with 14 months of left arm pain and numbness in the C6 distribution.
Failed 4 months of physical therapy and two epidural steroid injections.
MRI 10/2026 shows C5-C6 and C6-C7 foraminal stenosis.`;

let intake = null, intakeStep = 0, intakeUnits = 'us', intakeDocText = '', intakeSent = null, intakeFillMsg = null;
let intakeReadText = '';   /* the part of the text box already read */

function newIntake(){
  return {id:'IN-'+Date.now().toString(36).toUpperCase(), created:new Date().toISOString(),
    by: currentUser? currentUser.name : '', site: SITES[0]||'',
    name:'', dob:'', sexAtBirth:'', mrn:'', phone:'', email:'', address:'',
    textOk:'Yes', language:'English',
    heightCm:'', weightKg:'', ethnicity:'', race:'', payer:'', referrer:'',
    doctorInCharge: scopedSurgeons()[0]||'', region:'', dx:'', symptomMonths:'',
    tobaccoStatus:'', tobaccoPackYears:'', alcoholStatus:'', cannabisStatus:'', comorbidities:[], meds:[],
    priorAuth:'', setting:'', surgery:{date:'', levels:{}},
    ioComp:'', losNights:'', priorSpine:'', wcLit:'', comorbiditiesNo:[], diabetesInsulin:'', consentSigned:'', ebl:'',
    timepoint:'Pre-op', studyDate:'', images:[], docs:[], auto:{}};
}
function intakeLoad(){ try{ const s=localStorage.getItem(INTAKE_CUR_KEY); const o=s&&JSON.parse(s); return o&&o.id? Object.assign(newIntake(), o) : null; }catch(e){ return null; } }
function smokeLabel(c){ const t=(c.substances&&c.substances.tobacco&&c.substances.tobacco.status)||c.tobaccoStatus; return t==='Former'?'Former smoker':t==='Never'?'Never smoked':(t==='Current'||c.smoker)?'Current smoker':'Non-smoker'; }
function intakeSave(){ try{ localStorage.setItem(INTAKE_CUR_KEY, JSON.stringify(intake)); }catch(e){} }
function intakeQueue(){ try{ const q=JSON.parse(localStorage.getItem(INTAKE_Q_KEY)||'[]'); return Array.isArray(q)? q : []; }catch(e){ return []; } }
function intakeQueueSet(q){ try{ localStorage.setItem(INTAKE_Q_KEY, JSON.stringify(q)); }catch(e){} }
function intakeQueueRemove(id){ intakeQueueSet(intakeQueue().filter(x=>x.id!==id)); }
function intakeVisibleQueue(){ return intakeQueue().filter(x=>isINI() || !x.site || x.site===currentUser.scope); }
function intakeMissing(it){ return INTAKE_REQ.filter(([k])=>!(it[k]!=null && String(it[k]).trim()!=='')); }

