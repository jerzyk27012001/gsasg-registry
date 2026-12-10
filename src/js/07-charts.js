/* ============================ charts ============================
   Hand-built SVG. One axis per chart, thin marks, hover by default,
   legend + direct labels for identity, table view available.
   ================================================================ */
const CSS = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const SERIES = ['--s1','--s2','--s3','--s4'];

function tipFor(wrap){
  const t = el('div',{class:'tip'});
  wrap.append(t);
  return {
    show(html,x,y){ t.innerHTML=html; t.style.opacity='1';
      const w=wrap.clientWidth, tw=t.offsetWidth||140;
      t.style.left = Math.max(2,Math.min(w-tw-2, x-tw/2))+'px';
      t.style.top  = Math.max(2, y-t.offsetHeight-12)+'px'; },
    hide(){ t.style.opacity='0'; }
  };
}
function svgEl(t,a={}){ const n=document.createElementNS('http://www.w3.org/2000/svg',t);
  for(const [k,v] of Object.entries(a)) if(v!=null) n.setAttribute(k,String(v)); return n; }
function barPath(x,y,w,h,r=4){
  if(h<=0.5) return `M${x},${y} h${w}`;
  const rr=Math.min(r,w/2,h);
  return `M${x},${y+h} L${x},${y+rr} Q${x},${y} ${x+rr},${y} L${x+w-rr},${y} Q${x+w},${y} ${x+w},${y+rr} L${x+w},${y+h} Z`;
}
function barPathH(x,y,w,h,r=4){
  if(w<=0.5) return `M${x},${y} v${h}`;
  const rr=Math.min(r,h/2,w);
  return `M${x},${y} L${x+w-rr},${y} Q${x+w},${y} ${x+w},${y+rr} L${x+w},${y+h-rr} Q${x+w},${y+h} ${x+w-rr},${y+h} L${x},${y+h} Z`;
}
function legendNode(series){
  return el('div',{class:'legend'}, series.map(s=>
    el('span',{}, el('b',{style:`background:${s.color}`}), s.name)));
}
function tableToggle(chartNode, buildTable){
  const box = el('div',{});
  let shown=false, tbl=null;
  const btn = el('button',{class:'btn sec sm',type:'button',style:'margin-top:10px',onclick:()=>{
    shown=!shown;
    btn.textContent = shown? 'Hide data table' : 'Show data table';
    if(shown){ tbl = tbl||buildTable(); box.append(tbl); } else if(tbl) tbl.remove();
  }},'Show data table');
  return el('div',{}, chartNode, btn, box);
}

/* ---- line chart with crosshair ---- */
function lineChart({series, xLabels, yLabel, yMin=0, yMax=null, height=250, valFmt=(v)=>fmt(v,1)}){
  const W=760, H=height, M={t:14,r:66,b:30,l:44};
  const all = series.flatMap(s=>s.points.map(p=>p.y)).filter(v=>v!=null);
  const hi = yMax ?? (Math.ceil(Math.max(...all,1)*1.18));
  const lo = yMin;
  const px = i => M.l + (xLabels.length>1 ? i*(W-M.l-M.r)/(xLabels.length-1) : 0);
  const py = v => M.t + (H-M.t-M.b) * (1-(v-lo)/(hi-lo));

  const wrap = el('div',{class:'chartwrap'});
  const svg = svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':yLabel||'chart'});
  const ticks = 5;
  for(let i=0;i<=ticks;i++){
    const v = lo+(hi-lo)*i/ticks, y=py(v);
    svg.append(svgEl('line',{x1:M.l,x2:W-M.r,y1:y,y2:y,stroke:CSS(i===0?'--baseline':'--grid'),'stroke-width':1}));
    const tx=svgEl('text',{x:M.l-9,y:y+4,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'end'});
    tx.textContent = valFmt(v); svg.append(tx);
  }
  xLabels.forEach((l,i)=>{
    const t=svgEl('text',{x:px(i),y:H-M.b+17,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'middle'});
    t.textContent=l; svg.append(t);
  });
  /* series */
  series.forEach(s=>{
    const pts = s.points.map((p,i)=>({...p,i})).filter(p=>p.y!=null);
    if(!pts.length) return;
    const d = pts.map((p,k)=>`${k?'L':'M'}${px(p.i)},${py(p.y)}`).join(' ');
    svg.append(svgEl('path',{d,fill:'none',stroke:s.color,'stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'}));
    pts.forEach(p=>{
      svg.append(svgEl('circle',{cx:px(p.i),cy:py(p.y),r:4,fill:s.color,stroke:CSS('--surface'),'stroke-width':2}));
    });
  });
  /* direct labels (<=4 series), de-collided. Only label series that run to the
     right-hand edge — a label dropped mid-plot lands on top of other lines. */
  if(series.length<=4){
    const lab = series.map(s=>{
      const pts=s.points.map((p,i)=>({...p,i})).filter(p=>p.y!=null);
      if(!pts.length) return null;
      const last=pts[pts.length-1];
      if(last.i < xLabels.length-3) return null;
      return {name:s.name,color:s.color,x:px(last.i),y:py(last.y)};
    }).filter(Boolean).sort((a,b)=>a.y-b.y);
    for(let i=1;i<lab.length;i++) if(lab[i].y-lab[i-1].y<12) lab[i].y=lab[i-1].y+12;
    lab.forEach(L=>{
      const t=svgEl('text',{x:Math.min(L.x+9,W-M.r+6),y:L.y+3.5,fill:L.color,'font-size':10.5,'font-weight':600});
      t.textContent=L.name; svg.append(t);
    });
  }
  /* hover */
  const cross = svgEl('line',{y1:M.t,y2:H-M.b,stroke:CSS('--baseline'),'stroke-width':1,opacity:0});
  svg.append(cross);
  const hit = svgEl('rect',{x:M.l,y:M.t,width:W-M.l-M.r,height:H-M.t-M.b,fill:'transparent'});
  svg.append(hit);
  wrap.append(svg);
  const tip = tipFor(wrap);
  hit.addEventListener('mousemove',ev=>{
    const r=svg.getBoundingClientRect();
    const rel=(ev.clientX-r.left)/r.width*W;
    let i=0,best=1e9;
    xLabels.forEach((_,k)=>{const d=Math.abs(px(k)-rel); if(d<best){best=d;i=k;}});
    cross.setAttribute('x1',px(i)); cross.setAttribute('x2',px(i)); cross.setAttribute('opacity','1');
    const rows = series.map(s=>{
      const p=s.points[i];
      return p&&p.y!=null? `<div class="tr"><span class="swatch" style="background:${s.color}"></span>
        <span class="nm">${esc(s.name)}</span><span class="vv">${valFmt(p.y)}${p.n!=null?` <span style="color:var(--muted);font-weight:400">n=${p.n}</span>`:''}</span></div>`:'';
    }).join('');
    tip.show(`<div class="th">${esc(xLabels[i])}</div>${rows||'<div class="tr"><span class="nm">no data</span></div>'}`,
      px(i)/W*r.width, py(hi)/H*r.height+34);
  });
  hit.addEventListener('mouseleave',()=>{tip.hide();cross.setAttribute('opacity','0');});
  return wrap;
}

/* ---- vertical bars, optionally grouped ---- */
function barsV({groups, series, yLabel, yMax=100, height=230, width=760, valFmt=v=>Math.round(v)+'%'}){
  const W=width,H=height,M={t:14,r:12,b:34,l:42};
  const bw=(W-M.l-M.r)/groups.length;
  const py=v=>M.t+(H-M.t-M.b)*(1-v/yMax);
  const wrap=el('div',{class:'chartwrap',style:width<760?`max-width:${width}px`:null});
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':yLabel||'chart'});
  for(let i=0;i<=4;i++){
    const v=yMax*i/4,y=py(v);
    svg.append(svgEl('line',{x1:M.l,x2:W-M.r,y1:y,y2:y,stroke:CSS(i===0?'--baseline':'--grid'),'stroke-width':1}));
    const t=svgEl('text',{x:M.l-9,y:y+4,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'end'});
    t.textContent=valFmt(v); svg.append(t);
  }
  const tip=tipFor(wrap);
  groups.forEach((g,gi)=>{
    const cx=M.l+bw*gi+bw/2;
    const t=svgEl('text',{x:cx,y:H-M.b+17,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'middle'});
    t.textContent=g.label; svg.append(t);
    /* lay out only the series that have a value here, centered in the slot, so a
       missing comparator leaves no orphan gap */
    const present = series.filter(s=>s.values[gi]!=null);
    const n = present.length || 1;
    const inner = Math.min(bw-14, n*34), each=(inner-2*(n-1))/n;
    present.forEach((s,si)=>{
      const v=s.values[gi];
      const x=cx-inner/2+si*(each+2), y=py(v), h=py(0)-y;
      const p=svgEl('path',{d:barPath(x,y,each,h,4),fill:s.color,style:'cursor:pointer'});
      p.addEventListener('mousemove',ev=>{
        const r=svg.getBoundingClientRect();
        tip.show(`<div class="th">${esc(g.label)}</div>`+series.map(ss=>ss.values[gi]==null?'':
          `<div class="tr"><span class="swatch" style="background:${ss.color}"></span><span class="nm">${esc(ss.name)}</span><span class="vv">${valFmt(ss.values[gi])}${ss.notes&&ss.notes[gi]?` <span style="color:var(--muted);font-weight:400">${esc(ss.notes[gi])}</span>`:''}</span></div>`).join(''),
          (x+each/2)/W*r.width, y/H*r.height);
      });
      p.addEventListener('mouseleave',()=>tip.hide());
      svg.append(p);
    });
  });
  wrap.append(svg);
  return wrap;
}

/* ---- horizontal bars, single hue (axis already names the categories) ---- */
function barsH({bars, height=null, valFmt=v=>String(v), color=null, labelW=210, width=520, maxLabel=40, scaleMax=null}){
  const W=width, rowH=26, H=height ?? bars.length*rowH+14, M={t:6,r:44,b:6,l:labelW};
  const max=scaleMax ?? Math.max(...bars.map(b=>b.value),1);
  const wrap=el('div',{class:'chartwrap'});
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'distribution'});
  const tip=tipFor(wrap);
  const col = color || CSS('--s1');
  bars.forEach((b,i)=>{
    const y=M.t+i*rowH, bh=15;
    const t=svgEl('text',{x:M.l-10,y:y+bh/2+4,fill:CSS('--ink-2'),'font-size':11,'text-anchor':'end'});
    t.textContent = b.label.length>maxLabel ? b.label.slice(0,maxLabel-1).trimEnd()+'…' : b.label;
    if(b.label.length>maxLabel){ const ttl=svgEl('title'); ttl.textContent=b.label; t.append(ttl); }
    svg.append(t);
    const w=(W-M.l-M.r)*b.value/max;
    const p=svgEl('path',{d:barPathH(M.l,y,Math.max(w,1.5),bh,4),fill:b.color||col,style:'cursor:pointer'});
    p.addEventListener('mousemove',ev=>{
      const r=svg.getBoundingClientRect();
      tip.show(`<div class="th">${esc(b.label)}</div><div class="tr"><span class="nm">${esc(b.unit||'Cases')}</span><span class="vv">${valFmt(b.value)}</span></div>${b.sub?`<div class="tr"><span class="nm">${esc(b.sub)}</span></div>`:''}`,
        (M.l+w/2)/W*r.width, y/H*r.height);
    });
    p.addEventListener('mouseleave',()=>tip.hide());
    svg.append(p);
    const vt=svgEl('text',{x:M.l+w+7,y:y+bh/2+4,fill:CSS('--ink-2'),'font-size':11,'font-weight':600});
    vt.textContent=valFmt(b.value); svg.append(vt);
  });
  wrap.append(svg);
  return wrap;
}

