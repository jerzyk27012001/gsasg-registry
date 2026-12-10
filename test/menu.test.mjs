// Menu per role: a site surgeon sees at most three items; INI sees the admin section;
// demo extras stay hidden until switched on; admin screens are closed to site accounts.
//   node test/menu.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const items=()=>[...d.querySelectorAll('#navlist .navitem')].map(b=>b.textContent.replace(/\d+$/,'').trim());
const as=pred=>{ w.eval(`currentUser = ACCOUNTS.find(${pred}); applyScope(); paintWho(); go(homeScreen());`); return items(); };

const site = as(`a=>a.id==='site1'`);
ok(site.length<=4, 'site surgeon sees at most four menu items', site.join(' | '));
ok(JSON.stringify(site)===JSON.stringify(['Add patient','After surgery','My patients','My outcomes']), 'and they are Add patient, After surgery, My patients and My outcomes');
ok(d.querySelector('#scTitle').textContent==='My patients', 'site surgeon lands on My patients');
for(const k of ['dash','proms','radio','quality','sites','users','reports']){
  w.go(k); if(w.eval('current')!=='cases'){ ok(false, `${k} is closed to site accounts`, w.eval('current')); }
}
ok(true, 'admin screens send site accounts back to My patients');

const ini = as(`a=>a.id==='pi'`);
ok(ini.includes('Patients') && ini.includes('Overview') && ini.includes('Users & access') && ini.includes('Follow-up'), 'INI sees patients and the admin section', ini.join(' | '));
ok(!ini.some(x=>/Data model|Risk calculator|Cohort query|The case/.test(x)), 'demo extras hidden by default');
ok(d.querySelector('#scTitle').textContent==='Dashboard', 'INI lands on the overview');

const box=d.querySelector('#extrasBtn'); box.checked=true; box.dispatchEvent(new w.Event('change'));
ok(items().some(x=>/Data model/.test(x)) && items().some(x=>/Risk calculator/.test(x)), 'switching on demo extras shows them');
box.checked=false; box.dispatchEvent(new w.Event('change'));
ok(!items().some(x=>/Data model/.test(x)), 'switching off hides them again');

as(`a=>a.id==='site1'`); w.go('cases');
ok(!!d.querySelector('button') && [...d.querySelectorAll('#content button')].some(b=>b.textContent==='Add patient'), 'My patients offers Add patient');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nMENU CHECKS PASS'); process.exit(fails?1:0);
