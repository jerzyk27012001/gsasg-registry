/* ---------- hand-off to Enroll case ---------- */
function intakeStartEnroll(id){
  const it = intakeQueue().find(x=>x.id===id); if(!it){ toast('That patient is no longer in the queue'); return; }
  draft = intakeToDraft(it); go('new');
  toast('Filled from Add patient — '+(it.name||'patient'));
}
function intakeToDraft(it){
  const d = newDraft(it.region||'Cervical', false);
  ['name','dob','sexAtBirth','phone','email','address','heightCm','weightKg','ethnicity','race','payer','referrer','dx','symptomMonths']
    .forEach(k=>{ if(it[k]) d[k]=String(it[k]); });
  if(it.doctorInCharge) d.doctorInCharge = it.doctorInCharge;
  ['tobaccoStatus','tobaccoPackYears','alcoholStatus','cannabisStatus','priorAuth','setting','ioComp','losNights','priorSpine','wcLit'].forEach(k=>{ if(it[k]) d[k]=String(it[k]); });
  if(d.priorSpine) d.priorSurgeryYN = d.priorSpine==='None'? 'No' : 'Yes';
  const has = n => (it.comorbidities||[]).includes(n), no = n => (it.comorbiditiesNo||[]).includes(n);
  d.diabetes = has('Diabetes mellitus')? (it.diabetesInsulin==='Yes'? 'Yes, insulin' : 'Yes, no insulin') : no('Diabetes mellitus')? 'No' : '';
  d.osteoporosis = has('Osteoporosis / osteopenia')? 'Yes' : no('Osteoporosis / osteopenia')? 'No' : '';
  d.dxCat = dxCategory(it.dx);
  if((it.comorbidities||[]).length) d.comorbidities = [...it.comorbidities];
  if((it.meds||[]).length) d.meds = it.meds.map(a=>{ const r=DRUGS.find(x=>x[0]===a); return {agent:a, cls:r?r[1]:'', dose:'', unit:'', route:'', freq:'', start:''}; });
  if(it.surgery){ Object.entries(it.surgery.levels||{}).forEach(([l,L])=>{ if(d.levels[l]) d.levels[l]={tx:L.tx, device:L.device||'', udi:L.udi||'', size:L.size||'', lot:L.lot||'', expiry:L.expiry||''}; }); if(it.surgery.date) d.surgeryDate=it.surgery.date; }
  d.consentSigned = it.consentSigned||'';
  d.ebl = it.ebl||'';
  d.mrn = it.mrn||''; d.intakeId = it.id; d.intakeImages = it.images||[];
  d.intakeMeta = {textOk:it.textOk, language:it.language, by:it.by, sent:it.sent||it.created, site:it.site, autoFields:it.autoFields||[],
    surgeonConfirmed:it.surgeonConfirmed||null};
  return d;
}
function intakeEnrollBanner(){
  const q = intakeVisibleQueue().filter(x=>!(draft && draft.intakeId===x.id));
  const cur = draft && draft.intakeId ? draft : null;
  if(!q.length && !cur) return null;
  return el('div',{},
    cur ? el('div',{class:'banner',style:'margin-bottom:10px'}, el('span',{html:ICON.check}),
      el('div',{}, el('b',{},'Filled from Add patient. '),
        `${(cur.intakeImages||[]).length? cur.intakeImages.length+' image'+(cur.intakeImages.length===1?' is':'s are')+' attached. ' : ''}Check the summary and fill anything still needed.`)) : null,
    q.length ? el('div',{class:'banner',style:'margin-bottom:12px;flex-wrap:wrap'}, el('span',{html:ICON.list}),
      el('div',{style:'flex:1;min-width:220px'}, el('b',{}, `${q.length} patient${q.length===1?'':'s'} from intake waiting for an operative record. `),
        el('div',{style:'margin-top:6px'}, q.slice(0,5).map(it=>el('button',{class:'btn sec sm',type:'button',style:'margin:4px 6px 0 0',
          onclick:e=>{ const go_=()=>intakeStartEnroll(it.id); if(draft && draft.name && !draft.intakeId) ikTwoTap(e.currentTarget, go_, 'Replace the open form?'); else go_(); }},
          'Start with '+(it.name? lastFirst(it.name) : 'unnamed patient'))),
          q.length>5? el('button',{class:'btn sec sm',type:'button',style:'margin:4px 0 0',onclick:()=>{ intakeStep=3; go('intake'); }},`+${q.length-5} more`) : null))) : null);
}

