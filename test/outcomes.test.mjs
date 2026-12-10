// My outcomes: numbers match a hand calculation, small numbers hidden, case-mix
// adjustment uses only other surgeons, no other surgeon named.   node test/outcomes.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const who='A. Vokshoor';
const R = JSON.parse(JSON.stringify(ev(`surgeonOutcomes(${JSON.stringify(who)})`)));
// hand calculation straight from the raw cases
const cases = JSON.parse(ev(`JSON.stringify(ALL_CASES.map(c=>({s:c.surgeon,r:c.region,days:c.daysSince,pre:c.proms.pre&&c.proms.pre.primary,y1:c.proms['1y']&&c.proms['1y'].primary,y2:c.proms['2y']&&c.proms['2y'].primary})))`));
const mine = cases.filter(c=>c.s===who);
ok(R.n===mine.length && R.n>0, 'patient count', `${R.n} vs ${mine.length}`);
const fuE = mine.filter(c=>c.days>=365), fu = 100*fuE.filter(c=>c.y1!=null).length/fuE.length;
const m1 = mine.filter(c=>c.pre!=null && c.y1!=null);
const mc1 = 100*m1.filter(c=>c.pre-c.y1 >= (c.r==='Lumbar'?12.8:15)).length/m1.length;
const imp = m1.reduce((a,c)=>a+(c.pre-c.y1),0)/m1.length;
const get = k => R.measures.find(m=>m.k===k);
ok(Math.abs(get('fu1y').obs-fu)<1e-9 && get('fu1y').n===fuE.length, '1-year follow-up rate matches hand calculation', `${get('fu1y').obs.toFixed(1)}% of ${fuE.length}`);
ok(Math.abs(get('mcid1y').obs-mc1)<1e-9, 'MCID at 1 year matches hand calculation', mc1.toFixed(1)+'%');
ok(Math.abs(get('imp1y').obs-imp)<1e-9, 'mean improvement matches hand calculation', imp.toFixed(2));
const all = cases.filter(c=>c.days>=365);
ok(Math.abs(get('fu1y').reg - 100*all.filter(c=>c.y1!=null).length/all.length)<1e-9, 'registry average matches hand calculation');
ok(R.measures.every(m=>m.exp==null || (m.exp>=0 && (!m.pct || m.exp<=100))), 'expected values in range');
// adjustment draws only on other surgeons: changing this surgeon's own outcomes leaves "expected" unchanged
const e0 = get('mcid1y').exp;
ev(`ALL_CASES.filter(c=>c.surgeon===${JSON.stringify(who)} && c.proms['1y']).forEach(c=>{ c._b=c.proms['1y'].primary; c.proms['1y'].primary=100; })`);
const e1 = JSON.parse(JSON.stringify(ev(`surgeonOutcomes(${JSON.stringify(who)})`))).measures.find(m=>m.k==='mcid1y');
ok(Math.abs(e1.exp-e0)<1e-9 && e1.obs===0, 'expected comes only from other surgeons’ patients', `exp ${e0.toFixed(1)} → ${e1.exp.toFixed(1)}`);
ev(`ALL_CASES.filter(c=>c._b!=null).forEach(c=>{ c.proms['1y'].primary=c._b; delete c._b; })`);
// small numbers
const small = ev(`SURGEONS.map(s=>[s,surgeonOutcomes(s)]).find(([s,r])=>r.measures.some(m=>m.n<OUT_MIN&&m.n>0)||r.devices.some(x=>x.n<OUT_MIN))`);
if(small){ const r=small[1]; ok(r.devices.filter(x=>x.n<10).every(x=>x.rf==null), 'devices with fewer than 10 patients get no rate'); }
// screen, per role
ev(`currentUser = ACCOUNTS.find(a=>a.id==='site1'); applyScope(); go('outcomes')`);
const txt = d.querySelector('#content').textContent;
const me = ev('ownSurgeon()');
ok(ev('current')==='outcomes' && txt.includes(me), 'site surgeon opens My outcomes on their own results', me);
const others = ev('SURGEONS').filter(s=>!ev(`surgeonsAt(currentUser.scope)`).includes(s));
ok(!ev('SURGEONS').filter(s=>s!==me).some(s=>txt.includes(s)), 'no other surgeon is named, not even a colleague at the same site');
ok(/Expected/.test(txt) && /Registry average/.test(txt) && !!d.querySelector('#content svg'), 'shows expected, registry average and a chart');
ok([...d.querySelectorAll('#content button')].some(b=>b.textContent==='Download PDF'), 'PDF export offered');
ok(/@media print/.test(d.documentElement.innerHTML), 'print layout defined');
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nOUTCOMES CHECKS PASS'); process.exit(fails?1:0);
