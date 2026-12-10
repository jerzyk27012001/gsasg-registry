import {JSDOM} from 'jsdom'; import {readFileSync} from 'node:fs';
const dom=new JSDOM(readFileSync('dist/app.html','utf8'),{runScripts:'dangerously',pretendToBeVisual:true,url:'https://e.test/'});
const w=dom.window; await new Promise(r=>setTimeout(r,500));
w.__t=readFileSync(process.argv[2],'utf8');
const r=w.eval('ikParse(__t)'); for(const [k,v] of Object.entries(r)) console.log(k.padEnd(16), JSON.stringify(v.v).slice(0,110), ' <- ', String(v.src).slice(0,60).replace(/\n/g,'⏎'));
