// Film viewer: DICOM header and pixel reading, windowing, angle / Cobb math, and the
// Films section in the patient record.   node test/viewer.test.mjs
import {JSDOM, VirtualConsole} from 'jsdom';
import {readFileSync} from 'node:fs';
const errors=[];
const vc=new VirtualConsole().on('jsdomError',e=>{const m=e.detail?.stack||e.message; if(!/Not implemented/.test(m)) errors.push(m);});
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/'});
const w=dom.window, d=w.document; await new Promise(r=>setTimeout(r,400));
w.HTMLElement.prototype.scrollIntoView=()=>{};
let fails=0; const ok=(c,l,x='')=>{console.log((c?'ok   ':'FAIL ')+l+(x?'  '+x:'')); if(!c) fails++;};
const ev=x=>w.eval(x);

// a 16×16, 16-bit, explicit little endian DICOM with pixel spacing and a window
const parts=[]; const pre=new Uint8Array(132); pre.set([68,73,67,77],128); parts.push(pre);
const short=(g,e,vr,bytes)=>{ const h=new Uint8Array(8); const dv=new DataView(h.buffer); dv.setUint16(0,g,true); dv.setUint16(2,e,true); h[4]=vr.charCodeAt(0); h[5]=vr.charCodeAt(1); dv.setUint16(6,bytes.length,true); parts.push(h,bytes); };
const long=(g,e,vr,bytes)=>{ const h=new Uint8Array(12); const dv=new DataView(h.buffer); dv.setUint16(0,g,true); dv.setUint16(2,e,true); h[4]=vr.charCodeAt(0); h[5]=vr.charCodeAt(1); dv.setUint32(8,bytes.length,true); parts.push(h,bytes); };
const s=t=>new TextEncoder().encode(t.length%2? t+' ' : t);
const us=n=>{ const b=new Uint8Array(2); new DataView(b.buffer).setUint16(0,n,true); return b; };
short(2,0x10,'UI',s('1.2.840.10008.1.2.1\0'));
short(8,0x60,'CS',s('CR')); short(8,0x20,'DA',s('20261002'));
short(0x28,2,'US',us(1)); short(0x28,4,'CS',s('MONOCHROME2')); short(0x28,0x10,'US',us(16)); short(0x28,0x11,'US',us(16));
short(0x28,0x30,'DS',s('0.25\\0.25')); short(0x28,0x100,'US',us(16)); short(0x28,0x103,'US',us(0));
short(0x28,0x1050,'DS',s('1100')); short(0x28,0x1051,'DS',s('800'));
const px=new Uint8Array(16*16*2); const pdv=new DataView(px.buffer); for(let i=0;i<256;i++) pdv.setUint16(i*2, 700+i*4, true);
long(0x7fe0,0x10,'OW',px);
const blob=new Uint8Array(parts.reduce((a,p)=>a+p.length,0)); let o=0; parts.forEach(p=>{ blob.set(p,o); o+=p.length; });
w.__ab = blob.buffer;
const h = JSON.parse(JSON.stringify(ev('dicomParse(__ab)')));
ok(h.rows===16 && h.cols===16 && h.bits===16 && h.spacing===0.25 && h.wc===1100 && h.ww===800 && h.modality==='CR' && h.studyDate==='2026-10-02', 'header: size, spacing, window, modality, date', JSON.stringify({r:h.rows,c:h.cols,sp:h.spacing,wc:h.wc,ww:h.ww}));
const vals = ev('Array.from(dicomPixels(__ab, dicomParse(__ab)))');
ok(vals[0]===700 && vals[255]===700+255*4, 'pixel values read', vals[0]+' … '+vals[255]);
const g = ev('Array.from(dicomWindow(dicomPixels(__ab, dicomParse(__ab)), dicomParse(__ab), 1100, 800).gray)');
ok(g[0]===Math.round((700-700)/800*255) && g[255]===Math.round((1720-700)/800*255>255?255:(1720-700)/800*255), 'window 1100/800 maps to 0–255', g[0]+' … '+g[255]);
ok(Math.abs(ev('angleDeg({x:1,y:0},{x:0,y:0},{x:0,y:1})')-90)<1e-9, 'angle tool: right angle = 90°');
ok(Math.abs(ev('cobbDeg({x:0,y:0},{x:10,y:0},{x:0,y:5},{x:10,y:5})'))<1e-9 && Math.abs(ev('cobbDeg({x:0,y:0},{x:10,y:0},{x:0,y:0},{x:10,y:Math.tan(Math.PI/6)*10})')-30)<1e-9, 'Cobb: parallel = 0°, 30° lines = 30°');
ok(ev('dicomParse(new ArrayBuffer(200))')===null, 'not a DICOM file → nothing');

ev(`caseHub={tile:'imaging',sub:'films'}; openCase(CASES.find(c=>Object.keys(c.radio).length>2).id)`);
ok(d.querySelector('.hubtitle').textContent==='Films' && d.querySelectorAll('.fvitem').length>=3 && /Open a film from this device/.test(d.querySelector('.hubbody').textContent), 'Films section lists demo films and opens files from the device');

if(errors.length){ console.log(errors.join('\n')); fails++; }
console.log(fails? `\n${fails} FAILED`:'\nVIEWER CHECKS PASS'); process.exit(fails?1:0);
