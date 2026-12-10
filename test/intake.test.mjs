// iPad intake: document parsing, the four steps, the queue and the hand-off to Enroll case.
//   node test/intake.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';

const html = readFileSync('dist/app.html','utf8');
const errors = [];
const vc = new VirtualConsole()
  .on('jsdomError', e => { const m = e.detail?.stack || e.message; if(!/Not implemented/.test(m)) errors.push(m); })
  .on('error', (...a) => errors.push(a.join(' ')));
const dom = new JSDOM(html, {runScripts:'dangerously', pretendToBeVisual:true, virtualConsole:vc, url:'https://example.test/'});
const w = dom.window, d = w.document;
w.confirm = () => false;
w.URL.createObjectURL = () => 'blob:test'; w.URL.revokeObjectURL = () => {};
await new Promise(r => setTimeout(r, 400));
let fails = 0;
const ok = (cond, label, extra='') => { console.log((cond?'ok   ':'FAIL ')+label+(extra?'  '+extra:'')); if(!cond) fails++; };
const ev = x => w.eval(x);
const btn = txt => [...d.querySelectorAll('#content button')].find(b=>b.textContent.trim().startsWith(txt));
const click = n => n.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));

// ---- parser on the built-in sample ----
const p = ev('ikParse(IK_SAMPLE)');
const v = k => p[k] && p[k].v;
ok(v('name')==='Daniel James Brennan', 'name, Last-comma-First reordered', v('name'));
ok(v('dob')==='1971-07-22', 'date of birth', v('dob'));
ok(v('sexAtBirth')==='Male', 'sex');
ok(v('mrn')==='NSG-204817', 'chart id', v('mrn'));
ok(v('phone')==='(310) 555-0147', 'phone', v('phone'));
ok(v('email')==='dbrennan.demo@example.com', 'email');
ok(/^2210 Ocean Park/.test(v('address')||''), 'address', v('address'));
ok(v('payer')==='Commercial', 'insurance -> payer category');
ok(/Tanaka/.test(v('referrer')||''), 'referrer', v('referrer'));
ok(Math.abs(+v('heightCm')-180.3)<0.2, 'height 5\'11" -> cm', v('heightCm'));
ok(Math.abs(+v('weightKg')-87.1)<0.2, 'weight 192 lb -> kg', v('weightKg'));
ok(v('ethnicity')==='Not Hispanic or Latino', 'ethnicity');
ok(v('race')==='White', 'race');
ok(v('region')==='Cervical', 'region inferred', p.region && p.region.src);
ok(/radiculopathy/i.test(v('dx')||''), 'reason for visit', v('dx'));
ok(v('symptomMonths')==='14', 'symptom duration ignores "4 months of physical therapy"', v('symptomMonths'));

// other formats
const p2 = ev(`ikParse("PATIENT NAME: GARCIA, MARIA\\nD.O.B. March 3, 1964\\n62-year-old woman with 2 years of low back pain and sciatica, L4-L5.\\nInsurance: Medicare Advantage (Humana)\\nHeight: 160 cm  Weight: 70 kg\\nCell: 213.555.0199\\nFax: 213-555-0100")`);
ok(p2.name.v==='Maria Garcia', 'all-caps name', p2.name.v);
ok(p2.dob.v==='1964-03-03', 'spelled-out date', p2.dob.v);
ok(p2.sexAtBirth.v==='Female', 'sex from "62-year-old woman"');
ok(p2.region.v==='Lumbar', 'lumbar region');
ok(p2.symptomMonths.v==='24', 'years -> months');
ok(p2.payer.v==='Medicare Advantage', 'Medicare Advantage');
ok(p2.heightCm.v==='160.0' && p2.weightKg.v==='70.0', 'metric height/weight');
ok(p2.phone.v==='213.555.0199', 'labelled cell, not the fax', p2.phone.v);

// ---- screens ----
w.go('intake');
ok(d.querySelector('#scTitle').textContent==='Add patient', 'screen opens');
ok(d.querySelectorAll('.capt').length===5 && !!d.querySelector('.ik textarea'), 'capture: take photos, choose photos, upload files, dictate, paste');
click(btn('Try a sample referral'));
ok(/Filled 1[0-9] fields/.test(d.querySelector('#content .banner').textContent), 'sample fills fields', d.querySelector('#content .banner').textContent.slice(0,40));
click(btn('Check details'));
ok(d.querySelector('#ik_name').value==='Daniel James Brennan', 'step 2 shows name');
ok(d.querySelectorAll('.ik .f.auto').length>=10, 'auto-filled fields highlighted', String(d.querySelectorAll('.ik .f.auto').length));
const nameInp = d.querySelector('#ik_name');
nameInp.value='Daniel Brennan'; nameInp.dispatchEvent(new w.Event('input'));
ok(!nameInp.closest('.f').classList.contains('auto'), 'editing a field clears its highlight');
ok(/All required fields done/.test(d.querySelector('.ikbar .msg').textContent), 'bar: required complete', d.querySelector('.ikbar .msg').textContent);
// units toggle keeps the value
click([...d.querySelectorAll('.seg button')].find(b=>b.textContent==='cm · kg'));
ok([...d.querySelectorAll('.ik input[type=number]')].some(i=>i.value==='180.3'), 'metric view shows 180.3 cm');

// ---- images ----
click([...d.querySelectorAll('.iksteps button')][2]);
ok(d.querySelectorAll('.slot').length===6, 'cervical: 6 image slots', String(d.querySelectorAll('.slot').length));
// add a synthetic DICOM through the same path the file picker uses
const dcm = (()=>{
  const parts=[]; const pre=new Uint8Array(132); pre.set([68,73,67,77],128); parts.push(pre);
  const elx=(g,e,vr,val)=>{ const b=new TextEncoder().encode(val.length%2?val+' ':val); const h=new Uint8Array(8); const dv=new DataView(h.buffer);
    dv.setUint16(0,g,true); dv.setUint16(2,e,true); h[4]=vr.charCodeAt(0); h[5]=vr.charCodeAt(1); dv.setUint16(6,b.length,true); parts.push(h,b); };
  elx(0x0002,0x0010,'UI','1.2.840.10008.1.2.1');
  elx(0x0008,0x0020,'DA','20261002'); elx(0x0008,0x0060,'CS','CR'); elx(0x0010,0x0010,'PN','BRENNAN^DANIEL');
  return new w.File(parts,'flex.dcm',{type:'application/dicom'});
})();
await ev('ikAddImage')(dcm,'flex','Flexion lateral');
const img = ev('intake.images[0]');
ok(img.kind==='dicom' && img.modality==='CR' && img.studyDate==='2026-10-02' && img.hasName, 'DICOM header read', JSON.stringify({k:img.kind,m:img.modality,d:img.studyDate,n:img.hasName}));
ok(ev('intake.studyDate')==='2026-10-02', 'study date filled from DICOM');
await ev('ikAddImage')(new w.File([new Uint8Array([137,80,78,71])],'lat.png',{type:'image/png'}),'lat','Neutral lateral');
w.go('intake');
ok(d.querySelectorAll('.slot:not(.empty)').length===2, 'two filled slots');

// ---- review and send ----
click([...d.querySelectorAll('.iksteps button')][3]);
const send = btn('Send to surgeon');
ok(send.disabled, 'send blocked until highlighted fields are confirmed');
const cb = d.querySelector('.ik input[type=checkbox]');
cb.checked=true; cb.dispatchEvent(new w.Event('change'));
ok(!send.disabled, 'send enabled after confirming');
click(send);
ok(/in the surgeon’s queue/.test(d.querySelector('#content').textContent), 'sent screen');
ok(ev('intakeQueue().length')===1, 'queued');
ok(/Add patient/.test(d.querySelector('#navlist').textContent) && d.querySelector('#navlist .pill[style]').textContent==='1', 'nav shows queue count');

// ---- Enroll case hand-off ----
w.go('new');
const startBtn = btn('Start with');
ok(!!startBtn, 'Enroll case offers the queued patient', startBtn && startBtn.textContent);
click(startBtn); if(startBtn.isConnected) click(startBtn);  // second tap replaces the form already open
ok(ev('draft.name')==='Daniel Brennan' && ev('draft.dob')==='1971-07-22' && ev('draft.region')==='Cervical', 'draft filled from intake');
ok(ev('draft.payer')==='Commercial' && ev('draft.mrn')==='NSG-204817' && ev('draft.intakeImages.length')===2, 'payer, chart id, images carried over');
ok(/Filled from Add patient/.test(d.querySelector('#content').textContent), 'banner on Enroll case');

// site account sees only its own site's queue
ev(`currentUser = ACCOUNTS.find(a=>a.scope!=='all' && a.scope!==SITE_ROSTER[0].site); applyScope();`);
ok(ev('intakeVisibleQueue().length')===0, 'other site cannot see the queued patient');

// ---- dictation, FHIR, C-CDA, CSV ----
const pd = ev('ikParse(IK_SAMPLE_DICT)');
ok(pd.name && pd.name.v==='Daniel Brennan', 'dictation: spoken name', pd.name && pd.name.v);
ok(pd.dob && pd.dob.v==='1971-07-22', 'dictation: "born July 22nd 1971"', pd.dob && pd.dob.v);
const sv = pd.surgery && pd.surgery.v;
ok(sv && sv.date==='2026-12-09', 'dictation: date of surgery', sv && sv.date);
ok(sv && sv.levels['C5-C6'] && sv.levels['C5-C6'].tx==='adr' && sv.levels['C5-C6'].device==='Cervical disc A1', 'dictation: C5-C6 disc replacement, Cervical disc A1', JSON.stringify(sv && sv.levels['C5-C6']));
ok(sv && sv.levels['C6-C7'] && sv.levels['C6-C7'].tx==='fusion' && sv.levels['C6-C7'].device==='ACDF cage + plate', 'dictation: C6-C7 ACDF', JSON.stringify(sv && sv.levels['C6-C7']));
ok(pd.tobaccoStatus.v==='Former' && pd.tobaccoPackYears.v==='10', 'dictation: former smoker, 10 pack-years');
ok(/Occasional/.test(pd.alcoholStatus.v) && pd.cannabisStatus.v==='Never', 'dictation: alcohol socially, no cannabis', pd.alcoholStatus.v+' / '+pd.cannabisStatus.v);
ok(JSON.stringify(pd.comorbidities.v)===JSON.stringify(['Hypertension','Sleep apnea']), 'dictation: conditions, "denies diabetes" skipped', JSON.stringify(pd.comorbidities.v));
ok(['Gabapentin','Naproxen','Atorvastatin'].every(x=>pd.meds.v.includes(x)), 'dictation: medications', JSON.stringify(pd.meds.v));
ok(pd.priorAuth.v==='Approved' && pd.setting.v==='Hospital outpatient', 'dictation: authorization and setting', pd.priorAuth.v+' / '+pd.setting.v);
ok(!ev('ikParse(IK_SAMPLE).surgery'), 'referral: MRI levels are not read as an operation');

const pf = ev(`ikParse(ikStructured(IK_SAMPLE_FHIR,'r.json'))`);
ok(pf.name.v==='Ada Okonkwo' && pf.dob.v==='1968-04-09' && pf.sexAtBirth.v==='Female' && pf.mrn.v==='NSG-311902', 'FHIR: patient', `${pf.name.v} ${pf.dob.v} ${pf.sexAtBirth.v} ${pf.mrn.v}`);
ok(pf.payer.v==='Medicare' && pf.heightCm.v==='165.0' && pf.race.v==='Black or African American', 'FHIR: coverage, height, race');
ok(pf.region.v==='Lumbar' && /stenosis/i.test(pf.dx.v), 'FHIR: diagnosis and region', pf.dx.v);
ok(pf.surgery.v.levels['L4-L5'].tx==='facet' && pf.surgery.v.levels['L4-L5'].device==='Facet system H1' && pf.surgery.v.date==='2026-11-18', 'FHIR: TOPS procedure with date');
ok(pf.tobaccoStatus.v==='Never' && pf.comorbidities.v.includes('Diabetes mellitus') && pf.comorbidities.v.includes('Osteoporosis / osteopenia'), 'FHIR: smoking and conditions');
ok(pf.meds.v.includes('Metformin') && pf.meds.v.includes('Vitamin D'), 'FHIR: medications', JSON.stringify(pf.meds.v));

const ccda = `<?xml version="1.0"?><ClinicalDocument xmlns="urn:hl7-org:v3"><recordTarget><patientRole><id extension="NSG-55120" root="1.2"/>
<addr><streetAddressLine>12 Pier Ave</streetAddressLine><city>Hermosa Beach</city><state>CA</state><postalCode>90254</postalCode></addr>
<telecom value="tel:+1-310-555-0177"/><telecom value="mailto:lee.demo@example.com"/>
<patient><name><given>Jordan</given><family>Lee</family></name><administrativeGenderCode code="M" displayName="Male"/><birthTime value="19800315"/>
<raceCode displayName="Asian"/><ethnicGroupCode displayName="Not Hispanic or Latino"/></patient></patientRole></recordTarget>
<component><structuredBody><component><section><title>Assessment</title><text>Cervical myelopathy at C4-C5.</text></section></component>
<component><section><title>Social history</title><text>Never smoker. Denies alcohol.</text></section></component></structuredBody></component></ClinicalDocument>`;
const pc = ev(`ikParse(ikStructured(${JSON.stringify(ccda)},'note.xml'))`);
ok(pc.name.v==='Jordan Lee' && pc.dob.v==='1980-03-15' && pc.sexAtBirth.v==='Male' && pc.mrn.v==='NSG-55120', 'C-CDA: patient', `${pc.name.v} ${pc.dob.v} ${pc.mrn.v}`);
ok(/555-0177/.test(pc.phone.v) && pc.email.v==='lee.demo@example.com' && pc.race.v==='Asian' && pc.region.v==='Cervical', 'C-CDA: contact, race, region');
ok(pc.tobaccoStatus.v==='Never' && pc.alcoholStatus.v==='Never', 'C-CDA: social history');

const csv = 'Last Name,First Name,Date of Birth,Gender,Mobile Phone,Email,Insurance\nNguyen,Linh,03/02/1975,F,(213) 555-0123,linh.demo@example.com,Aetna PPO\n';
const pv = ev(`ikParse(ikStructured(${JSON.stringify(csv)},'export.csv'))`);
ok(pv.name.v==='Linh Nguyen' && pv.dob.v==='1975-03-02' && pv.sexAtBirth.v==='Female' && pv.phone.v==='(213) 555-0123' && pv.payer.v==='Commercial', 'CSV export row', `${pv.name.v} ${pv.dob.v} ${pv.phone.v}`);

// a dictation after the referral adds the operation and history, and it carries into Enroll case
ev(`intakeQueueSet([]); intake=newIntake(); ikApply(ikParse(IK_SAMPLE)); ikApply(ikParse(IK_SAMPLE_DICT));`);
ok(ev('intake.name')==='Daniel James Brennan' && ev("intake.surgery.levels['C5-C6'].device")==='Cervical disc A1' && ev('intake.meds.length')>=3, 'referral + dictation combine', ev('JSON.stringify([intake.name, intake.surgery, intake.meds])'));
ev(`intake.auto={}; const q=intakeQueue(); q.push({...JSON.parse(JSON.stringify(intake)), sent:new Date().toISOString()}); intakeQueueSet(q); currentUser=ACCOUNTS.find(a=>a.scope==='all'); applyScope();`);
ev(`intakeStartEnroll(intake.id)`);
ok(ev("draft.levels['C5-C6'].tx")==='adr' && ev("draft.levels['C5-C6'].device")==='Cervical disc A1' && ev("draft.levels['C6-C7'].tx")==='fusion', 'Enroll case gets the operation');
ok(ev('draft.tobaccoStatus')==='Former' && ev('draft.comorbidities.includes("Hypertension")') && ev('draft.meds.some(m=>m.agent==="Gabapentin" && m.cls==="Neuropathic agent")'), 'Enroll case gets the history and medications');
ok(ev('draft.priorAuth')==='Approved' && ev('draft.setting')==='Hospital outpatient', 'Enroll case gets authorization and setting');
const left = ev('enrollMissing(draft).map(x=>x.label)');
console.log('     still to fill on Enroll case:', left.join(', '));

// a source added by mistake can be removed, and only what it filled in goes with it
w.eval("localStorage.clear(); intake=newIntake(); intakeStep=0; intakeSent=null; intakeDocText=''; intakeReadText=''; intakeFillMsg=null; go('intake')");
const btnT = t => [...d.querySelectorAll('#content button')].find(b=>b.textContent.includes(t));
btnT('Try a sample referral').click(); btnT('Try a sample dictation').click();
w.eval("intake.mrn='TYPED-123'; delete intake.auto.mrn; intakeSave()");
const xs = () => [...d.querySelectorAll('.srcx')];
ok(xs().length===2, 'each source has a remove button');
xs()[1].click(); xs()[1].click();
const after = JSON.parse(w.eval("JSON.stringify([intake.docs.map(d=>d.name), intake.name, intake.mrn, Object.keys(intake.surgery.levels).length, intake.tobaccoStatus])"));
ok(after[0].length===1 && after[0][0]==='Sample referral', 'the dictation is gone from the sources', JSON.stringify(after[0]));
ok(after[1]==='Daniel James Brennan' && after[2]==='TYPED-123', 'what the referral filled and what a person typed both stay');
ok(after[3]===0 && after[4]==='', 'what only the dictation filled (operation, smoking) is cleared', JSON.stringify(after));
// the photo button asks for the camera, upload does not
let pick=null; w.HTMLInputElement.prototype.click=function(){ pick={accept:this.accept, capture:this.getAttribute('capture'), multiple:this.multiple}; };
/* jsdom has no camera, so Take photos falls back to the phone's camera app */
[...d.querySelectorAll('#content .cap > *')].find(x=>x.textContent.includes('Take photos')).click();
await new Promise(r=>setTimeout(r,50));
ok(pick && pick.capture==='environment' && pick.accept==='image/*', 'Take photos falls back to the camera app where the page cannot open the camera', JSON.stringify(pick));
[...d.querySelectorAll('#content .cap > *')].find(x=>x.textContent.includes('Choose photos')).click();
ok(pick && !pick.capture && pick.accept==='image/*' && pick.multiple, 'Choose photos opens the gallery, several at once', JSON.stringify(pick));
[...d.querySelectorAll('#content .cap > *')].find(x=>x.textContent.includes('Upload files')).click();
ok(pick && !pick.capture && /\.pdf/.test(pick.accept), 'Upload files opens files and the gallery');
/* no speech recognition (Samsung Internet): the box opens for the keyboard microphone */
delete w.webkitSpeechRecognition; delete w.SpeechRecognition;
[...d.querySelectorAll('#content .cap > *')].find(x=>x.textContent.includes('Dictate')).click();
ok(d.querySelector('details.capbox').open && /keyboard/.test(d.querySelector('#content').textContent), 'without speech recognition, dictation points to the keyboard microphone');
if(errors.length){ console.log('--- errors ---'); errors.forEach(e=>console.log(e)); fails++; }
console.log(fails? `\n${fails} FAILED` : '\nINTAKE CHECKS PASS');
process.exit(fails?1:0);
