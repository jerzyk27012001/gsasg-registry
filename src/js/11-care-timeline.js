/* ======================= care timeline =======================
   The patient's whole course on one shared time axis: what was done, what
   happened, what was imaged, and the outcome curves underneath. Stacked
   panels rather than stacked y-axes — the units differ, so the scales must.
   ============================================================= */
function careTimeline(c){
  const tps = TIMEPOINTS.filter(t=>t.days<=c.daysSince);
  const t0 = c.date.getTime() - 210*864e5;
  const lastDays = Math.max(c.daysSince, 365);
  const t1 = c.date.getTime() + (lastDays+200)*864e5;
  const W=900, M={l:112,r:18};
  const LANE_H=26, LANES=4, PANEL_H=74, GAP=10;
  const laneTop=28, panelTop = laneTop + LANES*LANE_H + 16;
  const H = panelTop + 3*(PANEL_H+GAP) + 26;
  const x = ms => M.l + (ms-t0)/(t1-t0)*(W-M.l-M.r);
  const dayX = d => x(c.date.getTime()+d*864e5);

  const S=[];
  const push=(t,a)=>S.push(svgEl(t,a));
  const text=(s,a)=>{const n=svgEl('text',a); n.textContent=s; S.push(n); return n;};

  /* --- visit gridlines across the whole figure --- */
  tps.forEach(t=>{
    push('line',{x1:dayX(t.days),x2:dayX(t.days),y1:laneTop-4,y2:H-24,
      stroke:CSS('--s1'),'stroke-width':1,opacity:.17});
  });
  /* surgery line */
  push('line',{x1:dayX(0),x2:dayX(0),y1:laneTop-8,y2:H-24,stroke:CSS('--s2'),'stroke-width':1.6,opacity:.55});
  text('Surgery',{x:dayX(0)+5,y:laneTop-10,fill:CSS('--s2'),'font-size':10.5,'font-weight':650});

  /* --- lane 1: treatments --- */
  const laneY = i => laneTop + i*LANE_H + LANE_H/2;
  const laneNames=[['Treatments',CSS('--s2')],['Events',CSS('--crit')],
                   ['Imaging',CSS('--s3')],['Visits / PROM',CSS('--s1')]];
  laneNames.forEach(([n,col],i)=>{
    text(n,{x:M.l-10,y:laneY(i)+3.5,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'end',class:'lanelab'});
    push('line',{x1:M.l,x2:W-M.r,y1:laneY(i)+LANE_H/2-1,y2:laneY(i)+LANE_H/2-1,
      stroke:CSS('--grid'),'stroke-width':1});
  });
  const marker=(gx,gy,kind,col,label,title)=>{
    let n;
    if(kind==='sq') n=svgEl('rect',{x:gx-5,y:gy-5,width:10,height:10,rx:2.5,fill:col});
    else if(kind==='di') n=svgEl('path',{d:`M${gx},${gy-6} L${gx+6},${gy} L${gx},${gy+6} L${gx-6},${gy} Z`,fill:col});
    else if(kind==='tri') n=svgEl('path',{d:`M${gx},${gy-6} L${gx+5.5},${gy+5} L${gx-5.5},${gy+5} Z`,fill:col});
    else n=svgEl('circle',{cx:gx,cy:gy,r:4.5,fill:col});
    const t=svgEl('title'); t.textContent=title||label; n.append(t);
    S.push(n);
  };
  /* conservative care before surgery */
  marker(dayX(-180), laneY(0), 'ci', CSS('--muted'), 'Physical therapy', 'Physical therapy — pre-operative');
  marker(dayX(-95),  laneY(0), 'ci', CSS('--muted'), 'Injection', 'Epidural / facet injection');
  marker(dayX(0),    laneY(0), 'sq', CSS('--s2'), 'Index surgery', 'Index surgery — '+c.construct.type);
  if(c.reop) marker(dayX(TP[c.reop.tp].days), laneY(0), 'sq', CSS('--crit'), 'Reoperation', 'Secondary surgery — '+c.reop.reason);

  /* events */
  if(c.asd && c.asdTp) marker(dayX(TP[c.asdTp].days), laneY(1), 'tri', CSS('--crit'), 'ASD', 'Symptomatic adjacent segment disease recorded');
  (c.aes||[]).forEach(a=>{
    const d=(new Date(a.onset)-c.date)/864e5;
    if(!isFinite(d)) return;
    marker(dayX(d), laneY(1), 'tri', a.serious==='Yes'? CSS('--crit') : CSS('--warn'),
      a.type, a.type+(a.severity?' — '+a.severity:'')+(a.serious==='Yes'?' (SAE)':''));
  });
  (c.procedures||[]).forEach(p=>{
    const d=(new Date(p.date)-c.date)/864e5;
    if(!isFinite(d)) return;
    marker(dayX(d), laneY(0), 'sq', p.region!==c.region? CSS('--s3') : CSS('--crit'),
      p.kind, p.region+' — '+p.kind+': '+p.construct.type);
  });
  (c.tests||[]).forEach(t=>{
    const d=(new Date(t.date)-c.date)/864e5;
    if(!isFinite(d)) return;
    marker(dayX(d), laneY(2), 'di', CSS('--s3'), t.type, t.type+' — '+t.date);
  });
  if(c.hoGrade>=3){
    const k=RADIO_TPS.filter(k=>k!=='pre'&&c.radio[k]&&c.radio[k].ho>=3)[0];
    if(k) marker(dayX(TP[k].days), laneY(1), 'tri', CSS('--s2'), 'HO III–IV', 'Motion-restricting heterotopic ossification (McAfee '+c.hoGrade+')');
  }
  if(c.ankylosed){
    const k=RADIO_TPS.filter(k=>k!=='pre'&&c.radio[k]&&romAt(c,k)!=null&&romAt(c,k)<MOBILE_THRESHOLD)[0];
    if(k) marker(dayX(TP[k].days), laneY(1), 'tri', CSS('--crit'), 'Motion lost', 'Index level fell below '+MOBILE_THRESHOLD+'° — motion lost');
  }
  /* imaging */
  marker(dayX(-150), laneY(2), 'di', CSS('--s3'), 'MRI', 'MRI — diagnostic');
  RADIO_TPS.filter(k=>c.radio[k]).forEach(k=>{
    marker(dayX(k==='pre'?-14:TP[k].days), laneY(2), 'di', CSS('--s3'),
      'Flex-ex X-ray', `Flexion-extension radiographs — ${TP[k].label}`);
  });
  /* visits */
  tps.forEach(t=>{
    const s=fuStatus(c,t.k);
    const col = t.k==='pre'? CSS('--s1') : s==='captured'? CSS('--s1') : s==='due'? CSS('--warn') : CSS('--crit');
    marker(dayX(t.days), laneY(3), 'ci', col, t.label, `${t.label} — ${t.k==='pre'?'baseline':s}`);
  });

  /* --- outcome panels --- */
  const panel = (idx, label, unitMax, series, fmtV) => {
    const top = panelTop + idx*(PANEL_H+GAP);
    push('line',{x1:M.l,x2:W-M.r,y1:top+PANEL_H,y2:top+PANEL_H,stroke:CSS('--baseline'),'stroke-width':1});
    push('line',{x1:M.l,x2:W-M.r,y1:top,y2:top,stroke:CSS('--grid'),'stroke-width':1});
    text(label,{x:M.l-10,y:top+13,fill:CSS('--ink-2'),'font-size':10.5,'text-anchor':'end','font-weight':650});
    text(String(unitMax),{x:M.l-10,y:top+26,fill:CSS('--muted'),'font-size':9.5,'text-anchor':'end'});
    text('0',{x:M.l-10,y:top+PANEL_H+3,fill:CSS('--muted'),'font-size':9.5,'text-anchor':'end'});
    const py = v => top + PANEL_H*(1-v/unitMax);
    series.forEach(s=>{
      const pts=s.pts.filter(p=>p.v!=null);
      if(pts.length>1) push('path',{d:pts.map((p,i)=>`${i?'L':'M'}${dayX(p.d)},${py(p.v)}`).join(' '),
        fill:'none',stroke:s.color,'stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'});
      pts.forEach(p=>{
        const n=svgEl('circle',{cx:dayX(p.d),cy:py(p.v),r:3.6,fill:s.color,stroke:CSS('--surface'),'stroke-width':1.6});
        const t=svgEl('title'); t.textContent=`${s.name} — ${p.label}: ${fmtV?fmtV(p.v):p.v}`; n.append(t);
        S.push(n);
      });
    });
  };
  const promPts = key => tps.map(t=>({d:t.days, v:c.proms[t.k]? c.proms[t.k][key] : null, label:t.label}));
  panel(0, c.region==='Cervical'?'NDI':'ODI', 100,
    [{name:c.region==='Cervical'?'NDI':'ODI', color:CSS('--s1'), pts:promPts('primary')}]);
  panel(1, 'NRS pain', 10,
    [{name:c.region==='Cervical'?'Neck':'Back', color:CSS('--s2'), pts:promPts('axial')},
     {name:c.region==='Cervical'?'Arm':'Leg',  color:CSS('--s4'), pts:promPts('limb')}], v=>fmt(v,1));
  panel(2, 'Segmental ROM', 12,
    [{name:'Index level', color:CSS('--s3'),
      pts:RADIO_TPS.filter(k=>c.radio[k]).map(k=>({d:k==='pre'?-14:TP[k].days, v:romAt(c,k), label:TP[k].label}))}],
    v=>fmt(v,1)+'°');

  /* x axis: years from surgery */
  const years = Math.ceil(lastDays/365);
  for(let y=0;y<=years;y++){
    const gx=dayX(y*365);
    if(gx>W-M.r) break;
    text(y===0?'Surgery':y+(y===1?' yr':' yrs'),{x:gx,y:H-8,fill:CSS('--muted'),'font-size':10.5,'text-anchor':'middle'});
  }

  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Care timeline for '+c.id});
  S.forEach(n=>svg.append(n));
  return el('div',{class:'ctl'}, svg);
}

