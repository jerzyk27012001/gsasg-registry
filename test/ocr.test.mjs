// What the reader gets from real Tesseract output (the engine the app uses) for
// Jane Doe's consult as a phone screenshot and as a blurry, tilted photo, and her
// operative report as a poor photo. The .ocr.txt files are Tesseract 5 output of
// the .png files beside them.   node test/ocr.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const read = f => { w.__t = w.eval('ikOcrFix')(readFileSync('test/fixtures/ocr/'+f,'utf8')); return Object.fromEntries(Object.entries(w.eval('ikParse(__t)')).map(([k,v])=>[k,JSON.parse(JSON.stringify(v.v))])); };
const want={name:'Jane M Doe',dob:'1968-03-14',sexAtBirth:'Female',email:'jane.doe.demo@example.com',address:'1187 Hollister Ave Apt 3, Santa Monica, CA 90405',
 heightCm:'165.1',weightKg:'64.4',payer:'Commercial',ethnicity:'Hispanic or Latino',race:'White',region:'Cervical',symptomMonths:'10',
 tobaccoStatus:'Former',tobaccoPackYears:'15',alcoholStatus:'Moderate (3–7 /wk)',cannabisStatus:'Never',priorSpine:'None',wcLit:'No',
 dx:r=>/radiculopathy/i.test(r||''), comorbidities:r=>Array.isArray(r)&&r.includes('Hypertension')&&r.includes('Thyroid disease'),
 comorbiditiesNo:r=>Array.isArray(r)&&r.includes('Diabetes mellitus'), surgery:r=>r===undefined};
for(const f of ['consult-screenshot.ocr.txt','consult-photo.ocr.txt']){
  const r=read(f); const bad=Object.entries(want).filter(([k,e])=> typeof e==='function'? !e(r[k]) : r[k]!==e).map(([k])=>k+'='+JSON.stringify(r[k]));
  ok(bad.length===0, `${f}: every field of the consult`, bad.join(', '));
}
const o=read('opnote-poor-photo.ocr.txt');
ok(o.surgery && o.surgery.date==='2026-10-21' && o.surgery.levels['C5-C6'] && o.surgery.levels['C5-C6'].tx==='adr' && o.surgery.levels['C5-C6'].device==='prodisc C Vivo'
   && o.surgery.levels['C6-C7'] && o.surgery.levels['C6-C7'].tx==='fusion', 'poor photo of the op note: date, both levels and the device', JSON.stringify(o.surgery));
ok(o.ebl==='<50' && o.ioComp==='None' && o.losNights==='1', 'poor photo of the op note: blood loss, complications, stay');
ok(!o.name || !/\d/.test(o.name), 'a garbled name ("Jane O08") is left blank, not filled', JSON.stringify(o.name));
ok(w.eval(`ikOcrFix('PMH: HIN, GERD. No OM. Email: jane.doe. demo@example.com')`)==='PMH: HTN, GERD. No DM. Email: jane.doe.demo@example.com', 'image-reading slips fixed');
ok(w.eval(`ikOcrFix('Wt 142 1b, D0B: 03/14/1968, ¢5-6')`)==='Wt 142 lb, DOB: 03/14/1968, C5-6', 'more slips: 1b, D0B, ¢');
// PDF pieces are joined by position: touching pieces with nothing, columns with a gap
const join = w.eval('ikPdfJoin');
const P = (s,x,y,w2) => ({str:s, transform:[10,0,0,10,x,y], width:w2});
ok(join([P('W',40,700,6),P('t 14',46,700,24),P('2 lb',70,700,24),P('BMI 23.6',130,700,48)])==='Wt 142 lb  BMI 23.6', 'PDF pieces split inside a word are joined back', JSON.stringify(join([P('W',40,700,6),P('t 14',46,700,24),P('2 lb',70,700,24),P('BMI 23.6',130,700,48)])));
ok(join([P('Ht 5’5”',40,700,42),P('Wt',90,700,12),P('142 lb',40,686,36)])==='Ht 5’5” Wt\n142 lb', 'a normal gap is one space, a step down a new line');
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nOCR CHECKS PASS'); process.exit(fails?1:0);
