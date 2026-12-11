// Stress test for the note reader: each field written the many ways real notes,
// EHR printouts (Epic, Cerner, DrChrono, athena), referral letters, dictations and
// phone photos (OCR slips) write it. Prints the catch rate per field and every miss.
//   node test/stress.test.mjs            report, exit 1 if below the floor
//   node test/stress.test.mjs --all      also list passing cases
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const vc=new VirtualConsole();
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window; await new Promise(r=>setTimeout(r,400));
const parse = t => { w.__t=t; return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(w.eval('ikParse(__t)')).map(([k,v])=>[k,v.v])))); };
const digits = s => String(s||'').replace(/\D/g,'');

/* [field, text, expected]; expected is a value, a function(result) -> bool, or null (must NOT be found) */
const has = (k, x) => r => Array.isArray(r[k]) && r[k].includes(x);
const lv = (level, tx, device) => r => r.surgery && r.surgery.levels[level] && r.surgery.levels[level].tx===tx && (!device || r.surgery.levels[level].device===device);
const C = [
  // ---------------- weight ----------------
  ['weightKg','Weight: 142 lbs','64.4'], ['weightKg','Wt: 64.4 kg','64.4'], ['weightKg','Wt 142 lb','64.4'],
  ['weightKg','WEIGHT: 142 LBS','64.4'], ['weightKg','Wt 142lbs','64.4'], ['weightKg','Weight 142.0 lb (64.4 kg)','64.4'],
  ['weightKg','Vitals: BP 132/84, HR 72, Ht 5\'5", Wt 142 lbs, BMI 23.6','64.4'],
  ['weightKg','BP 132/84 | Pulse 72 | Ht 1.651 m (5\' 5") | Wt 64.4 kg (142 lb) | BMI 23.63 kg/m2','64.4'],
  ['weightKg','Wt 142 lb 3.2 oz','64.5'], ['weightKg','Weight: 142 lb 3 oz','64.5'],
  ['weightKg','She weighs 142 pounds.','64.4'], ['weightKg','weighs about 142 lbs','64.4'],
  ['weightKg','Wt (lb): 142','64.4'], ['weightKg','Weight (kg): 64.4','64.4'], ['weightKg','Weight\t142 lb','64.4'],
  ['weightKg','Wt: 142#','64.4'], ['weightKg','Body weight 64.4 kg','64.4'], ['weightKg','Weight: 64.4kg','64.4'],
  ['weightKg','Wt 142 Ib','64.4'], ['weightKg','Wt 142 |b','64.4'], ['weightKg','Wt 142 Ilb','64.4'], ['weightKg','Vitals: Ht 5’5” Wt 142 lb BMI 23.6','64.4'], ['weightKg','Wt 142 1b','64.4'], ['weightKg','Wt. 142 lb.','64.4'],
  ['weightKg','Weight: 142','64.4'], ['weightKg','Vitals: Ht 165 cm, Wt 64 kg, BMI 23.5','64.0'],
  ['weightKg','Height 5\'5" Weight 142 lbs BMI 23.6','64.4'], ['weightKg','Wt: 142.4 lb','64.6'],
  // ---------------- height ----------------
  ['heightCm','Height: 165 cm','165.0'], ['heightCm','Ht: 65 in','165.1'], ['heightCm','Height 5 ft 5 in','165.1'],
  ['heightCm','5 feet 5 inches tall','165.1'], ['heightCm','Height: 5\'5\'\'','165.1'], ['heightCm','Ht 5’ 5”','165.1'],
  ['heightCm','Ht 5\'5"','165.1'], ['heightCm','Ht 1.651 m (5\' 5")','165.1'], ['heightCm','Height: 1.65 m','165.0'],
  ['heightCm','HEIGHT: 5 FT 5 IN','165.1'], ['heightCm','Ht: 5\' 5"','165.1'], ['heightCm','Height (in): 65','165.1'],
  ['heightCm','5\'5", 142 lb','165.1'], ['heightCm','Ht 165cm','165.0'], ['heightCm','Height: 5-5','165.1'],
  // ---------------- date of birth ----------------
  ['dob','DOB: 03/14/1968','1968-03-14'], ['dob','DOB: 3/14/68','1968-03-14'], ['dob','D.O.B. 03-14-1968','1968-03-14'],
  ['dob','Date of Birth: March 14, 1968','1968-03-14'], ['dob','DOB 14-Mar-1968','1968-03-14'], ['dob','Birthdate: 1968-03-14','1968-03-14'],
  ['dob','born 3/14/1968','1968-03-14'], ['dob','Jane Doe (DOB 03/14/1968)','1968-03-14'], ['dob','DOB:03/14/1968','1968-03-14'],
  ['dob','Patient DOB: 03/14/1968','1968-03-14'], ['dob','DOB: Mar 14 1968','1968-03-14'], ['dob','Date of birth 14 March 1968','1968-03-14'],
  ['dob','Doe, Jane  58 y.o. female  3/14/1968','1968-03-14'], ['dob','D0B: 03/14/1968','1968-03-14'], ['dob','DOB 03.14.1968','1968-03-14'],
  // ---------------- name ----------------
  ['name','Patient Name: Jane Doe','Jane Doe'], ['name','Name: DOE, JANE','Jane Doe'], ['name','Patient: Jane M. Doe','Jane M. Doe'],
  ['name','Pt: Doe, Jane','Jane Doe'], ['name','RE: Jane Doe\nDOB: 03/14/1968','Jane Doe'], ['name','Re: Doe, Jane M (DOB 3/14/1968)','Jane M Doe'],
  ['name','Patient: Jane Doe (MRN 123456)','Jane Doe'], ['name','Jane Doe is a 58-year-old female who presents with neck pain.','Jane Doe'],
  ['name','Patient Name: DOE, JANE M  MRN: 123','Jane M Doe'], ['name','PATIENT: DOE, JANE','Jane Doe'],
  ['name','Ms. Jane Doe is a 58 y/o F','Jane Doe'], ['name','Patient: Jane Doe, 58F','Jane Doe'],
  // ---------------- sex ----------------
  ['sexAtBirth','Sex: Female','Female'], ['sexAtBirth','Gender: F','Female'], ['sexAtBirth','58 yo female','Female'],
  ['sexAtBirth','58 y/o F with neck pain','Female'], ['sexAtBirth','58F with cervical radiculopathy','Female'],
  ['sexAtBirth','58-year-old woman','Female'], ['sexAtBirth','Sex at birth: female','Female'], ['sexAtBirth','Legal Sex: F','Female'],
  ['sexAtBirth','62 y.o. male','Male'], ['sexAtBirth','62M presents','Male'], ['sexAtBirth','Sex: M','Male'], ['sexAtBirth','a 62-year-old gentleman','Male'],
  // ---------------- MRN ----------------
  ['mrn','MRN: 123456','123456'], ['mrn','MRN #123456','123456'], ['mrn','Medical Record Number: 123456','123456'],
  ['mrn','Chart #: 98765','98765'], ['mrn','Patient ID: NSG-1234','NSG-1234'], ['mrn','MRN 00123456','00123456'],
  // ---------------- phone / email ----------------
  ['phone','Phone: (310) 555-0193',r=>digits(r.phone)==='3105550193'], ['phone','Cell: 310.555.0193',r=>digits(r.phone)==='3105550193'],
  ['phone','Mobile 310-555-0193',r=>digits(r.phone)==='3105550193'], ['phone','Home Phone: 3105550193',r=>digits(r.phone)==='3105550193'],
  ['phone','Tel: +1 310 555 0193',r=>digits(r.phone).endsWith('3105550193')], ['phone','Cell Phone: (310)555-0193',r=>digits(r.phone)==='3105550193'],
  ['email','Email: jane.doe@example.com','jane.doe@example.com'], ['email','E-mail: JANE.DOE@EXAMPLE.COM',r=>String(r.email).toLowerCase()==='jane.doe@example.com'],
  // ---------------- payer ----------------
  ['payer','Insurance: Medicare','Medicare'], ['payer','Primary Ins: Aetna PPO','Commercial'], ['payer','Payer: Kaiser Permanente','Commercial'],
  ['payer','Coverage: Medi-Cal','Medicaid'], ['payer','Ins: BCBS','Commercial'], ['payer','Primary insurance: Humana Medicare Advantage','Medicare Advantage'],
  ['payer','Insurance: Workers Comp - Zenith','Workers\' compensation'], ['payer','Primary Payer: UnitedHealthcare','Commercial'],
  // ---------------- tobacco ----------------
  ['tobaccoStatus','Tobacco use: Never','Never'], ['tobaccoStatus','Smoking status: Current Every Day Smoker','Current'],
  ['tobaccoStatus','Smoking Status: Former Smoker','Former'], ['tobaccoStatus','Never smoker','Never'], ['tobaccoStatus','Quit smoking in 2010','Former'],
  ['tobaccoStatus','smokes 1 ppd','Current'], ['tobaccoStatus','Denies tobacco use','Never'], ['tobaccoStatus','Nonsmoker.','Never'],
  ['tobaccoStatus','Ex-smoker','Former'], ['tobaccoStatus','Tobacco: none','Never'], ['tobaccoStatus','Tobacco Use: Former, quit date 2010','Former'],
  ['tobaccoStatus','Smoking: never','Never'], ['tobaccoStatus','Smokeless tobacco: never. Smoking status: Never','Never'],
  ['tobaccoStatus','Tobacco: Current, 1/2 ppd','Current'], ['tobaccoStatus','She smokes half a pack a day','Current'],
  ['tobaccoPackYears','20 pack-year history','20'], ['tobaccoPackYears','20 pack years','20'], ['tobaccoPackYears','20 PY','20'],
  ['tobaccoPackYears','1 ppd x 20 years','20'], ['tobaccoPackYears','15 pk-yr','15'], ['tobaccoPackYears','Pack years: 30','30'],
  // ---------------- alcohol ----------------
  ['alcoholStatus','Alcohol use: No','Never'], ['alcoholStatus','Alcohol: none','Never'], ['alcoholStatus','drinks socially','Occasional (≤ 2 /wk)'],
  ['alcoholStatus','EtOH: occasional','Occasional (≤ 2 /wk)'], ['alcoholStatus','2 beers per day','Heavy (≥ 8 /wk)'],
  ['alcoholStatus','Alcohol use: Yes, 3 drinks/week','Moderate (3–7 /wk)'], ['alcoholStatus','Denies EtOH','Never'], ['alcoholStatus','no ETOH','Never'],
  ['alcoholStatus','Quit drinking 5 years ago','Former, now abstinent'], ['alcoholStatus','Alcohol: rarely','Occasional (≤ 2 /wk)'],
  ['alcoholStatus','EtOH 2-3 glasses wine/wk','Moderate (3–7 /wk)'], ['alcoholStatus','Alcohol use: Never','Never'],
  // ---------------- cannabis ----------------
  ['cannabisStatus','Marijuana: no','Never'], ['cannabisStatus','No marijuana use','Never'], ['cannabisStatus','Denies drug use','Never'],
  ['cannabisStatus','Uses cannabis daily for pain','Daily'], ['cannabisStatus','Drug use: Never','Never'], ['cannabisStatus','Illicit drugs: denies','Never'],
  ['cannabisStatus','smokes marijuana on weekends','Occasional'], ['cannabisStatus','Cannabis: none','Never'],
  // ---------------- conditions ----------------
  ['comorbidities','PMH: DM2, HTN, HLD',r=>has('comorbidities','Diabetes mellitus')(r)&&has('comorbidities','Hypertension')(r)],
  ['comorbidities','Type 2 diabetes',has('comorbidities','Diabetes mellitus')], ['comorbidities','T2DM on metformin',has('comorbidities','Diabetes mellitus')],
  ['comorbidities','CAD s/p stent 2019',has('comorbidities','Coronary artery disease')], ['comorbidities','OSA on CPAP',has('comorbidities','Sleep apnea')],
  ['comorbidities','Osteoporosis on alendronate',has('comorbidities','Osteoporosis / osteopenia')], ['comorbidities','hypothyroid',has('comorbidities','Thyroid disease')],
  ['comorbidities','Depression/anxiety',r=>has('comorbidities','Depression')(r)&&has('comorbidities','Anxiety disorder')(r)],
  ['comorbidities','RA on methotrexate',has('comorbidities','Rheumatoid arthritis')], ['comorbidities','CKD stage 3',has('comorbidities','Chronic kidney disease')],
  ['comorbidities','Obesity (BMI 34)',has('comorbidities','Obesity (BMI ≥ 30)')], ['comorbidities','history of breast cancer',has('comorbidities','Malignancy (current or prior)')],
  ['comorbidities','Past Medical History:\n- Hypertension\n- Diabetes mellitus type 2',r=>has('comorbidities','Diabetes mellitus')(r)&&has('comorbidities','Hypertension')(r)],
  ['comorbidities','Diabetes: No',r=>!has('comorbidities','Diabetes mellitus')(r)], ['comorbidities','No history of diabetes',r=>!has('comorbidities','Diabetes mellitus')(r)],
  ['comorbiditiesNo','Denies DM, HTN',has('comorbiditiesNo','Diabetes mellitus')], ['comorbiditiesNo','No history of diabetes',has('comorbiditiesNo','Diabetes mellitus')],
  ['comorbiditiesNo','Diabetes: No',has('comorbiditiesNo','Diabetes mellitus')], ['comorbiditiesNo','negative for diabetes',has('comorbiditiesNo','Diabetes mellitus')],
  ['comorbiditiesNo','Osteoporosis: none',has('comorbiditiesNo','Osteoporosis / osteopenia')], ['comorbiditiesNo','Not diabetic.',has('comorbiditiesNo','Diabetes mellitus')],
  // ---------------- prior spine surgery ----------------
  ['priorSpine','No prior spine surgery','None'], ['priorSpine','No previous neck or back surgery','None'], ['priorSpine','PSH: none','None'],
  ['priorSpine','s/p L4-5 microdiscectomy 2015. Lumbar radiculopathy.',r=>!!r.priorSpine && r.priorSpine!=='None'],
  ['priorSpine','History of ACDF C5-6 (2018). Now with cervical radiculopathy.',r=>r.priorSpine==='Same region'],
  ['priorSpine','Prior cervical fusion. Neck pain.',r=>r.priorSpine==='Same region'], ['priorSpine','Previous back surgery in 2012. Low back pain.',r=>!!r.priorSpine && r.priorSpine!=='None'],
  ['priorSpine','No prior surgeries to the spine','None'], ['priorSpine','This is her first spine surgery','None'],
  // ---------------- workers' comp / litigation ----------------
  ['wcLit','Workers\' comp: No','No'], ['wcLit','WC: no','No'], ['wcLit','This is a workers compensation claim','Yes'], ['wcLit','Litigation: pending','Yes'],
  ['wcLit','Not a work injury','No'], ['wcLit','No attorney involvement','No'], ['wcLit','Not WC, no litigation','No'], ['wcLit','Work comp case, injured lifting at work','Yes'],
  // ---------------- symptom duration ----------------
  ['symptomMonths','neck pain for 6 months','6'], ['symptomMonths','neck pain x6mo','6'], ['symptomMonths','6-month history of neck pain','6'],
  ['symptomMonths','Symptoms began 2 years ago','24'], ['symptomMonths','Duration: 8 weeks','2'], ['symptomMonths','arm pain over the past year','12'],
  ['symptomMonths','pain radiating to R arm x ~10 months','10'], ['symptomMonths','onset ~10 mos ago','10'], ['symptomMonths','neck pain for 1.5 years','18'],
  ['symptomMonths','Symptom duration: 14 months','14'], ['symptomMonths','back pain for the last 3 yrs','36'],
  // ---------------- operation ----------------
  ['surgery','Procedure: C5-6 ACDF',lv('C5-C6','fusion')], ['surgery','Procedure performed: C5/6 TDR with Mobi-C',lv('C5-C6','adr','Mobi-C')],
  ['surgery','Procedure: L4-5 decompression and TOPS facet arthroplasty',lv('L4-L5','facet')],
  ['surgery','Procedure: Anterior cervical discectomy with arthroplasty at C5-C6 using Prestige LP',lv('C5-C6','adr','Prestige LP')],
  ['surgery','Procedure: C5–6 total disc replacement',lv('C5-C6','adr')], ['surgery','Procedure: C5-C6, C6-C7 TDR',r=>lv('C5-C6','adr')(r)&&lv('C6-C7','adr')(r)],
  ['surgery','Procedure: two-level CDA C4-5 and C5-6',r=>lv('C4-C5','adr')(r)&&lv('C5-C6','adr')(r)], ['surgery','Procedure: L5/S1 ALIF',lv('L5-S1','fusion')],
  ['surgery','Procedure: L4-L5 TLIF',lv('L4-L5','fusion')], ['surgery','Procedure: C6-7 total disc arthroplasty',lv('C6-C7','adr')],
  ['surgery','s/p C5-6 CDR on 10/21/2026',lv('C5-C6','adr')], ['surgery','Procedure: C5-6 cervical disc replacement (prodisc C Vivo), C6-7 ACDF',r=>lv('C5-C6','adr','prodisc C Vivo')(r)&&lv('C6-C7','fusion')(r)],
  ['surgery','OPERATION: 1. C5-6 arthroplasty. 2. C6-7 anterior cervical discectomy and fusion.',r=>lv('C5-C6','adr')(r)&&lv('C6-C7','fusion')(r)],
  ['surgery','Procedure: L4-5 laminectomy',lv('L4-L5','decomp')], ['surgery','Procedure: Hybrid C5-6 ADR / C6-7 ACDF',r=>lv('C5-C6','adr')(r)&&lv('C6-C7','fusion')(r)],
  ['surgery','Procedure: C5-6 and C6-7 Mobi-C',r=>lv('C5-C6','adr','Mobi-C')(r)&&lv('C6-C7','adr','Mobi-C')(r)],
  ['surgery','MRI shows C5-6 herniation. Recommend C5-6 ACDF.',null], ['surgery','Plan: C5-6 TDR next month.',null],
  ['surgery.date','Date of surgery: 10/21/2026',r=>r.surgery&&r.surgery.date==='2026-10-21'||(r.surgery===undefined&&false)],
  ['surgery.date','DOS: 10/21/2026. Procedure: C5-6 ACDF',r=>r.surgery&&r.surgery.date==='2026-10-21'],
  ['surgery.date','Surgery date 10-21-2026. C5-6 TDR performed.',r=>r.surgery&&r.surgery.date==='2026-10-21'],
  ['surgery.date','Operative date: October 21, 2026. Procedure: C5-6 ACDF',r=>r.surgery&&r.surgery.date==='2026-10-21'],
  ['surgery.date','DATE OF OPERATION: 10/21/2026\nPROCEDURE: C5-6 ACDF',r=>r.surgery&&r.surgery.date==='2026-10-21'],
  // ---------------- blood loss, complications, stay ----------------
  ['ebl','EBL: 50 mL','50-100'], ['ebl','EBL 50cc','50-100'], ['ebl','Estimated blood loss: minimal','<50'], ['ebl','EBL <25 ml','<50'],
  ['ebl','Estimated blood loss 200 ml','100-250'], ['ebl','ESTIMATED BLOOD LOSS: 40 mL','<50'], ['ebl','EBL: 150','100-250'],
  ['ioComp','Complications: none','None'], ['ioComp','No intraoperative complications','None'], ['ioComp','Complications: Incidental durotomy, repaired','Dural tear'],
  ['ioComp','There were no complications.','None'], ['ioComp','COMPLICATIONS: None apparent.','None'], ['ioComp','Complications: None.','None'],
  ['losNights','Discharged POD 1','1'], ['losNights','LOS: 2 days','2'], ['losNights','discharged home same day','0'], ['losNights','went home the next day','1'],
  ['losNights','23-hour observation','1'], ['losNights','admitted for 2 nights','2'], ['losNights','home on post-op day one','1'], ['losNights','Discharged POD#2','2'],
  // ---------------- coverage ----------------
  ['priorAuth','Auth approved','Approved'], ['priorAuth','Authorization: approved #A123','Approved'], ['priorAuth','PA pending','Pending'],
  ['priorAuth','Precert obtained','Approved'], ['priorAuth','Prior authorization denied by insurance','Denied'], ['priorAuth','Insurance authorization approved 10/1','Approved'],
  // ---------------- referral, demographics ----------------
  ['referrer','Referring physician: Dr. Sunita Mehra',r=>/Mehra/.test(r.referrer||'')], ['referrer','Referred by Dr. Mehra',r=>/Mehra/.test(r.referrer||'')],
  ['referrer','Ref: Dr. S. Mehra',r=>/Mehra/.test(r.referrer||'')], ['referrer','Referring Provider: Sunita Mehra, MD',r=>/Mehra/.test(r.referrer||'')],
  ['race','Race: White','White'], ['race','Race: Black or African American','Black or African American'], ['race','Race: Asian','Asian'],
  ['race','Race: Caucasian','White'], ['race','Race: African American','Black or African American'],
  ['ethnicity','Ethnicity: Hispanic or Latino','Hispanic or Latino'], ['ethnicity','Ethnicity: Not Hispanic or Latino','Not Hispanic or Latino'],
  ['ethnicity','Ethnicity: Non-Hispanic','Not Hispanic or Latino'], ['ethnicity','Ethnicity: Latina','Hispanic or Latino'],
  ['language','Preferred language: Spanish','Spanish'], ['language','Language: English','English'], ['language','Primary language: Spanish, interpreter needed','Spanish'],
  // ---------------- diagnosis, region ----------------
  ['dx','Diagnosis: Cervical radiculopathy',r=>/radiculopathy/i.test(r.dx||'')], ['dx','Assessment: C5-6 HNP with radiculopathy',r=>/HNP|radiculopathy/i.test(r.dx||'')],
  ['dx','Impression: lumbar stenosis',r=>/stenosis/i.test(r.dx||'')], ['dx','Assessment and Plan: cervical myelopathy',r=>/myelopathy/i.test(r.dx||'')],
  ['dx','PREOPERATIVE DIAGNOSIS: Cervical spondylosis C5-6',r=>/spondylosis/i.test(r.dx||'')], ['dx','A/P: 58F with cervical radiculopathy',r=>/radiculopathy/i.test(r.dx||'')],
  ['region','neck pain radiating to the arm','Cervical'], ['region','low back pain with sciatica','Lumbar'], ['region','L4-5 stenosis','Lumbar'], ['region','C5-6 HNP','Cervical'],
];

let pass=0; const byField={}; const misses=[];
for(const [field,text,exp] of C){
  const r = parse(text);
  const key = field.split('.')[0];
  const got = r[key];
  const ok = exp===null ? got===undefined : typeof exp==='function' ? !!exp(r) : JSON.stringify(got)===JSON.stringify(exp);
  (byField[field] ||= [0,0]); byField[field][1]++; if(ok){ byField[field][0]++; pass++; }
  else misses.push(`${field.padEnd(16)} ${JSON.stringify(text).slice(0,70).padEnd(72)} got ${JSON.stringify(got)===undefined?'nothing':JSON.stringify(got).slice(0,60)}${typeof exp==='string'?'  want '+JSON.stringify(exp):''}`);
}
console.log('Per field:');
for(const [f,[p,n]] of Object.entries(byField)) console.log(`  ${f.padEnd(16)} ${String(p).padStart(2)}/${n}${p<n?'  ←':''}`);
console.log(`\nMisses (${misses.length}):\n  `+misses.join('\n  '));
const rate = pass/C.length;
console.log(`\nSTRESS: ${pass}/${C.length} (${(100*rate).toFixed(0)}%)`);
const floor = +(process.env.STRESS_FLOOR||0);
process.exit(rate*100 >= floor ? 0 : 1);
