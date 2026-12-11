/* ===================================================================
   GSASG Registry prototype
   No framework and no runtime dependencies. build.mjs joins every file in
   src/js/ in name order into one script, so all files share one scope.
   Synthetic data, deterministic seed.
   =================================================================== */

/* ----------------------------- utils ----------------------------- */
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const el = (t,a={},...kids)=>{
  const n=document.createElement(t);
  for(const [k,v] of Object.entries(a)){
    if(v==null||v===false) continue;
    if(k==='class') n.className=v;
    else if(k==='html') n.innerHTML=v;
    else if(k.startsWith('on')) n.addEventListener(k.slice(2),v);
    else n.setAttribute(k,v);
  }
  for(const kid of kids.flat()){ if(kid==null||kid===false) continue;
    n.append(kid.nodeType?kid:document.createTextNode(String(kid))); }
  return n;
};
const esc = s => String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mean = a => a.length? a.reduce((x,y)=>x+y,0)/a.length : null;
const clamp = (v,lo,hi) => v<lo? lo : v>hi? hi : v;
/* MCID on the region's primary PROM. NDI and ODI are both stored 0-100 here,
   so the cervical threshold is the 15-point NDI change, not the 7.5 points
   quoted for the 0-50 raw form. */
const MCID = c => c.region==='Cervical'? 15 : 12.8;
const fmt = (v,d=1)=> v==null? '—' : Number(v).toFixed(d);
const pct = (n,d)=> d? Math.round(100*n/d) : 0;
const ICON = {
  tablet:'<svg viewBox="0 0 16 16" fill="none"><rect x="2.5" y="1.8" width="11" height="12.4" rx="1.8" stroke="currentColor" stroke-width="1.5"/><path d="M7 12h2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  check:'<svg viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3 3 7-7.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  clock:'<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.6V8l2.4 1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  alert:'<svg viewBox="0 0 16 16" fill="none"><path d="M8 2.2l6 11.4H2L8 2.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.3v3.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.5" r=".95" fill="currentColor"/></svg>',
  dash:'<svg viewBox="0 0 16 16" fill="none"><path d="M2.5 13.5h11M4.5 13.5V8m3.5 5.5V3.5m3.5 10V6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  info:'<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="6.3" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.2v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="4.9" r=".95" fill="currentColor"/></svg>',
  list:'<svg viewBox="0 0 16 16" fill="none"><path d="M5.5 4h8M5.5 8h8M5.5 12h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="2.6" cy="4" r="1.1" fill="currentColor"/><circle cx="2.6" cy="8" r="1.1" fill="currentColor"/><circle cx="2.6" cy="12" r="1.1" fill="currentColor"/></svg>',
  plus:'<svg viewBox="0 0 16 16" fill="none"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  xray:'<svg viewBox="0 0 16 16" fill="none"><rect x="2.5" y="2.2" width="11" height="11.6" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M6 2.4v11.2M10 2.4v11.2M2.6 8h10.8" stroke="currentColor" stroke-width="1.2" opacity=".75"/></svg>',
  survey:'<svg viewBox="0 0 16 16" fill="none"><rect x="3" y="2" width="10" height="12" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.6 6h4.8M5.6 9h4.8M5.6 11.6h2.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  cohort:'<svg viewBox="0 0 16 16" fill="none"><circle cx="6" cy="6" r="3.4" stroke="currentColor" stroke-width="1.5"/><circle cx="10.4" cy="10" r="3.4" stroke="currentColor" stroke-width="1.5"/></svg>',
  rotate:'<svg viewBox="0 0 16 16" fill="none"><path d="M13 8a5 5 0 1 1-1.6-3.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M11.6 1.8l-.2 2.7 2.7.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/></svg>',
  spine:'<svg viewBox="0 0 16 16" fill="none"><rect x="5.2" y="1.5" width="5" height="2.6" rx=".8" stroke="currentColor" stroke-width="1.3"/><rect x="6.2" y="5.3" width="5" height="2.6" rx=".8" stroke="currentColor" stroke-width="1.3"/><rect x="6.2" y="9.1" width="5" height="2.6" rx=".8" stroke="currentColor" stroke-width="1.3"/><rect x="4.8" y="12.6" width="5" height="2.2" rx=".8" stroke="currentColor" stroke-width="1.3"/></svg>',
  compare:'<svg viewBox="0 0 16 16" fill="none"><path d="M8 2.5v11M4 13.5h8M3 5h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3 5l-1.8 4h3.6L3 5zM13 5l-1.8 4h3.6L13 5z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  db:'<svg viewBox="0 0 16 16" fill="none"><ellipse cx="8" cy="4" rx="5.4" ry="2.1" stroke="currentColor" stroke-width="1.5"/><path d="M2.6 4v8c0 1.2 2.4 2.1 5.4 2.1s5.4-.9 5.4-2.1V4" stroke="currentColor" stroke-width="1.5"/><path d="M2.6 8c0 1.2 2.4 2.1 5.4 2.1s5.4-.9 5.4-2.1" stroke="currentColor" stroke-width="1.5"/></svg>',
};

/* seeded PRNG so every reload shows the same registry */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const rnd = mulberry32(20261113);
const rr=(a,b)=>a+rnd()*(b-a);
const ri=(a,b)=>Math.floor(rr(a,b+1));
const pick=a=>a[Math.floor(rnd()*a.length)];
const chance=p=>rnd()<p;

