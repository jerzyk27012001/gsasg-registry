// Bulk import: CSV parsing, automatic column matching, rows read like single records,
// duplicates blocked, chosen rows land in the Add patient queue.   node test/import.test.mjs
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
const btn=t=>[...d.querySelectorAll('#content button')].find(b=>b.textContent.trim().startsWith(t));

const rows = JSON.parse(JSON.stringify(ev(`csvParse('a;b;c\\n"x; y";"line1\\nline2";"say ""hi"""\\n')`)));
ok(rows.length===2 && rows[1][0]==='x; y' && rows[1][1]==='line1\nline2' && rows[1][2]==='say "hi"', 'CSV: semicolons, quotes, line breaks inside quotes', JSON.stringify(rows));

ev(`localStorage.clear(); intakeQueueSet([]);`);
w.go('import');
click(btn('Try a sample DrChrono export'));
const map = ev('importState.map.join("|")');
ok(map==='MRN|__last|__first|DOB|Sex|Phone|Email|Address|__city|__state|__zip|Insurance|Race|Ethnicity|__surgeon|Date of surgery|__proc', 'columns matched automatically', map);
const trs=[...d.querySelectorAll('#content tbody tr')];
ok(trs.length===6, 'six rows shown');
const txt=i=>trs[i].textContent;
ok(/Alvarez, Rosa/.test(txt(0)) && /C5-C6 ADR \(Cervical disc A1\)/.test(txt(0)) && /Ready, operation read/.test(txt(0)), 'row 1: ADR with device read from the procedure text', txt(0));
ok(/L4-L5 Facet \(Facet system H1\)/.test(txt(1)), 'row 2: TOPS', txt(1));
ok(/C4-C5 ADR \(Cervical disc C1\)/.test(txt(2)) && /C5-C6 Fusion/.test(txt(2)), 'row 3: hybrid', txt(2));
ok(/Lumbar/.test(txt(4)) && /L5-S1 ADR \(Lumbar disc C3\)/.test(txt(4)), 'row 5: lumbar disc', txt(4));
ok(/No patient name/.test(txt(5)) && trs[5].querySelector('input').disabled, 'a row without a name cannot be imported');
ok(ev("importRow(importState.rows[0], importState.map).address")==='14 Rose Ave, Venice, CA 90291', 'address joined from street, city, state, ZIP');
ok(ev("importRow(importState.rows[0], importState.map).doctorInCharge")==='A. Vokshoor', 'surgeon matched from the provider column');
// a wrong match can be changed with a tap
const sel=d.querySelectorAll('.impmap select')[16]; sel.value=''; sel.dispatchEvent(new w.Event('change'));
ok(!/Cervical disc A1/.test(d.querySelector('#content tbody tr').textContent), 'ignoring the procedure column removes the operation');
const sel2=d.querySelectorAll('.impmap select')[16]; sel2.value='__proc'; sel2.dispatchEvent(new w.Event('change'));
click(btn('Import 5'));
ok(ev('intakeQueue().length')===5 && ev('current')==='cases', 'five patients imported into the queue');
ok(ev("intakeQueue().every(x=>x.id && x.sent && !x.auto)"), 'queue items are complete');
w.go('import'); click(btn('Try a sample DrChrono export'));
ok([...d.querySelectorAll('#content tbody tr')].slice(0,5).every(tr=>/Already waiting in Add patient/.test(tr.textContent)), 'importing again: all marked as already waiting');
ok(btn('Import 0') && btn('Import 0').disabled, 'nothing to import the second time');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nIMPORT CHECKS PASS'); process.exit(fails?1:0);
