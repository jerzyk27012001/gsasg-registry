/* =============== BENCHMARKS =============== */
const BENCH = [
  {k:'cap1',   label:'1-year follow-up captured', better:'high'},
  {k:'mcid1',  label:'Reached MCID at 1 year',    better:'high'},
  {k:'mobile2',label:'Still moving at 2 years',   better:'high'},
  {k:'reop',   label:'Secondary surgery',         better:'low'},
  {k:'sae',    label:'Serious adverse event',     better:'low'},
  {k:'complete',label:'Record completeness',      better:'high', avg:true},
];
const BENCH_MIN = 5;   /* units with fewer eligible patients are left out of the distribution */
function benchUnit(cs){
  const o=cs.map(outcomeOf), out={n:cs.length};
  BENCH.forEach(m=>{
    if(m.avg){ out[m.k]={v:o.length? mean(o.map(x=>x.complete)) : null, d:o.length}; return; }
    const s=share(o,m.k); out[m.k]={v: s.d? 100*s.n/s.d : null, d:s.d, n:s.n};
  });
  return out;
}
function benchDistribution(all){
  const by = (keyFn)=>{ const g={}; all.forEach(c=>{ const k=keyFn(c); (g[k]=g[k]||[]).push(c); }); return Object.values(g).map(benchUnit); };
  const dist = units => Object.fromEntries(BENCH.map(m=>[m.k, units.filter(u=>u[m.k].d>=BENCH_MIN && u[m.k].v!=null).map(u=>+u[m.k].v.toFixed(1))]));
  const s=by(c=>c.surgeon), t=by(c=>c.site), reg=benchUnit(all);
  return {at:new Date().toISOString(), surgeons:dist(s), sites:dist(t), registry:Object.fromEntries(BENCH.map(m=>[m.k, reg[m.k].v])),
    nSurgeons:s.length, nSites:t.length, cases:all.length};
}
function stripPlot(values, mine, better){
  const W=280, H=34, M=10, x=v=>M+(W-2*M)*v/100;
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,width:'100%',style:'max-width:300px;display:block',role:'img',
    'aria-label':'Where this value sits among all units'});
  svg.append(svgEl('line',{x1:M,x2:W-M,y1:H/2,y2:H/2,stroke:CSS('--grid'),'stroke-width':2,'stroke-linecap':'round'}));
  values.forEach(v=>svg.append(svgEl('circle',{cx:x(v),cy:H/2,r:4.5,fill:CSS('--muted')||'#8a96a3',opacity:.55})));
  if(mine!=null){
    const c=svgEl('circle',{cx:x(mine),cy:H/2,r:7,fill:CSS('--s1'),stroke:CSS('--surface'),'stroke-width':2});
    const t=svgEl('title'); t.textContent=Math.round(mine)+'%'; c.append(t); svg.append(c);
  }
  [0,50,100].forEach(v=>{ const tx=svgEl('text',{x:x(v),y:H-1,'font-size':8.5,fill:CSS('--muted'),'text-anchor':'middle'}); tx.textContent=v+'%'; svg.append(tx); });
  return svg;
}
let benchMode='surgeon', benchWho=null, benchRemote, benchLoading=false;
async function loadBench(){
  if(benchLoading) return; benchLoading=true;
  const {data,error}=await sb.from('benchmarks').select('data,published_at').eq('id',1).maybeSingle();
  benchLoading=false;
  benchRemote = error? {error:error.message} : (data? {...data.data, at:data.published_at} : null);
  if(current==='bench') go('bench');
}
async function publishBench(dist){
  const {error}=await sb.from('benchmarks').upsert({id:1, data:dist, published_at:new Date().toISOString(),
    published_by:currentUser.email||currentUser.name});
  if(error){ toast('Not published — '+error.message); return; }
  benchRemote={...dist}; toast('Benchmarks published to every site'); go('bench');
}
function renderBench(){
  const all = ALL_CASES.map(ensureExtras);
  let dist;
  if(!LIVE || isINI()) dist = benchDistribution(all);
  else {
    if(benchRemote===undefined){ loadBench(); return el('div',{class:'empty'},'Loading registry benchmarks…'); }
    dist = benchRemote && !benchRemote.error ? benchRemote : null;
  }
  const units = benchMode==='surgeon' ? scopedSurgeons().filter(s=>CASES.some(c=>c.surgeon===s))
                                      : SITES.filter(s=>CASES.some(c=>c.site===s));
  if(!units.includes(benchWho)) benchWho = units[0]||null;
  const mineCases = CASES.filter(c=> benchMode==='surgeon'? c.surgeon===benchWho : c.site===benchWho);
  const mine = benchUnit(mineCases);
  const values = dist? (benchMode==='surgeon'? dist.surgeons : dist.sites) : null;

  const rows = BENCH.map(m=>{
    const v = mine[m.k].v, vals = values? values[m.k]||[] : [];
    const med = medianOf(vals);
    let pos=null;
    if(v!=null && vals.length>1){
      const better = vals.filter(x=> m.better==='high'? x<v : x>v).length;
      pos = Math.round(100*better/vals.length);
    }
    const thin = mine[m.k].d < BENCH_MIN;
    return el('div',{class:'benchrow'},
      el('div',{}, el('strong',{},m.label),
        el('div',{class:'hint',style:'margin:2px 0 0'}, m.better==='high'?'Higher is better':'Lower is better')),
      el('div',{class:'bv'}, v==null? el('span',{class:'unrec'},'no data') : el('span',{}, el('b',{},Math.round(v)+'%'),
        m.avg? null : el('span',{class:'hint',style:'margin:0 0 0 6px;display:inline'}, `${mine[m.k].n}/${mine[m.k].d}`))),
      el('div',{class:'bv'}, med==null? '—' : el('span',{}, Math.round(med)+'%', el('div',{class:'hint',style:'margin:0'},'registry median'))),
      el('div',{}, values? stripPlot(vals, thin? null : v, m.better) : null,
        el('div',{class:'hint',style:'margin:2px 0 0'},
          thin? `Fewer than ${BENCH_MIN} eligible patients, so not placed on the scale yet`
              : pos==null? '' : `Better than ${pos}% of ${benchMode==='surgeon'?'surgeons':'sites'}`)));
  });

  const head = el('div',{class:'row',style:'gap:12px;flex-wrap:wrap;margin-bottom:14px'},
    el('div',{class:'chips'}, [['surgeon','Surgeons'],['site','Sites']].map(([k,lab])=>
      el('button',{class:'chip',type:'button','aria-pressed':String(benchMode===k),onclick:()=>{benchMode=k; benchWho=null; go('bench');}},lab))),
    el('label',{class:'f',style:'margin:0;min-width:240px'},
      el('select',{class:'inp',onchange:e=>{benchWho=e.target.value; go('bench');}},
        units.map(u=>el('option',{value:u,selected:u===benchWho?'selected':null}, benchMode==='site'? siteShort(u) : u)))),
    el('div',{class:'spacer'}),
    LIVE && isINI()? el('button',{class:'btn sm',type:'button',onclick:()=>publishBench(dist)},'Publish benchmarks to sites') : null);

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{}, 'Each surgeon and site sees their own results against the registry distribution. Every other surgeon and site appears only as an unlabeled dot.')),
    head,
    !dist? el('div',{class:'banner',style:'margin-bottom:14px'}, el('span',{html:ICON.info}),
      el('div',{}, benchRemote && benchRemote.error? 'Registry benchmarks could not be loaded: '+benchRemote.error
        : 'Registry benchmarks appear here once INI publishes them. Your own results are shown below.')) : null,
    card((benchMode==='surgeon'? benchWho : siteShort(benchWho)) || 'No cases yet',
      `${mineCases.length} patients`+(dist? ` · compared with ${benchMode==='surgeon'? dist.surgeons.cap1.length+' surgeons' : dist.sites.cap1.length+' sites'} across ${dist.cases} registry patients`:'')
        + (dist && dist.at? ` · benchmarks as of ${new Date(dist.at).toLocaleDateString('en-US')}`:''),
      el('div',{class:'benchhead'}, el('div',{},'Measure'), el('div',{},'Yours'), el('div',{},'Registry'), el('div',{},'Where you sit')),
      ...rows),
    el('div',{class:'hint',style:'margin-top:12px'},`Unadjusted rates. Units with fewer than ${BENCH_MIN} eligible patients are left out of the registry distribution. Risk adjustment for age, region and construct comes with the first annual report.`));
}

