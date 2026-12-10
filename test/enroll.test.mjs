// Core enrollment: after Add patient (referral + op-note dictation) only consent is left,
// so the case is saved with one tap plus Save; by hand, every core item is asked for.
//   node test/enroll.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
w.HTMLElement.prototype.scrollIntoView=()=>{};
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const click=n=>n.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const btn=t=>[...d.querySelectorAll('#content button')].find(b=>b.textContent.trim()===t);

// queue a patient the way the front desk would: referral photo + op-note dictation
ev(`localStorage.clear(); intakeQueueSet([]); intake=newIntake(); ikApply(ikParse(IK_SAMPLE)); ikApply(ikParse(IK_SAMPLE_DICT));
    const q=intakeQueue(); q.push({...JSON.parse(JSON.stringify(intake)), sent:new Date().toISOString()}); intakeQueueSet(q);`);
const before = ev('ALL_CASES.length');
w.go('cases');
click(btn('Check and save'));
ok(ev('current')==='new' && /Filled from Add patient/.test(d.querySelector('#content').textContent), 'My patients → Check and save opens the core form, filled');
const miss = ev('enrollMissing(draft).map(x=>x.label)');
ok(JSON.stringify(miss)===JSON.stringify(['Signed consent']), 'only signed consent is left', miss.join(', '));
ok(d.querySelectorAll('.ensec').length===5 && d.querySelectorAll('.ensec dl').length===4, 'complete sections show as a summary; consent is open');
const save = btn('Save to registry');
ok(save.disabled, 'Save waits for consent');
click(btn('Signed')); 
ok(!btn('Save to registry').disabled, 'one tap on Signed enables Save');
click(btn('Save to registry'));
await new Promise(r=>setTimeout(r,50));
const c = ev('ALL_CASES[ALL_CASES.length-1]');
ok(ev('ALL_CASES.length')===before+1 && ev('current')==='case', 'Save creates the case and opens it');
ok(c.name==='Daniel James Brennan' && c.levels['C5-C6'].tx==='adr' && c.levels['C5-C6'].device==='Cervical disc A1' && c.levels['C6-C7'].tx==='fusion', 'operation saved per level');
ok(c.date.toISOString().slice(0,10)==='2026-12-09', 'date of surgery from the dictation', c.date.toISOString());
ok(c.diabetes===false && c.osteoporosis===false && c.priorSpine==='None' && c.workersComp===false, 'explicit "no" answers saved', JSON.stringify({db:c.diabetes,op:c.osteoporosis,ps:c.priorSpine,wc:c.workersComp}));
ok(c.periop.losNights==='0' && c.periop.sameDay===true && c.periop.intraopComplication==='None', 'length of stay and complications saved');
ok(c.dxCat==='Radiculopathy' && c.consent.given===true && c.smoker===false, 'diagnosis category, consent, tobacco');
ok(ev('intakeQueue().length')===0, 'the patient leaves the waiting list');

// by hand: everything core is asked for
w.go('cases'); click(btn('Enroll by hand'));
ok(ev('current')==='new', 'Enroll by hand opens the core form');
const all = ev('enrollMissing(draft).length');
ok(all>=19 && d.querySelectorAll('.ensec dl').length===0 && btn('Save to registry').disabled, 'a blank form opens every section, Save disabled', 'missing '+all);
click([...d.querySelectorAll('.seg button')].find(b=>b.textContent==='Lumbar'));
ok(ev('draft.region')==='Lumbar' && ev("Object.keys(draft.levels).includes('L4-L5')"), 'switching region swaps the level list');
click([...d.querySelectorAll('.chip')].find(b=>b.textContent==='L4-L5'));
ok(ev("draft.levels['L4-L5'].tx")==='adr' && d.querySelectorAll('.svrow').length===1, 'tapping a level adds it with a procedure and device picker');
click(btn('Open the full form'));
ok(ev('current')==='newfull' && !!btn('Back to enrollment'), 'More detail opens the full form with a way back');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nENROLL CHECKS PASS'); process.exit(fails?1:0);
