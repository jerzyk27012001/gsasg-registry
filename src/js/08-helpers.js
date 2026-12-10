/* ============================ helpers ============================ */
function tile(lab,val,note,cls){
  return el('div',{class:'tile'},
    el('div',{class:'lab'},lab),
    el('div',{class:'val',html:val}),
    note? el('div',{class:'note '+(cls||'')},note):null);
}
function card(title, sub, ...body){
  return el('div',{class:'card'},
    title? el('header',{}, el('h3',{},title), sub? el('p',{},sub):null):null,
    el('div',{class:'body'}, body));
}
function tableEl(cols, rows, opts={}){
  const t=el('table',{class:'tbl'});
  t.append(el('thead',{}, el('tr',{}, cols.map(c=>
    el('th',{class:c.num?'num':null,style:c.w?`width:${c.w}`:null}, c.label)))));
  const tb=el('tbody',{});
  if(!rows.length) tb.append(el('tr',{}, el('td',{colspan:cols.length}, el('div',{class:'empty'},opts.empty||'No records'))));
  rows.forEach(r=>{
    const tr=el('tr',{class:r.__click?'clickable':null, onclick:r.__click||null});
    cols.forEach(c=>{
      const v=r[c.key];
      tr.append(el('td',{class:[c.num?'num':'',c.mono?'mono':''].filter(Boolean).join(' ')||null},
        v==null?'—':(v.nodeType?v:String(v))));
    });
    tb.append(tr);
  });
  t.append(tb);
  return el('div',{class:'tscroll'}, t);
}
function railFor(cs){
  const all = cs.region==='Cervical'?CERV:LUMB;
  return el('span',{class:'rail',title:cs.construct.signature},
    all.map(l=>{
      const tx = cs.levels[l]? cs.levels[l].tx : 'none';
      return el('i',{class: tx && tx!=='none'? tx : null});
    }));
}
function constructTag(cs){
  const f=cs.construct.family;
  const cls = f==='hybrid'||f==='multi_arthro'?'o' : (f==='fusion'||f==='decomp'?'':'b');
  return el('span',{class:'tag '+cls}, cs.construct.type);
}
function statusChip(s){
  if(s==='captured') return el('span',{class:'st good',html:ICON.check+'<span>Captured</span>'});
  if(s==='due')      return el('span',{class:'st warn',html:ICON.clock+'<span>Due</span>'});
  if(s==='missed')   return el('span',{class:'st crit',html:ICON.alert+'<span>Missed</span>'});
  return el('span',{class:'st mute'},'Not yet due');
}

