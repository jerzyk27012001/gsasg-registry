// A fictional patient written in a different style from the built-in samples:
// a DrChrono-style consult, a hospital operative report and a post-op dictation.
// Checks what the note reader gets from each.   node test/janedoe.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const doc = f => readFileSync('test/fixtures/jane-doe/'+f,'utf8');
const read = f => { w.__t = doc(f); return Object.fromEntries(Object.entries(w.eval('ikParse(__t)')).map(([k,v])=>[k, JSON.parse(JSON.stringify(v.v))])); };
const eq = (a,b) => JSON.stringify(a)===JSON.stringify(b);

const c = read('1-clinic-note.txt');
const want1 = {name:'Jane M Doe', dob:'1968-03-14', sexAtBirth:'Female', email:'jane.doe.demo@example.com',
  address:'1187 Hollister Ave Apt 3, Santa Monica, CA 90405', heightCm:'165.1', weightKg:'64.4', payer:'Commercial',
  ethnicity:'Hispanic or Latino', race:'White', language:'English', region:'Cervical', symptomMonths:'10',
  tobaccoStatus:'Former', tobaccoPackYears:'15', alcoholStatus:'Moderate (3–7 /wk)', cannabisStatus:'Never',
  priorSpine:'None', wcLit:'No'};
for(const [k,v] of Object.entries(want1)) ok(eq(c[k],v), 'consult: '+k, JSON.stringify(c[k]));
ok(/radiculopathy/i.test(c.dx||''), 'consult: diagnosis from the A/P line', c.dx);
ok(['Hypertension','Thyroid disease'].every(x=>(c.comorbidities||[]).includes(x)) && (c.comorbiditiesNo||[]).includes('Diabetes mellitus'), 'consult: conditions, and "No DM" as a no', JSON.stringify([c.comorbidities,c.comorbiditiesNo]));
ok(!c.surgery, 'consult: a recommended operation is not recorded as done');

const o = read('2-op-note.txt');
ok(o.mrn==='PSJ-88120457' && o.dob==='1968-03-14', 'op note: MRN and date of birth');
ok(o.surgery && o.surgery.date==='2026-10-21', 'op note: date of operation');
ok(o.surgery && eq(o.surgery.levels['C5-C6'], {tx:'adr', device:'prodisc C Vivo'}), 'op note: C5-6 is a disc replacement with its device, despite the discectomy listed first', JSON.stringify(o.surgery&&o.surgery.levels['C5-C6']));
ok(o.surgery && o.surgery.levels['C6-C7'] && o.surgery.levels['C6-C7'].tx==='fusion', 'op note: C6-7 fusion');
ok(o.ioComp==='None' && o.losNights==='1' && o.ebl==='<50', 'op note: complications none, one night, blood loss', JSON.stringify([o.ioComp,o.losNights,o.ebl]));

const d = read('3-dax-dictation.txt');
ok(!(d.meds||[]).includes('Gabapentin'), 'dictation: "off the gabapentin" is not a current medicine');
ok(d.losNights==='1', 'dictation: home on post-op day one');
ok(d.surgery && d.surgery.levels['C5-C6'] && d.surgery.levels['C5-C6'].tx==='adr', 'dictation: C5-6 disc replacement');

// levels listed together, and "diskectomy" spelled with a k
w.__t = '1. C5-6 and C6-7 complete anterior cervical diskectomy.\n2. C5-6 and C6-7 anterior cervical interbody fusion.';
const lv = JSON.parse(JSON.stringify(w.eval('ikParse(__t)').surgery.v.levels));
ok(lv['C5-C6'] && lv['C5-C6'].tx==='fusion' && lv['C6-C7'] && lv['C6-C7'].tx==='fusion', 'levels listed together both get the procedure', JSON.stringify(lv));
w.__t = 'L4-L5 and L5-S1 total disc replacement with prodisc L.';
const lv2 = JSON.parse(JSON.stringify(w.eval('ikParse(__t)').surgery.v.levels));
ok(lv2['L4-L5'] && lv2['L4-L5'].device==='prodisc L' && lv2['L5-S1'] && lv2['L5-S1'].tx==='adr', 'two-level lumbar disc replacement', JSON.stringify(lv2));

// the same consult as text taken out of a PDF: wrapped lines and wide gaps
const p = read('5-clinic-note-from-pdf.txt');
ok(p.name==='Jane M Doe' && p.address==='1187 Hollister Ave Apt 3, Santa Monica, CA 90405' && p.cannabisStatus==='Never' && p.weightKg==='64.4', 'PDF text: name, address, cannabis and weight', JSON.stringify([p.name,p.address,p.cannabisStatus,p.weightKg]));
ok(!p.surgery, 'PDF text: a wrapped "(C6-7 too degenerated for arthroplasty)" is not an operation', JSON.stringify(p.surgery||null));
// a photo read with typical misreads ("Job" for DOB, "1b" for lb)
w.__t = 'Patient: DOE, JANE M  Job: 03/14/1968  Sex: F\nVitals: Ht 5\'5"  Wt 142 1b';
const o2 = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(w.eval('ikParse(__t)')).map(([k,v])=>[k,v.v]))));
ok(o2.name==='Jane M Doe' && o2.dob==='1968-03-14' && o2.weightKg==='64.4', 'photo misreads: name stops at the next label, "Job" read as DOB, "1b" as lb', JSON.stringify([o2.name,o2.dob,o2.weightKg]));
// a document for another patient never fills in the current one
w.__t = doc('1-clinic-note.txt');
ok(w.eval(`ikOtherPatient({name:'Daniel James Brennan', dob:'1971-07-22'}, ikParse(__t))`)==='Jane M Doe', 'a different patient is recognised');
ok(w.eval(`ikOtherPatient({name:'Jane M Doe', dob:''}, ikParse(__t))`)===null && w.eval(`ikOtherPatient({}, ikParse(__t))`)===null, 'the same patient, or an empty form, is not');

const [g, h0] = doc('4-stickers.txt').split('\n').filter(l=>/^[(+]/.test(l));
const h = h0 + w.eval(`hibcCheck(${JSON.stringify(h0)})`);
const lg = w.eval(`udiLookup(udiParse(${JSON.stringify(g)}))`), lh = w.eval(`udiLookup(udiParse(${JSON.stringify(h)}))`);
ok(lg && lg.tx==='adr' && w.eval(`udiParse(${JSON.stringify(g)}).expiry`)==='2030-01-31', 'stickers: GS1 disc with expiry');
ok(lh && lh.tx==='fusion', 'stickers: HIBCC cage');
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nJANE DOE CHECKS PASS'); process.exit(fails?1:0);
