/* ===================== cohort grouping ===================== */
const RADIO_TPS = ['pre','3m','1y','2y','3y','5y','7y','10y'];
const GROUPS = [
  {key:'adr1',  name:'1-level ADR',        test:c=>c.construct.family==='adr'&&c.construct.indexLevels.length===1},
  {key:'adrN',  name:'Multilevel ADR',     test:c=>c.construct.family==='adr'&&c.construct.indexLevels.length>1},
  {key:'hyb',   name:'Hybrid ADR + fusion',test:c=>c.construct.family==='hybrid'},
  {key:'facet', name:'Facet arthroplasty', test:c=>c.construct.family==='facet'||c.construct.family==='multi_arthro'},
];
function groupRomSeries(){
  return GROUPS.map((g,i)=>({
    name:g.name, color:CSS(SERIES[i]),
    points: RADIO_TPS.map(tpk=>{
      const vals = CASES.filter(g.test).map(c=>romAt(c,tpk)).filter(v=>v!=null);
      return {y: vals.length>=3? mean(vals) : null, n: vals.length};
    })
  }));
}
function constructMix(){
  const m=new Map();
  for(const c of CASES){
    const k=c.construct.type.replace(/ \(comparator arm\)/,'');
    m.set(k,(m.get(k)||0)+1);
  }
  return [...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10)
    .map(([label,value])=>({label,value,unit:'Cases'}));
}

