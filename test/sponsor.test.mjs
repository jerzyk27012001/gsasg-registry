// Sponsor reports: only the sponsor's own devices at device level, no identifiers,
// small cells suppressed, other companies never named.   node test/sponsor.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const makers = ev('sponsorList()');
ok(makers.includes('Demo Company C') && makers.includes('Demo Company A'), 'sponsors listed', makers.join(', '));
let leaks=0, rowsTotal=0;
for(const m of makers){
  const rep = JSON.parse(JSON.stringify(ev(`sponsorReport(${JSON.stringify(m)})`)));
  const mine = new Set(ev(`Object.values(DEVICES).flat().filter(([,x])=>x===${JSON.stringify(m)}).map(([n])=>n)`));
  rowsTotal += rep.rows.length;
  rep.rows.forEach(r=>{ if(!mine.has(r.device)) leaks++; });
  rep.devices.forEach(dv=>{ if(!mine.has(dv.device)) leaks++; });
  const csv = ev(`sponsorCsv(sponsorReport(${JSON.stringify(m)}))`);
  makers.filter(o=>o!==m).forEach(o=>{ if(csv.includes(o)) leaks++; });
  ev(`Object.values(DEVICES).flat().filter(([,x])=>x!==${JSON.stringify(m)}).map(([n])=>n)`).forEach(n=>{ if(n.length>4 && csv.includes(n) && !mine.has(n)) leaks++; });
}
ok(leaks===0 && rowsTotal>0, 'no sponsor ever sees another company’s device-level rows or names', `${rowsTotal} rows checked, ${leaks} leaks`);
const rep = JSON.parse(JSON.stringify(ev(`sponsorReport('Demo Company C')`)));
const r0 = rep.rows[0];
ok(r0 && !('name' in r0) && !('dob' in r0) && !('id' in r0) && /^P\d{4}$/.test(r0.patient) && /^\d{4}$/.test(String(r0.surgery_year)), 'rows carry no name, date of birth or record number', JSON.stringify(r0));
w.go('sponsor');
ok(/Demo Company C: your devices/.test(d.querySelector('#content').textContent) && /Registry average/.test(d.querySelector('#content').textContent), 'report screen shows the sponsor’s devices and the registry average');
ok([...d.querySelectorAll('#content td')].some(td=>/fewer than 5/.test(td.textContent)) || rep.devices.every(x=>x.n>=5), 'small cells suppressed');
ev(`currentUser = ACCOUNTS.find(a=>a.id==='site1'); applyScope(); go('sponsor')`);
ok(ev('current')==='cases', 'site accounts cannot open sponsor reports');
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nSPONSOR CHECKS PASS'); process.exit(fails?1:0);
