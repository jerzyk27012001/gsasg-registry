/* ===================== operations helpers ===================== */
function allQueries(){
  const out=[];
  CASES.forEach(c=>(c.queries||[]).forEach(q=>out.push({...q, case:c})));
  return out.sort((a,b)=> (a.status===b.status? (a.raised<b.raised?1:-1) : a.status==='Open'?-1:1));
}
function logAudit(c, action, field, from, to){
  c.audit = c.audit||[];
  c.audit.push({ts:new Date().toISOString().slice(0,16).replace('T',' '),
    user: currentUser.email || currentUser.name, action, field:field||'—', from:from||'—', to:to||'—'});
  liveQueue(c);
}
function linkageStats(){
  const linked=CASES.filter(c=>c.external && c.external.linked);
  const outside=CASES.filter(c=>c.external && c.external.outsideEvents.length);
  const inHouseReops=CASES.filter(c=>c.reop).length;
  const outsideReops=outside.filter(c=>/revision|fusion|decompression|removal/i.test(c.external.outsideEvents[0].type)).length;
  return {linked:linked.length, total:CASES.length, outside:outside.length,
    inHouseReops, outsideReops,
    sharePct: (inHouseReops+outsideReops)? Math.round(100*outsideReops/(inHouseReops+outsideReops)) : 0};
}
function siteStats(){
  return SITES.map(site=>{
    const cs=CASES.filter(c=>c.site===site);
    const cap=k=>{const e=cs.filter(c=>TP[k].days<=c.daysSince); const g=e.filter(c=>c.proms[k]);
      return e.length? Math.round(100*g.length/e.length) : null;};
    const wp=cs.filter(c=>c.proms.pre && latestProm(c));
    const d=mean(wp.map(c=>c.proms.pre.primary - latestProm(c).v.primary));
    const q=cs.reduce((n,c)=>n+(c.queries||[]).filter(x=>x.status==='Open').length,0);
    const linked=cs.filter(c=>c.external&&c.external.linked).length;
    return {site, n:cs.length, cap2:cap('2y'), cap5:cap('5y'), dPrim:d,
      openQ:q, qPer:cs.length? +(q/cs.length).toFixed(2):0,
      linkPct: cs.length? Math.round(100*linked/cs.length):0,
      aeRate: cs.length? Math.round(100*cs.filter(c=>c.reop||c.asd).length/cs.length):0};
  }).sort((a,b)=>b.n-a.n);
}

