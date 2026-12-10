// Surgeon's after-surgery confirm: UDI parsing (GS1 and HIBCC), the confirm screen
// needs no typing, and a confirmed operation is saved straight to the registry when
// nothing else is missing, or handed to the coordinator when consent is.
//   node test/surgery.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
w.HTMLElement.prototype.scrollIntoView=()=>{}; w.fetch=async()=>({ok:false});
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const click=n=>n.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const btn=t=>[...d.querySelectorAll('#content button')].find(b=>b.textContent.trim()===t);
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ---- UDI parsing ----
const SET='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
const check = s => SET[[...s].reduce((a,c)=>a+SET.indexOf(c),0)%43];   // independent of the app's own
const P = s => JSON.parse(JSON.stringify(ev(`udiParse(${JSON.stringify(s)})`)));
let p = P('(01)00999900010014(17)290430(10)MC24117(21)A0459');
ok(p.scheme==='GS1' && p.gtin==='00999900010014' && p.valid && p.expiry==='2029-04-30' && p.lot==='MC24117' && p.serial==='A0459', 'GS1 bracketed form', JSON.stringify(p));
p = P(']d20100999900010014172904301'+'0MC24117\x1d21A0459');
ok(p.gtin==='00999900010014' && p.expiry==='2029-04-30' && p.lot==='MC24117' && p.serial==='A0459', 'GS1 raw scanner form with group separator', JSON.stringify(p));
p = P('(01)00999900010015(17)290400');
ok(p.valid===false && p.expiry==='2029-04-30', 'GS1: bad check digit flagged; day 00 = end of month');
const h = '+H125ACDF071/$$3290630PK5530';
p = P(h+check(h));
ok(p.scheme==='HIBCC' && p.valid && p.lic==='H125' && p.pcn==='ACDF07' && p.uom==='1' && p.expiry==='2029-06-30' && p.lot==='PK5530', 'HIBCC primary + secondary ($$3 YYMMDD + lot)', JSON.stringify(p));
p = P(h+'Z'); ok(p.valid===false, 'HIBCC: wrong check character flagged');
const h2='+H124ISPD121'; p = P(h2+check(h2));
ok(p.valid && p.di==='+H124ISPD121' && ev(`udiLookup(udiParse(${JSON.stringify(h2+check(h2))})).device`)==='Interspinous device L1', 'HIBCC primary only, looked up in the catalog');
const h3='+H125ACDF071/$$0629LOT9'; p = P(h3+check(h3));
ok(p.expiry==='2029-06-30' && p.lot==='LOT9', 'HIBCC $$MMYY form', JSON.stringify(p));
ok(P('hello')===null || P('hello')==null, 'not a UDI → nothing');

// ---- confirm screen: referral + consent at the front desk; surgeon dictates and scans ----
ev(`localStorage.clear(); intakeQueueSet([]); intake=newIntake(); ikApply(ikParse(IK_SAMPLE)); intake.consentSigned='Yes';
    const q=intakeQueue(); q.push({...JSON.parse(JSON.stringify(intake)), sent:new Date().toISOString()}); intakeQueueSet(q);`);
const before = ev('ALL_CASES.length');
w.go('surgery');
const rows=[...d.querySelectorAll('.afterrow')];
ok(rows.length===1 && /Brennan/.test(rows[0].textContent), 'Cases to confirm lists the patient');
ok(d.querySelector('#navlist .navitem:nth-of-type(2) .pill') && /After surgery/.test(d.querySelector('#navlist').textContent), 'menu shows After surgery with a count');
click(rows[0]);
click(btn('Try a sample dictation'));
ok(ev("JSON.stringify(Object.keys(afterQueue()[0].surgery.levels))")==='["C5-C6","C6-C7"]', 'dictation fills the levels');
click(btn('Try sample stickers')); await wait(50);
const L = ev('afterQueue()[0].surgery.levels');
ok(L['C5-C6'].udiScheme==='GS1' && L['C5-C6'].device==='Cervical disc A1' && L['C5-C6'].size && L['C5-C6'].lot==='MC24117', 'GS1 sticker → C5-C6 Cervical disc A1 with size and lot', JSON.stringify(L['C5-C6']));
ok(L['C6-C7'].udiScheme==='HIBCC' && L['C6-C7'].device==='ACDF cage + plate' && L['C6-C7'].expiry==='2029-06-30', 'HIBCC sticker → C6-C7 cage', JSON.stringify(L['C6-C7']));
const typing=[...d.querySelectorAll('#content input:not([type=date]):not([type=file]), #content textarea')];
ok(typing.length===0, 'nothing on the confirm screen needs typing', typing.map(x=>x.type).join(','));
ok(ev('afterQueue()[0].ebl')==='<50' && ev('afterQueue()[0].ioComp')==='None' && ev('afterQueue()[0].losNights')==='0', 'blood loss, complications, discharge from the dictation');
const conf=btn('Confirm operation'); ok(conf && !conf.disabled, 'Confirm is ready');
click(conf); await wait(80);
const c = ev('ALL_CASES[ALL_CASES.length-1]');
ok(ev('ALL_CASES.length')===before+1 && ev('current')==='case', 'one tap saves the case to the registry');
ok(/^\(01\)00999900010014/.test(c.levels['C5-C6'].udi) && c.levels['C6-C7'].udi.startsWith('+H125ACDF071'), 'UDIs saved per level');
ok(c.periop.ebl==='<50' && c.surgeonConfirmed && c.surgeonConfirmed.by, 'blood loss and who confirmed are on the case');
ok(ev('intakeQueue().length')===0, 'patient leaves the queue');

// ---- consent missing: the operation is confirmed, the coordinator finishes ----
ev(`intake=newIntake(); ikApply(ikParse(IK_SAMPLE)); const q=intakeQueue(); q.push({...JSON.parse(JSON.stringify(intake)), sent:new Date().toISOString()}); intakeQueueSet(q);`);
w.go('surgery'); click(d.querySelector('.afterrow'));
click(btn('Try a sample dictation')); click(btn('Confirm operation')); await wait(50);
ok(ev('current')==='surgery' && /operation confirmed/.test(d.querySelector('#content').textContent) && /signed consent/.test(d.querySelector('#content').textContent), 'without consent it goes to the coordinator, and says what is left');
ok(ev('afterQueue().length')===0 && ev('intakeQueue().length')===1, 'off the surgeon list, still waiting for the coordinator');
w.go('cases'); ok(/operation confirmed/.test(d.querySelector('#content').textContent), 'My patients shows it as operation confirmed');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nAFTER-SURGERY CHECKS PASS'); process.exit(fails?1:0);
