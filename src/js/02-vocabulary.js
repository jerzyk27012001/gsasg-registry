/* --------------------------- vocabulary --------------------------- */
const CERV = ['C2-C3','C3-C4','C4-C5','C5-C6','C6-C7','C7-T1'];
const LUMB = ['L1-L2','L2-L3','L3-L4','L4-L5','L5-S1'];
const THOR = ['T1-T2','T2-T3','T3-T4','T4-T5','T5-T6','T6-T7','T7-T8','T8-T9','T9-T10','T10-T11','T11-T12','T12-L1'];
const REGIONS = ['Cervical','Thoracic','Lumbar'];
function levelsFor(region){ return region==='Cervical'?CERV : region==='Thoracic'?THOR : LUMB; }

/* ---- adverse events ---- */
const AE_TYPES = [
  'Dysphagia','Dysphonia / hoarseness','Superficial surgical site infection','Deep infection',
  'Dural tear / CSF leak','New neurological deficit','New or worsened radiculopathy',
  'Epidural hematoma','Wound hematoma','Deep vein thrombosis','Pulmonary embolism',
  'Implant migration','Implant subsidence','Implant loosening','Implant fracture or wear',
  'Motion-restricting heterotopic ossification','Pseudarthrosis','Adjacent segment disease',
  'Wound dehiscence','Unplanned readmission','Unplanned reoperation','Persistent axial pain',
  'Cardiopulmonary event','Death',
];
const AE_SEVERITY = ['Grade 1 — mild','Grade 2 — moderate','Grade 3 — severe',
  'Grade 4 — life-threatening','Grade 5 — death'];
const AE_RELATED = ['Unrelated','Unlikely related','Possibly related','Probably related','Definitely related'];
const AE_ACTION = ['None','Medical management','Physical therapy','Injection','Bracing',
  'Reoperation','Device removal','Hospitalization','Other'];
const AE_OUTCOME = ['Resolved','Resolved with sequelae','Ongoing','Worsening','Fatal'];

/* ---- drug reference for the medication picker ---- */
const DRUGS = [
  ['Ibuprofen','NSAID'],['Naproxen','NSAID'],['Celecoxib','NSAID'],['Diclofenac','NSAID'],
  ['Meloxicam','NSAID'],['Indomethacin','NSAID'],['Ketorolac','NSAID'],
  ['Prednisone','Corticosteroid (oral)'],['Methylprednisolone','Corticosteroid (oral)'],
  ['Dexamethasone','Corticosteroid (oral)'],
  ['Epidural steroid injection','Corticosteroid (injected)'],['Facet joint injection','Corticosteroid (injected)'],
  ['Medial branch block','Corticosteroid (injected)'],
  ['Oxycodone','Opioid'],['Hydrocodone','Opioid'],['Tramadol','Opioid'],['Morphine','Opioid'],
  ['Hydromorphone','Opioid'],['Tapentadol','Opioid'],['Buprenorphine','Opioid'],
  ['Cyclobenzaprine','Muscle relaxant'],['Tizanidine','Muscle relaxant'],['Baclofen','Muscle relaxant'],
  ['Methocarbamol','Muscle relaxant'],['Diazepam','Muscle relaxant'],
  ['Gabapentin','Neuropathic agent'],['Pregabalin','Neuropathic agent'],['Duloxetine','Neuropathic agent'],
  ['Amitriptyline','Antidepressant'],['Nortriptyline','Antidepressant'],['Sertraline','Antidepressant'],
  ['Escitalopram','Antidepressant'],['Venlafaxine','Antidepressant'],
  ['Alendronate','Bone agent'],['Risedronate','Bone agent'],['Zoledronic acid','Bone agent'],
  ['Denosumab','Bone agent'],['Teriparatide','Bone agent'],['Romosozumab','Bone agent'],
  ['Vitamin D','Bone agent'],['Calcium supplement','Bone agent'],
  ['Warfarin','Anticoagulant / antiplatelet'],['Apixaban','Anticoagulant / antiplatelet'],
  ['Rivaroxaban','Anticoagulant / antiplatelet'],['Clopidogrel','Anticoagulant / antiplatelet'],
  ['Aspirin','Anticoagulant / antiplatelet'],
  ['Adalimumab','Biologic / DMARD'],['Etanercept','Biologic / DMARD'],['Methotrexate','Biologic / DMARD'],
  ['Acetaminophen','Other analgesic'],['Lidocaine patch','Other analgesic'],['Capsaicin cream','Other analgesic'],
  ['Semaglutide (Ozempic, Wegovy)','GLP-1 receptor agonist'],['Tirzepatide (Mounjaro, Zepbound)','GLP-1 receptor agonist'],
  ['Liraglutide (Victoza, Saxenda)','GLP-1 receptor agonist'],['Dulaglutide (Trulicity)','GLP-1 receptor agonist'],
  ['Metformin','Diabetes agent (other)'],['Insulin','Diabetes agent (other)'],
  ['Empagliflozin','Diabetes agent (other)'],['Dapagliflozin','Diabetes agent (other)'],
  ['Atorvastatin','Statin'],['Rosuvastatin','Statin'],['Simvastatin','Statin'],
  ['Testosterone','Hormone therapy'],['Estradiol','Hormone therapy'],
];

/* Treatment vocabulary. `motion` = does this level retain a mobile segment?
   This single flag is what the whole registry turns on. */
const TX = {
  none:          {label:'— not treated',                   motion:null,  short:''},
  decomp:        {label:'Decompression only',              motion:true,  short:'Decomp'},
  adr:           {label:'Total disc replacement (ADR)',     motion:true,  short:'ADR'},
  facet:         {label:'Facet arthroplasty',               motion:true,  short:'Facet'},
  dynamic:       {label:'Posterior dynamic stabilization',  motion:true,  short:'Dynamic'},
  interspinous:  {label:'Interspinous device',              motion:true,  short:'ISP'},
  fusion:        {label:'Fusion / arthrodesis',             motion:false, short:'Fusion'},
};
const TX_ORDER = ['none','decomp','adr','facet','dynamic','interspinous','fusion'];

const DEVICES = {
  adr_c:[['Cervical disc A1','Demo Company A'],['Cervical disc B1','Demo Company B'],['Cervical disc C1','Demo Company C'],
         ['Cervical disc C2','Demo Company C'],['Cervical disc D1','Demo Company D'],['Cervical disc E1','Demo Company E'],
         ['Cervical disc E2','Demo Company E'],['Cervical disc F1','Demo Company F']],
  adr_l:[['Lumbar disc C3','Demo Company C'],['Lumbar disc G1','Demo Company G'],['Lumbar disc D2','Demo Company D (OUS)']],
  facet:[['Facet system H1','Demo Company H']],
  dynamic:[['Dynamic system A2','Demo Company A'],['Dynamic system J1','Demo Company J'],['Dynamic system K1','Demo Company K']],
  interspinous:[['Interspinous device L1','Demo Company L']],
  fusion:[['TLIF cage + PS','—'],['ALIF cage + plate','—'],['ACDF cage + plate','—'],
          ['LLIF cage + PS','—'],['Standalone ALIF','—']],
};
function deviceList(tx, region){
  if(tx==='adr') return region==='Cervical'? DEVICES.adr_c
    : region==='Thoracic'? [] : DEVICES.adr_l;
  return DEVICES[tx] || [];
}

/* Site 1 is the coordinating center; the rest stand in for the first wave of
   participating sites a study group would recruit. */
/* --- demographic vocabularies (OMB / NIH standard categories) --- */
const ETHNICITY = ['Hispanic or Latino','Not Hispanic or Latino','Unknown / not reported'];
const RACE = ['American Indian or Alaska Native','Asian','Black or African American',
  'Native Hawaiian or Other Pacific Islander','White','More than one race','Unknown / not reported'];
const EDUCATION = ['Did not complete high school','High school / GED','Some college',
  "Bachelor's degree","Graduate degree"];
const WORK_TYPE = ['Sedentary','Light manual','Heavy manual','Not working','Retired'];
const SURNAMES = ['Alvarez','Chen','Okafor','Novak','Hassan','Brooks','Delgado','Whitfield',
  'Nakamura','Rossi','Petrov','Bauer','Silva','Mensah','Kowalski','Reyes','Lindqvist','Farouk'];
const FIRSTNAMES = ['Maya','Daniel','Grace','Omar','Lena','Theo','Ruth','Caleb','Nadia','Victor',
  'Iris','Marcus','Selma','Jonah','Priya','Andre','Clara','Elias'];

/* Derived, never stored: BMI from height and weight. The form calculates it the
   moment both are present, so no one types a number that can disagree. */
function bmiFrom(cm, kg){
  if(!cm || !kg) return null;
  const m = cm/100;
  return +(kg/(m*m)).toFixed(1);
}
function bmiBand(b){
  if(b==null) return null;
  if(b<18.5) return ['Underweight','warn'];
  if(b<25)   return ['Normal','good'];
  if(b<30)   return ['Overweight','warn'];
  if(b<35)   return ['Obese class I','warn'];
  return ['Obese class II–III','crit'];
}
const SEX_BIRTH = ['Female','Male','Intersex','Not reported'];
const GENDER = ['Woman','Man','Non-binary','Prefer not to say','Not reported'];

const COMORBIDITIES = [
  'Diabetes mellitus','Hypertension','Coronary artery disease','COPD / asthma',
  'Osteoporosis / osteopenia','Rheumatoid arthritis','Other inflammatory arthropathy',
  'Chronic kidney disease','Obesity (BMI ≥ 30)','Depression','Anxiety disorder',
  'Fibromyalgia / central sensitization','Thyroid disease','Malignancy (current or prior)',
  'Prior cervical spine surgery','Prior lumbar spine surgery','Peripheral neuropathy','Sleep apnea',
];
const MED_CLASSES = [
  ['NSAID','Ibuprofen, naproxen, celecoxib, diclofenac'],
  ['Corticosteroid (oral)','Prednisone, methylprednisolone — flag dose and duration'],
  ['Corticosteroid (injected)','Epidural, facet, medial branch'],
  ['Opioid','Record morphine milligram equivalents (MME)'],
  ['Muscle relaxant','Cyclobenzaprine, tizanidine, baclofen'],
  ['Neuropathic agent','Gabapentin, pregabalin, duloxetine'],
  ['Antidepressant','SSRI, SNRI, tricyclic'],
  ['Bone agent','Bisphosphonate, denosumab, teriparatide, romosozumab'],
  ['Anticoagulant / antiplatelet','Warfarin, DOAC, clopidogrel, aspirin'],
  ['Biologic / DMARD','TNF inhibitor, methotrexate'],
  ['Other analgesic','Acetaminophen, topical agents'],
  ['GLP-1 receptor agonist','Semaglutide, tirzepatide, liraglutide — record start date, dose and weight change'],
  ['Diabetes agent (other)','Metformin, insulin, SGLT2 inhibitors — pair with HbA1c'],
  ['Statin','Atorvastatin, rosuvastatin, simvastatin'],
  ['Hormone therapy','Testosterone, estrogen'],
];
const DOSE_UNITS = ['mg','mcg','g','mL','units','mg/kg','patch','puff','drop','spray'];
const ROUTES = [['PO','By mouth'],['IV','Intravenous'],['IM','Intramuscular'],['SC','Subcutaneous'],
  ['SL','Sublingual'],['TD','Transdermal patch'],['TOP','Topical'],['INH','Inhaled'],['IN','Intranasal'],
  ['PR','Rectal'],['EPI','Epidural'],['IA','Intra-articular'],['Facet','Facet / medial branch']];
const FREQS = [['Once','Single dose'],['QD','Once daily'],['BID','Twice daily'],['TID','Three times daily'],
  ['QID','Four times daily'],['q4h','Every 4 hours'],['q6h','Every 6 hours'],['q8h','Every 8 hours'],
  ['q12h','Every 12 hours'],['QHS','At bedtime'],['PRN','As needed'],['Weekly','Once a week'],
  ['q2wk','Every 2 weeks'],['Monthly','Once a month'],['q6mo','Every 6 months'],['Yearly','Once a year']];
/* typical starting values per class, so picking a drug fills the row and the
   coordinator only corrects what differs */
const MED_DEFAULTS = {
  'NSAID':{unit:'mg',route:'PO',freq:'BID'}, 'Opioid':{unit:'mg',route:'PO',freq:'q6h'},
  'Corticosteroid (oral)':{unit:'mg',route:'PO',freq:'QD'}, 'Corticosteroid (injected)':{unit:'mg',route:'EPI',freq:'Once'},
  'Muscle relaxant':{unit:'mg',route:'PO',freq:'TID'}, 'Neuropathic agent':{unit:'mg',route:'PO',freq:'TID'},
  'Antidepressant':{unit:'mg',route:'PO',freq:'QD'}, 'Bone agent':{unit:'mg',route:'PO',freq:'Weekly'},
  'Anticoagulant / antiplatelet':{unit:'mg',route:'PO',freq:'QD'}, 'Biologic / DMARD':{unit:'mg',route:'SC',freq:'q2wk'},
  'Other analgesic':{unit:'mg',route:'PO',freq:'PRN'}, 'GLP-1 receptor agonist':{unit:'mg',route:'SC',freq:'Weekly'},
  'Diabetes agent (other)':{unit:'mg',route:'PO',freq:'BID'}, 'Statin':{unit:'mg',route:'PO',freq:'QHS'},
  'Hormone therapy':{unit:'mg',route:'IM',freq:'q2wk'},
};
const DRUG_DEFAULTS = {
  'Ibuprofen':{dose:'600',freq:'TID'},'Naproxen':{dose:'500'},'Celecoxib':{dose:'200'},'Meloxicam':{dose:'15',freq:'QD'},
  'Ketorolac':{dose:'30',route:'IV',freq:'q6h'},'Oxycodone':{dose:'5'},'Hydrocodone':{dose:'5'},'Tramadol':{dose:'50'},
  'Gabapentin':{dose:'300'},'Pregabalin':{dose:'75',freq:'BID'},'Duloxetine':{dose:'60'},'Cyclobenzaprine':{dose:'10'},
  'Prednisone':{dose:'10'},'Methylprednisolone':{dose:'4'},'Dexamethasone':{dose:'4'},
  'Epidural steroid injection':{dose:'80',route:'EPI'},'Facet joint injection':{route:'Facet'},'Medial branch block':{route:'Facet'},
  'Semaglutide (Ozempic, Wegovy)':{dose:'0.5'},'Tirzepatide (Mounjaro, Zepbound)':{dose:'5'},
  'Liraglutide (Victoza, Saxenda)':{dose:'1.2',freq:'QD'},'Dulaglutide (Trulicity)':{dose:'1.5'},
  'Metformin':{dose:'500'},'Insulin':{unit:'units',route:'SC'},'Atorvastatin':{dose:'40'},'Rosuvastatin':{dose:'10'},
  'Alendronate':{dose:'70'},'Zoledronic acid':{dose:'5',route:'IV',freq:'Yearly'},'Denosumab':{dose:'60',route:'SC',freq:'q6mo'},
  'Teriparatide':{dose:'20',unit:'mcg',route:'SC',freq:'QD'},'Vitamin D':{dose:'2000',unit:'units',freq:'QD'},
  'Apixaban':{dose:'5',freq:'BID'},'Aspirin':{dose:'81'},'Testosterone':{dose:'100',freq:'Weekly'},
  'Lidocaine patch':{dose:'1',unit:'patch',route:'TD',freq:'QD'},'Acetaminophen':{dose:'650',freq:'q6h'},
};
function medDefaults(agent, cls){
  return {dose:'', unit:'mg', route:'', freq:'', ...(MED_DEFAULTS[cls]||{}), ...(DRUG_DEFAULTS[agent]||{})};
}
/* "500 mg PO BID", or the older free-text detail for records made before
   the structured fields existed */
function medSig(m){
  const parts=[m.dose? m.dose+' '+(m.unit||'') : '', m.route||'', m.freq||''].map(x=>String(x).trim()).filter(Boolean);
  return parts.length? parts.join(' ') : (m.detail||'—');
}
const TOBACCO = ['Never','Former','Current'];
const ALCOHOL = ['Never','Occasional (≤ 2 /wk)','Moderate (3–7 /wk)','Heavy (≥ 8 /wk)','Former, now abstinent'];
const CANNABIS = ['Never','Former','Occasional','Weekly','Daily'];
const OTHER_DRUGS = ['None','Former use','Current — stimulant','Current — opioid (non-prescribed)','Current — other','Declined to answer'];

/* every test that realistically appears in a spine work-up or follow-up */
const TEST_TYPES = [
  ['X-ray — flexion/extension','Segmental ROM, translation, instability','imaging'],
  ['X-ray — standing AP/lateral','Alignment, coronal and sagittal parameters','imaging'],
  ['X-ray — full-length standing (EOS)','Global alignment, spinopelvic parameters','imaging'],
  ['MRI — cervical','Disc, cord signal, foraminal stenosis','imaging'],
  ['MRI — lumbar','Disc, Pfirrmann grade, Modic changes, stenosis','imaging'],
  ['CT','Bone detail, fusion assessment, Hounsfield units','imaging'],
  ['CT myelogram','When MRI contraindicated or artifact-limited','imaging'],
  ['DEXA','Bone mineral density, T-score','imaging'],
  ['Bone scan / SPECT','Active facet or pseudarthrosis localization','imaging'],
  ['Discography','Provocative concordant pain testing','procedure'],
  ['Diagnostic injection','Medial branch block, selective nerve root, facet','procedure'],
  ['EMG / nerve conduction','Radiculopathy vs peripheral neuropathy','neuro'],
  ['Laboratory','CRP, ESR, CBC, vitamin D, HbA1c, metal ions','lab'],
  ['Gait / motion analysis','Functional kinematics','function'],
];
const TRIALS = [
  'Facet system H1 post-approval study (P220002)','Cervical disc E1 IDE extension',
  'Cervical disc D1 post-market surveillance','Investigator-initiated hybrid construct study','Other — specify',
];
const VISIT_TYPES = ['Scheduled follow-up','Unscheduled — new symptoms','Pre-operative baseline','Post-operative early','Telehealth check-in'];

/* ---- data-quality + linkage vocabularies ---- */
const QUERY_REASONS = [
  'Value outside plausible range','Inconsistent with another field','Missing required field',
  'Timepoint outside its window','Implant not matched to UDI database','Source document needed',
  'Event not graded','Possible duplicate record',
];
const OUTSIDE_SOURCES = ['Medicare claims linkage','All-payer claims database','Patient self-report',
  'Outside records request','National Death Index'];
const OUTSIDE_EVENTS = ['Adjacent-level decompression','Adjacent-level fusion','Index-level revision',
  'Implant removal','Epidural injection series','Spinal cord stimulator trial'];

/* Registry-level screening ledger (CONSORT-style). Reviewers ask for this and
   without it selection bias cannot be quantified. */
const SCREENING = {
  screened: 171, ineligible: 39, eligibleNotApproached: 9, declined: 11,
  reasons: [
    ['Prior fusion at index level', 9],['Severe facet arthropathy', 8],
    ['Osteoporosis below threshold', 7],['Outside age range', 5],
    ['Active infection or malignancy', 4],['Unable to consent to 10-year follow-up', 3],['Other', 3],
  ],
};

/* Neurosurgery & Spine Group and Dr. Vokshoor are the real coordinating site
   and PI. Every other site and surgeon is invented: the outcomes here are
   synthetic, and synthetic results must never sit beside a real person's or a
   real institution's name. Each surgeon operates at one site only. */
const SITE_ROSTER = [
  {site:'Neurosurgery & Spine Group — Santa Monica', surgeons:['A. Vokshoor']},
  {site:'Pacific Coast Spine Institute — San Diego',  surgeons:['L. Marchetti','K. Osei']},
  {site:'Lakeshore Spine Center — Chicago',           surgeons:['R. Halvorsen']},
  {site:'Riverbend Neurosurgery — Austin',            surgeons:['P. Okafor','E. Lindqvist']},
  {site:'Harborview Spine Associates — Boston',       surgeons:['D. Ferreira']},
];
const ALL_SITES = SITE_ROSTER.map(r=>r.site);
let SITES = ALL_SITES;   /* narrowed to one site for site accounts */
const SURGEONS = SITE_ROSTER.flatMap(r=>r.surgeons);
const surgeonsAt = site => (SITE_ROSTER.find(r=>r.site===site)||SITE_ROSTER[0]).surgeons;

const TIMEPOINTS = [
  {k:'pre',  label:'Pre-op', days:0,    radio:true,  prom:true},
  {k:'6w',   label:'6 wk',   days:42,   radio:false, prom:true},
  {k:'3m',   label:'3 mo',   days:91,   radio:true,  prom:true},
  {k:'6m',   label:'6 mo',   days:182,  radio:false, prom:true},
  {k:'1y',   label:'1 yr',   days:365,  radio:true,  prom:true},
  {k:'2y',   label:'2 yr',   days:730,  radio:true,  prom:true},
  {k:'3y',   label:'3 yr',   days:1095, radio:true,  prom:true},
  {k:'5y',   label:'5 yr',   days:1825, radio:true,  prom:true},
  {k:'7y',   label:'7 yr',   days:2555, radio:true,  prom:true},
  {k:'10y',  label:'10 yr',  days:3650, radio:true,  prom:true},
];
const TP = Object.fromEntries(TIMEPOINTS.map(t=>[t.k,t]));


