// iPad intake: document parsing, the four steps, the queue and the hand-off to Enroll case.
//   node test/intake.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';

const html = readFileSync('src/app.html','utf8');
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
ok(d.querySelector('#scTitle').textContent==='Patient intake', 'screen opens');
ok(!!d.querySelector('.drop') && !!d.querySelector('.ik textarea'), 'step 1: upload zone and paste box');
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
ok(/Patient intake/.test(d.querySelector('#navlist').textContent) && d.querySelector('#navlist .pill[style]').textContent==='1', 'nav shows queue count');

// ---- Enroll case hand-off ----
w.go('new');
const startBtn = btn('Start with');
ok(!!startBtn, 'Enroll case offers the queued patient', startBtn && startBtn.textContent);
click(startBtn); if(startBtn.isConnected) click(startBtn);  // second tap replaces the form already open
ok(ev('draft.name')==='Daniel Brennan' && ev('draft.dob')==='1971-07-22' && ev('draft.region')==='Cervical', 'draft filled from intake');
ok(ev('draft.payer')==='Commercial' && ev('draft.mrn')==='NSG-204817' && ev('draft.intakeImages.length')===2, 'payer, chart id, images carried over');
ok(/Started from iPad intake/.test(d.querySelector('#content').textContent), 'banner on Enroll case');

// site account sees only its own site's queue
ev(`currentUser = ACCOUNTS.find(a=>a.scope!=='all' && a.scope!==SITE_ROSTER[0].site); applyScope();`);
ok(ev('intakeVisibleQueue().length')===0, 'other site cannot see the queued patient');

if(errors.length){ console.log('--- errors ---'); errors.forEach(e=>console.log(e)); fails++; }
console.log(fails? `\n${fails} FAILED` : '\nINTAKE CHECKS PASS');
process.exit(fails?1:0);
