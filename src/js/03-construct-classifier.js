/* ------------------- the construct classifier --------------------- */
/* This is the part no existing registry has: the construct, not the CPT code,
   is the unit of analysis. */
function classify(levels){
  const treated = Object.entries(levels).filter(([,v])=>v.tx && v.tx!=='none');
  const out = {
    type:'No index level', family:'none', signature:'—',
    mobile:0, fused:0, indexLevels:[], adjacent:[], devices:[], hybrid:false, counts:{},
  };
  if(!treated.length) return out;

  const counts = {};
  for(const [,v] of treated) counts[v.tx]=(counts[v.tx]||0)+1;
  out.counts = counts;

  const region = treated[0][0][0]==='C' ? 'Cervical'
               : treated[0][0][0]==='T' ? 'Thoracic' : 'Lumbar';
  const ordered = levelsFor(region).filter(l=>levels[l] && levels[l].tx!=='none');
  out.indexLevels = ordered;

  out.mobile = ordered.filter(l=>TX[levels[l].tx].motion===true).length;
  out.fused  = ordered.filter(l=>TX[levels[l].tx].motion===false).length;
  out.signature = ordered.map(l=>`${l} ${TX[levels[l].tx].short}`).join('  +  ');
  out.devices = ordered.filter(l=>levels[l].device).map(l=>levels[l].device);

  /* adjacent segments at risk = the mobile neighbours of the construct */
  const all = levelsFor(region);
  const idx = ordered.map(l=>all.indexOf(l));
  const lo=Math.min(...idx), hi=Math.max(...idx);
  out.adjacent = [all[lo-1], all[hi+1]].filter(Boolean);

  const nAdr=counts.adr||0, nFac=counts.facet||0, nDyn=counts.dynamic||0,
        nIsp=counts.interspinous||0, nFus=counts.fusion||0, nDec=counts.decomp||0;
  const nMotionImplant = nAdr+nFac+nDyn+nIsp;

  if(nFus && nMotionImplant){
    out.hybrid = true; out.family='hybrid';
    const parts=[];
    if(nAdr) parts.push(`${nAdr}-level ADR`);
    if(nFac) parts.push(`${nFac}-level facet arthroplasty`);
    if(nDyn) parts.push('dynamic stabilization');
    if(nIsp) parts.push('interspinous device');
    out.type = `Hybrid — ${parts.join(' + ')} + ${nFus}-level fusion`;
  } else if(nAdr && nFac){
    out.hybrid=true; out.family='multi_arthro';
    out.type = `Combined arthroplasty — ${nAdr}-level ADR + ${nFac}-level facet replacement`;
  } else if(nAdr && !nFus){
    out.family='adr';
    out.type = nAdr===1 ? '1-level total disc replacement' : `${nAdr}-level total disc replacement`;
  } else if(nFac && !nFus){
    out.family='facet';
    out.type = `${nFac}-level facet arthroplasty`;
  } else if((nDyn||nIsp) && !nFus){
    out.family='dynamic';
    out.type = nDyn? `${nDyn}-level posterior dynamic stabilization` : `${nIsp}-level interspinous device`;
  } else if(nFus){
    out.family='fusion';
    out.type = `${nFus}-level fusion${nDec?' + decompression':''} (comparator arm)`;
  } else if(nDec){
    out.family='decomp';
    out.type = `${nDec}-level decompression only (comparator arm)`;
  }
  out.region = region;
  return out;
}

