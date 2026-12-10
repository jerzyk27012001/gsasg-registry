// Questionnaires by text: send, the patient's phone page, scoring onto the case,
// "another operation?" → coordinator records request.   node test/epro.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
w.HTMLElement.prototype.scrollIntoView=()=>{}; w.scrollTo=()=>{};
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const click=n=>n.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const btns=()=>[...d.querySelectorAll('#content button')];
const btn=t=>btns().find(b=>b.textContent.trim()===t);

ev('localStorage.clear()');
w.go('proms');
const q0 = ev('(()=>{ const q=dueNow()[0]; return {id:q.c.id, k:q.tp.k, region:q.c.region, name:q.c.name}; })()');
const row = ()=>[...d.querySelectorAll('#content tbody tr')].find(tr=>tr.textContent.includes(q0.id));
ok(/Not sent/.test(row().textContent), 'due patient starts as Not sent');
click([...row().querySelectorAll('button')].find(b=>b.textContent==='Send link'));
ok(/Sent by/.test(row().textContent), 'Send link → Sent by text/email', row().querySelector('.olab').textContent);
click([...row().querySelectorAll('button')].find(b=>b.textContent==='Send reminder'));
ok(/Reminder 1 sent/.test(row().textContent), 'second tap sends a reminder');
click([...row().querySelectorAll('button')].find(b=>b.textContent==='Patient view'));
ok(ev('current')==='survey' && d.body.classList.contains('patientview'), 'patient view opens without the registry menu');
ok(/question 1 of 16/.test(d.querySelector('#content').textContent), '16 questions (10 disability, 2 pain, health, 3 more)', d.querySelector('.svstep').textContent);
for(let i=0;i<10;i++) click([...d.querySelectorAll('.svopts button')][1]);   // all "1"
click([...d.querySelectorAll('.svnrs button')][3]);
click([...d.querySelectorAll('.svnrs button')][2]);
click(btn('Next'));
click(btn('Yes')); click(btn('Working, full duties')); click(btn('Yes'));
ok(/About that operation/.test(d.querySelector('#content').textContent), 'a yes to another operation asks where and when');
click(btn('At another hospital')); click(btn('3 to 12 months ago')); click(btn('Send my answers'));
ok(/Thank you/.test(d.querySelector('#content').textContent), 'thank-you page');
const p = ev(`ALL_CASES.find(c=>c.id==='${q0.id}').proms['${q0.k}']`);
ok(p.primary===20 && p.axial===3 && p.limb===2 && p.eqVas===70 && p.satisfied===true && p.source==='Patient by text', 'scores land on the case (all-1 answers = 20/100)', JSON.stringify(p));
const qs = ev(`ALL_CASES.find(c=>c.id==='${q0.id}').queries.filter(q=>q.field==='Secondary surgery' && q.status==='Open').length`);
ok(qs===1, 'coordinator gets a records request for the outside operation', String(qs)+' '+JSON.stringify(ev(`ALL_CASES.find(c=>c.id==='${q0.id}').queries.map(q=>q.field+':'+q.status)`)));
ok(ev(`outreachGet(ALL_CASES.find(c=>c.id==='${q0.id}'),'${q0.k}').completed`)===true, 'outreach marked completed');
click(btn('Exit patient view (demo)'));
ok(ev('current')==='proms' && !d.body.classList.contains('patientview') && !row(), 'back on Follow-up; the patient is no longer due');
const before = ev('dueNow().length');
click(btn('Send all due links'));
ok(ev(`dueNow().every(q=>outreachGet(q.c,q.tp.k))`) && before>0, 'Send all due links covers everyone due', before+' due');
ok(/Hola .* Responda STOP/.test(d.querySelector('#content').textContent), 'Spanish text shown with STOP opt-out');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nQUESTIONNAIRE CHECKS PASS'); process.exit(fails?1:0);
