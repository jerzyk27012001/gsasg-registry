/* ------------------------- derived metrics ------------------------ */
const DUE_WINDOW = {'6w':21,'3m':30,'6m':45,'1y':60,'2y':90,'3y':90,'5y':120,'7y':120,'10y':150};
function fuStatus(c, tpk){
  const tp=TP[tpk]; if(tp.days>c.daysSince) return 'future';
  if(c.proms[tpk]) return 'captured';
  const overdueBy = c.daysSince - tp.days;
  return overdueBy > (DUE_WINDOW[tpk]||60) ? 'missed' : 'due';
}
function dueNow(){
  const rows=[];
  for(const c of CASES) for(const tp of TIMEPOINTS){
    if(tp.k==='pre') continue;
    const s=fuStatus(c,tp.k);
    if(s==='due') rows.push({c,tp,status:s,overdue:c.daysSince-tp.days});
  }
  return rows.sort((a,b)=>b.overdue-a.overdue);
}
function fuRate(tpk){
  const eligible = CASES.filter(c=>TP[tpk].days<=c.daysSince);
  const got = eligible.filter(c=>c.proms[tpk]);
  return {n:got.length, d:eligible.length, rate: eligible.length? 100*got.length/eligible.length : null};
}
function latestRadio(c){
  const keys = TIMEPOINTS.filter(t=>t.k!=='pre'&&c.radio[t.k]).map(t=>t.k);
  return keys.length? {k:keys[keys.length-1], v:c.radio[keys[keys.length-1]]} : null;
}
function latestProm(c){
  const keys = TIMEPOINTS.filter(t=>t.k!=='pre'&&c.proms[t.k]).map(t=>t.k);
  return keys.length? {k:keys[keys.length-1], v:c.proms[keys[keys.length-1]]} : null;
}
/* index-level ROM at a timepoint, averaged across mobile index levels */
function romAt(c, tpk){
  const r=c.radio[tpk]; if(!r) return null;
  const vals=Object.entries(r.rom).filter(([l])=>TX[c.levels[l].tx].motion!==false).map(([,v])=>v);
  return vals.length? mean(vals) : null;
}
const MOBILE_THRESHOLD = 3.0;   // degrees; the field's usual "still mobile" cutoff

