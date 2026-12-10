// Patient record hub: every tile and sub-section shows content, the picker switches patients,
// and the completeness links jump to the right sub-section.   node test/hub.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
w.HTMLElement.prototype.scrollIntoView=()=>{};
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const click=n=>n.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const ids=w.eval('CASES.map(c=>c.id)');
let empty=0, checked=0;
for(const id of ids.slice(0,12)){
  w.eval(`openCase('${id}')`);
  const tiles=[...d.querySelectorAll('.hubtile')];
  if(tiles.length!==5){ ok(false,'five tiles on '+id); continue; }
  for(let t=0;t<5;t++){
    click(d.querySelectorAll('.hubtile')[t]);
    const subs=d.querySelectorAll('.hubnav button').length;
    for(let s=0;s<subs;s++){
      click(d.querySelectorAll('.hubnav button')[s]);
      const body=d.querySelector('.hubbody'); checked++;
      if(!body || body.textContent.trim().length<30){ empty++; console.log('  thin:',id,t,s,body&&body.textContent.slice(0,60)); }
    }
  }
}
ok(empty===0, `every sub-section has content (${checked} checked)`);
w.eval(`openCase('${ids[0]}')`);
const pick=d.querySelector('.hubpick'); pick.value=ids[5]; pick.dispatchEvent(new w.Event('change'));
ok(w.eval('openCaseId')===ids[5] && d.querySelector('.hubsum').textContent.includes(ids[5]), 'patient picker switches record');
ok(w.eval(`caseHubJump('s_ae')`)===true && d.querySelector('.hubtitle').textContent==='Adverse events', 'jump link opens the right sub-section');
ok(d.querySelector('.hubtile[aria-pressed="true"] h4').textContent==='Events', 'and highlights its tile');
ok(d.documentElement.getAttribute('data-theme')==='light', 'light theme by default');
w.go('dash'); ok(!/Data model/.test(d.querySelector('#navlist').textContent), 'menu: demo extras hidden by default');
w.go('model'); ok(/Data model/.test(d.querySelector('#navlist').textContent), 'demo extras section shows while on one of its screens');
// re-opening the same sub-section still shows its content
w.eval(`openCase('${ids[2]}')`); click(d.querySelectorAll('.hubtile')[1]); click(d.querySelectorAll('.hubtile')[0]); click(d.querySelectorAll('.hubtile')[1]);
ok(d.querySelector('.hubbody').textContent.length>200, 'a section shows again after switching away and back');
if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nHUB CHECKS PASS'); process.exit(fails?1:0);
