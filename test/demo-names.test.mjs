// The public demo never shows a real company or product next to made-up results,
// while the note reader still recognises real product names in real notes.
//   node test/demo-names.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);
const REAL = ['Mobi-C','Prestige','prodisc','M6-C','M6-L','Simplify','Secure-C','Baguera','activL','TOPS','Dynesys','DSS-HPS','Cosmic',
  'coflex','Zimmer','Medtronic','Centinel','Orthofix','Globus','Spineart','Aesculap','Premia','Paradigm','Ulrich','Xtant'];
const makers = ev(`[...new Set(Object.values(DEVICES).flat().map(([,m])=>m))]`);
ok(makers.every(m=>m==='—' || /^Demo Company [A-Z]/.test(m)), 'every device maker in the demo is invented', makers.join(', '));
const used = ev(`[...new Set(ALL_CASES.flatMap(c=>Object.values(c.levels).map(L=>L.device)).filter(Boolean))]`);
const bad = used.filter(n=>REAL.some(r=>n.toLowerCase().includes(r.toLowerCase())));
ok(bad.length===0, 'no demo patient has a real product', bad.join(', '));
const seen=[];
for(const [acc,screens] of [['pi',['dash','cases','sponsor','outcomes','radio','reports','surgery','import']],['site1',['cases','outcomes','surgery']]]){
  ev(`currentUser = ACCOUNTS.find(a=>a.id==='${acc}'); applyScope();`);
  for(const s of screens){ w.go(s); const t=d.querySelector('#content').textContent;
    REAL.forEach(r=>{ if(t.toLowerCase().includes(r.toLowerCase())) seen.push(s+': '+r); }); }
}
ok(seen.length===0, 'no real company or product on any main screen', seen.join('; '));
const f = JSON.parse(JSON.stringify(ev(`ikParse('Operative note. C5-C6 total disc replacement with Mobi-C. L4-L5 decompression with TOPS facet arthroplasty.')`)));
const lv = f.surgery && f.surgery.v.levels || {};
ok(lv['C5-C6'] && lv['C5-C6'].device==='Mobi-C', 'a real note naming Mobi-C is still read as Mobi-C', JSON.stringify(lv['C5-C6']||null));
ok(lv['L4-L5'] && lv['L4-L5'].device==='TOPS System', 'a real note naming TOPS is still read as TOPS System', JSON.stringify(lv['L4-L5']||null));
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nDEMO NAME CHECKS PASS'); process.exit(fails?1:0);
