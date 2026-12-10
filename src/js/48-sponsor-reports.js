/* ============================ SPONSOR REPORTS ============================
   Each sponsoring company sees its own devices at device level, and the
   registry as a whole only as anonymized averages. Another company's
   device-level data never appears; cells under 5 patients are suppressed. */
const SMALL_CELL = 5;
function deviceMaker(name){
  for(const list of Object.values(DEVICES)){ const hit=list.find(([n])=>n===name); if(hit) return hit[1]; }
  return '';
}
function sponsorList(){
  const m=new Set(); Object.values(DEVICES).flat().forEach(([,mf])=>{ if(mf && mf!=='—' && !/OUS/.test(mf)) m.add(mf); }); return [...m].sort();
}
function caseMetrics(cs){
  const mcid = c => c.region==='Lumbar'? 12.8 : 15;
  const at = (c,k) => c.proms.pre && c.proms[k] ? c.proms.pre.primary - c.proms[k].primary : null;
  const y1 = cs.map(c=>({c, d:at(c,'1y')})).filter(x=>x.d!=null);
  const y2 = cs.map(c=>({c, d:at(c,'2y')})).filter(x=>x.d!=null);
  const fuElig = cs.filter(c=>c.daysSince>=TP['1y'].days);
  const lr = cs.map(c=>{ const l=latestRadio(c); const now=l? romAt(c,l.k) : null, pre=romAt(c,'pre'); return now!=null && pre? 100*now/pre : null; }).filter(x=>x!=null);
  return {
    n: cs.length,
    fu1y: fuElig.length? 100*fuElig.filter(c=>c.proms['1y']).length/fuElig.length : null, fu1yN: fuElig.length,
    imp1y: y1.length? mean(y1.map(x=>x.d)) : null, mcid1y: y1.length? 100*y1.filter(x=>x.d>=mcid(x.c)).length/y1.length : null, n1y: y1.length,
    imp2y: y2.length? mean(y2.map(x=>x.d)) : null, n2y: y2.length,
    reop: cs.length? 100*cs.filter(c=>c.reop).length/cs.length : null,
    aeDev: cs.length? 100*cs.filter(c=>(c.aes||[]).some(a=>/Definitely|Probably|Possibly/.test(a.related||''))).length/cs.length : null,
    motion: lr.length? mean(lr) : null, motionN: lr.length,
    ho3: cs.filter(c=>c.region==='Cervical').length? 100*cs.filter(c=>c.region==='Cervical' && c.hoGrade>=3).length/cs.filter(c=>c.region==='Cervical').length : null,
  };
}
/* the report itself: only this maker's devices at device level */
function sponsorReport(mfr){
  const devs = Object.values(DEVICES).flat().filter(([,m])=>m===mfr).map(([n])=>n);
  const mine = ALL_CASES.filter(c=>Object.values(c.levels).some(L=>devs.includes(L.device)));
  const byDevice = devs.map(dn=>{ const cs=mine.filter(c=>Object.values(c.levels).some(L=>L.device===dn)); return {device:dn, levels:cs.reduce((a,c)=>a+Object.values(c.levels).filter(L=>L.device===dn).length,0), ...caseMetrics(cs)}; })
    .filter(x=>x.n>0);
  const motionCases = ALL_CASES.filter(isMotionCase);
  const rows = [];
  mine.forEach((c,i)=>Object.entries(c.levels).forEach(([l,L])=>{
    if(!devs.includes(L.device)) return;
    const others = Object.entries(c.levels).filter(([l2,L2])=>l2!==l && L2.tx!=='none').map(([l2,L2])=>`${l2} ${TX[L2.tx].short}`);
    rows.push({patient:'P'+String(i+1).padStart(4,'0'), age_band: c.age<40?'<40':c.age<50?'40-49':c.age<60?'50-59':c.age<70?'60-69':'70+', sex:c.sex,
      region:c.region, level:l, device:L.device, udi_di: (udiParse(L.udi)||{}).di || '', surgery_year:c.date.getFullYear(),
      other_levels: others.join('; '), followup_years:+(c.daysSince/365.25).toFixed(1),
      pre_score: c.proms.pre? c.proms.pre.primary : '', y1_score: c.proms['1y']? c.proms['1y'].primary : '', y2_score: c.proms['2y']? c.proms['2y'].primary : '',
      reoperation: c.reop? 'yes' : 'no', device_related_ae: (c.aes||[]).some(a=>/Definitely|Probably|Possibly/.test(a.related||''))? 'yes':'no',
      ho_grade: c.region==='Cervical'? c.hoGrade : ''});
  }));
  return {mfr, devices:byDevice, total:caseMetrics(mine), registry:caseMetrics(motionCases), registryN:motionCases.length, rows};
}
function sponsorCsv(rep){
  const cols = Object.keys(rep.rows[0]||{patient:''});
  const q = v => /[",\n]/.test(String(v))? '"'+String(v).replace(/"/g,'""')+'"' : String(v);
  return [cols.join(','), ...rep.rows.map(r=>cols.map(k=>q(r[k]??'')).join(','))].join('\n');
}
let sponsorSel = null;
function renderSponsor(){
  const list = sponsorList();
  sponsorSel = sponsorSel && list.includes(sponsorSel)? sponsorSel : (list.includes('Demo Company C')? 'Demo Company C' : list[0]);
  const rep = sponsorReport(sponsorSel);
  const sup = (n, v, f) => n<SMALL_CELL? el('span',{class:'hint',style:'margin:0'},'fewer than 5') : v==null? '—' : f(v);
  const pct = v => fmt(v,0)+'%', pts = v => (v>=0?'−':'+')+fmt(Math.abs(v),1)+' points', deg = v => fmt(v,0)+'% of baseline';
  const metricRows = (label, m) => ({who:label, n:String(m.n),
    fu: sup(m.fu1yN, m.fu1y, pct), imp: sup(m.n1y, m.imp1y, pts), mcid: sup(m.n1y, m.mcid1y, pct),
    reop: sup(m.n, m.reop, pct), ae: sup(m.n, m.aeDev, pct), mo: sup(m.motionN, m.motion, deg)});
  const cols = [{label:'',key:'who'},{label:'Patients',key:'n',num:true},{label:'1-yr follow-up',key:'fu',num:true},{label:'Disability change at 1 yr',key:'imp',num:true},
    {label:'Reached MCID',key:'mcid',num:true},{label:'Reoperation',key:'reop',num:true},{label:'Device-related AE',key:'ae',num:true},{label:'Motion kept',key:'mo',num:true}];
  const csv = sponsorCsv(rep);
  return el('div',{},
    el('div',{class:'row',style:'margin-bottom:14px;align-items:center'},
      el('span',{style:'font-weight:600'},'Sponsor'),
      el('select',{class:'inp',style:'max-width:280px',onchange:e=>{ sponsorSel=e.target.value; go('sponsor'); }}, list.map(m=>el('option',{value:m,selected:m===sponsorSel?'selected':null},m))),
      el('span',{class:'hint',style:'margin:0'},'What this company receives each quarter. Generated by INI; never visible to other sponsors.')),
    card(`${rep.mfr}: your devices`,`De-identified. Registry averages are for all motion-preserving cases (${rep.registryN} patients), not broken down by any other company.`,
      tableEl(cols, [...rep.devices.map(dv=>metricRows(dv.device, dv)), metricRows('All '+rep.mfr+' devices', rep.total), metricRows('Registry average (anonymized)', rep.registry)]),
      el('div',{class:'hint',style:'margin:8px 0 0'},'Cells with fewer than 5 patients are suppressed. Disability is ODI (lumbar) or NDI (cervical), 0–100; MCID 12.8 (ODI) or 15 (NDI). Device-related AE counts events judged possibly, probably or definitely related, such as transient dysphagia.')),
    el('div',{class:'grid g2 mt'},
      card('Patient-level data for this sponsor', `${rep.rows.length} implanted levels. Age in bands, surgery year only, no names, dates of birth or record numbers. Other levels in the same patient show the procedure type only, never another company's device.`,
        el('pre',{class:'csvpre'}, csv.split('\n').slice(0,6).join('\n')+(rep.rows.length>5? '\n…' : '')),
        el('div',{class:'row',style:'margin-top:10px'},
          el('button',{class:'btn sm',type:'button',onclick:()=>{ try{ navigator.clipboard.writeText(csv); toast('Copied '+rep.rows.length+' rows'); }catch(e){ toast('Copy is blocked here'); } }},'Copy CSV'),
          el('a',{class:'btn sec sm',href:'data:text/csv;charset=utf-8,'+encodeURIComponent(csv),download:`GSASG_${rep.mfr.replace(/\W+/g,'_')}_report.csv`},'Download CSV'))),
      card('The rules sponsors agree to','Draft for the steering committee and counsel.',
        el('ul',{class:'rules'},
          el('li',{}, el('b',{},'Gets: '),'its own devices at device level, de-identified; registry averages for context; a quarterly report like this one.'),
          el('li',{}, el('b',{},'Never gets: '),'another company’s device-level data, identifiable patient data, or control over what is published.'),
          el('li',{}, el('b',{},'Publications: '),'the GSASG steering committee decides. Sponsors may review a manuscript for confidential information and factual accuracy within 30 days, without a veto.'),
          el('li',{}, el('b',{},'Funding: '),'several companies at about $50,000–100,000 a year each keeps participation free for scientists and nonprofit sites.'),
          el('li',{}, el('b',{},'Safety: '),'device-related serious adverse events are reported to the manufacturer and FDA as required, whether or not the maker sponsors.')))));
}

