/* ==================== profile field helpers ==================== */
/* A field that has not been collected says so, rather than rendering a dash
   that could mean zero, none, or nobody asked. */
function fval(v, unit, cls){
  if(v==null || v==='' ) return el('span',{class:'unrec'},'Not yet recorded');
  return el('span',{class:cls||null}, unit? `${v} ${unit}` : String(v));
}
function frow(label, v, unit, cls){
  return [el('dt',{},label), el('dd',{class:cls==='l'?'l':null}, fval(v,unit))];
}
/* "Maya Alvarez" -> "Alvarez, Maya": the way a clinic looks a patient up */
function lastFirst(n){
  if(!n) return '—';
  const p=n.trim().split(/\s+/); if(p.length<2) return n;
  return p[p.length-1]+', '+p.slice(0,-1).join(' ');
}
function dateStr(d){ return d? d.toLocaleDateString('en-US',{year:'numeric',month:'2-digit',day:'2-digit'}) : null; }
function maskName(n){
  if(!n) return null;
  const p=n.split(' ');
  return p[0][0]+'. '+p[p.length-1];
}

