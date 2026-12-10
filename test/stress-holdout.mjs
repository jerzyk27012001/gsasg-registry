// Held-out phrasings written after the reader was tuned, to measure how it does on
// wording it has never seen. Not a pass/fail gate: prints the rate and the misses.
//   node test/stress-holdout.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole(),url:'https://example.test/'});
const w=dom.window; await new Promise(r=>setTimeout(r,400));
const parse = t => { w.__t=t; return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(w.eval('ikParse(__t)')).map(([k,v])=>[k,v.v])))); };
const has = (k, x) => r => Array.isArray(r[k]) && r[k].includes(x);
const lv = (level, tx, device) => r => r.surgery && r.surgery.levels[level] && r.surgery.levels[level].tx===tx && (!device || r.surgery.levels[level].device===device);
const C = [
  ['weightKg','Wt: 198.4 lbs','90.0'], ['weightKg','weight 90.7kg','90.7'], ['weightKg','Weight: 200 lb (90.7 kg)','90.7'], ['weightKg','WT 155','70.3'],
  ['weightKg','patient weighs 70 kg','70.0'], ['weightKg','Vitals - Wt: 175 lb, Ht: 70 in','79.4'], ['weightKg','Weight - 155 pounds','70.3'], ['weightKg','Wt=155lb','70.3'],
  ['heightCm','Ht: 70 in','177.8'], ['heightCm','Height 6\'0"','182.9'], ['heightCm','6 ft tall','182.9'], ['heightCm','Height: 178 cm','178.0'],
  ['heightCm','Ht 5 ft 10 in','177.8'], ['heightCm','Height: 5\' 10"','177.8'],
  ['dob','DOB 7/4/1960','1960-07-04'], ['dob','Date of Birth 07-04-1960','1960-07-04'], ['dob','born on July 4, 1960','1960-07-04'],
  ['dob','DOB: 1960-07-04','1960-07-04'], ['dob','Birth date: 04 Jul 1960','1960-07-04'],
  ['name','Patient Name: SMITH, JOHN A','John A Smith'], ['name','Name: John Smith','John Smith'], ['name','RE: John A. Smith','John A. Smith'],
  ['name','Mr. John Smith is a 66-year-old man','John Smith'],
  ['sexAtBirth','66 year old male','Male'], ['sexAtBirth','Gender: Male','Male'], ['sexAtBirth','66 yo M','Male'], ['sexAtBirth','66M with lumbar stenosis','Male'],
  ['tobaccoStatus','Smoking status: Never smoker','Never'], ['tobaccoStatus','Tobacco: Never used','Never'], ['tobaccoStatus','Former smoker, quit 1995','Former'],
  ['tobaccoStatus','Smokes 1/2 pack per day','Current'], ['tobaccoStatus','Tobacco use: current some day smoker','Current'], ['tobaccoStatus','Smoking: Quit 2001','Former'],
  ['alcoholStatus','Alcohol: Social','Occasional (≤ 2 /wk)'], ['alcoholStatus','EtOH: denies','Never'], ['alcoholStatus','Drinks 1-2 beers on weekends','Occasional (≤ 2 /wk)'],
  ['alcoholStatus','Alcohol use: 6 beers/day','Heavy (≥ 8 /wk)'], ['alcoholStatus','No alcohol use','Never'],
  ['cannabisStatus','Marijuana use: denies','Never'], ['cannabisStatus','THC: occasional','Occasional'], ['cannabisStatus','Uses medical marijuana daily','Daily'],
  ['comorbidities','PMHx: HTN, DM, hyperlipidemia',r=>has('comorbidities','Diabetes mellitus')(r)&&has('comorbidities','Hypertension')(r)],
  ['comorbidities','Hx: NIDDM',has('comorbidities','Diabetes mellitus')], ['comorbidities','Diabetes mellitus type II',has('comorbidities','Diabetes mellitus')],
  ['comorbidities','history of prostate cancer',has('comorbidities','Malignancy (current or prior)')], ['comorbidities','Hypertension: yes',has('comorbidities','Hypertension')],
  ['comorbidities','Diabetes - denies',r=>!has('comorbidities','Diabetes mellitus')(r)],
  ['comorbiditiesNo','No diabetes',has('comorbiditiesNo','Diabetes mellitus')], ['comorbiditiesNo','DM: no',has('comorbiditiesNo','Diabetes mellitus')],
  ['priorSpine','No prior surgery','None'], ['priorSpine','Prior L5-S1 laminectomy (2010). Lumbar stenosis.','Same region'], ['priorSpine','PSH: L4-5 fusion 2005. Back pain.','Same region'],
  ['wcLit','WC claim: no','No'], ['wcLit','No workman\'s comp','No'], ['wcLit','Injury: work-related, workers\' comp claim open','Yes'],
  ['symptomMonths','lower back pain x 2 years','24'], ['symptomMonths','6 week history of neck pain','1'], ['symptomMonths','pain started 3 months ago','3'],
  ['symptomMonths','chronic neck pain for over 5 years','60'],
  ['surgery','Procedure: L4-L5 artificial disc replacement (activL)',lv('L4-L5','adr','activL')], ['surgery','Procedure: C4-5 CTDR',lv('C4-C5','adr')],
  ['surgery','PROCEDURES: 1. C5-6 Mobi-C arthroplasty 2. C6-7 ACDF with plate',r=>lv('C5-C6','adr','Mobi-C')(r)&&lv('C6-C7','fusion')(r)],
  ['surgery','Underwent L4-5 TOPS on 9/1/2026',lv('L4-L5','facet')], ['surgery','Procedure: L3-4, L4-5 decompression',r=>lv('L3-L4','decomp')(r)&&lv('L4-L5','decomp')(r)],
  ['ebl','EBL: 30cc','<50'], ['ebl','EBL minimal','<50'], ['ebl','Blood loss: 75 mL','50-100'],
  ['losNights','Discharged on POD 2','2'], ['losNights','Length of stay: 1 day','1'], ['losNights','Same-day discharge','0'],
  ['priorAuth','Authorization status: approved','Approved'], ['priorAuth','Auth: pending','Pending'], ['priorAuth','Prior auth denied','Denied'],
  ['dx','REASON FOR CONSULTATION: Evaluation of abnormal MRI of the cervical spine',r=>/MRI/i.test(r.dx||'')],
  ['payer','Insurance: Blue Shield of California','Commercial'], ['payer','Primary Insurance: Medicare Part B','Medicare'], ['payer','Insurance: Tricare','VA / TRICARE'],
];
let pass=0; const miss=[];
for(const [field,text,exp] of C){ const r=parse(text); const got=r[field];
  const ok = typeof exp==='function'? !!exp(r) : JSON.stringify(got)===JSON.stringify(exp);
  if(ok) pass++; else miss.push(`${field.padEnd(16)} ${JSON.stringify(text).slice(0,62).padEnd(64)} got ${got===undefined?'nothing':JSON.stringify(got).slice(0,50)}${typeof exp==='string'?'  want '+JSON.stringify(exp):''}`); }
console.log(miss.join('\n')); console.log(`\nHELD-OUT: ${pass}/${C.length} (${(100*pass/C.length).toFixed(0)}%)`);
