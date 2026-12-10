/* =============== CASE PAGE: edit modals and cards =============== */
function editAccess(c){
  ensureExtras(c);
  const st = {...c.access, daysToDecision: c.access.daysToDecision??'',
    plannedArthroplasty: c.access.plannedArthroplasty? 'Yes':'No'};
  openModal({title:'Coverage & access', sub:'What the insurer decided, and what happened to the plan.',
    build:()=>({node: el('div',{},
      el('div',{class:'fgrid c2'},
        mSelect('Payer',st,'payer',PAYERS),
        mSelect('Arthroplasty was the planned treatment',st,'plannedArthroplasty',['Yes','No'],{blank:false})),
      el('div',{class:'fgrid c3'},
        mSelect('Prior authorization',st,'priorAuth',PA_RESULTS),
        mSelect('Denial reason',st,'denialReason',DENIAL_REASONS,{hint:'Only if denied'}),
        mField('Days from request to decision',st,'daysToDecision',{type:'number',min:0})),
      el('div',{class:'fgrid c3'},
        mSelect('Appeal',st,'appeal',APPEALS,{blank:false}),
        mSelect('Appeal result',st,'appealResult',APPEAL_RESULTS),
        mSelect('What happened',st,'outcome',ACCESS_OUTCOMES))), get:()=>st}),
    saveLabel:'Save',
    onSave:v=>{
      const prev = JSON.stringify(c.access);
      c.access = {...v, plannedArthroplasty: v.plannedArthroplasty==='Yes',
        daysToDecision: v.daysToDecision===''? null : +v.daysToDecision};
      logAudit(c,'Coverage updated','access', prev==='{}'?'—':'previous', 'updated');
      toast('Coverage saved'); go('case');
    }});
}
function editPeriop(c){
  ensureExtras(c);
  const yn = b => b==null? '' : b? 'Yes':'No';
  const st = {setting:c.periop.setting||'', dischargeHours:c.periop.dischargeHours??'',
    ed30:yn(c.periop.ed30), readmit30:yn(c.periop.readmit30), readmit90:yn(c.periop.readmit90),
    kyphosis:yn(c.kyphosis), collapsedDisc:yn(c.collapsedDisc)};
  openModal({title:'Setting of care & indication detail', sub:'Where the operation was done, how soon the patient went home, and two imaging findings that affect the indication.',
    build:()=>({node: el('div',{},
      el('div',{class:'subcard'}, el('h5',{},'Setting of care'),
        el('div',{class:'fgrid c2'},
          mSelect('Setting',st,'setting',SETTINGS),
          mField('Hours from end of surgery to discharge',st,'dischargeHours',{type:'number',min:0})),
        el('div',{class:'fgrid c3'},
          mSelect('ED visit within 30 days',st,'ed30',['No','Yes']),
          mSelect('Readmitted within 30 days',st,'readmit30',['No','Yes']),
          mSelect('Readmitted within 90 days',st,'readmit90',['No','Yes']))),
      el('div',{class:'subcard'}, el('h5',{},'Indication detail'),
        el('div',{class:'fgrid c2'},
          mSelect('Kyphosis at the index level',st,'kyphosis',['No','Yes']),
          mSelect('Severely collapsed disc (under 50% of adjacent height)',st,'collapsedDisc',['No','Yes'])))), get:()=>st}),
    saveLabel:'Save',
    onSave:v=>{
      const b = s => s===''? null : s==='Yes';
      const h = v.dischargeHours===''? null : +v.dischargeHours;
      c.periop = {setting:v.setting, dischargeHours:h, sameDay: h==null? null : h<24,
        ed30:b(v.ed30), readmit30:b(v.readmit30), readmit90: b(v.readmit90) || b(v.readmit30)};
      c.kyphosis = v.kyphosis==='Yes'; c.collapsedDisc = v.collapsedDisc==='Yes';
      logAudit(c,'Setting of care updated','periop','—','updated');
      toast('Saved'); go('case');
    }});
}
function verifyOutside(c, rep){
  const st = {status: /^Verified/.test(rep.status)? rep.status : '', event:'', details: rep.details||''};
  openModal({title:'Verify care reported by the patient', sub:`Reported ${rep.date}${rep.tp? ' at the '+TP[rep.tp].label+' check-in':''} · ${rep.where||'place not given'}`,
    build:()=>({node: el('div',{},
      el('div',{class:'fgrid c2'},
        mSelect('Result of verification',st,'status',['Verified — spine related','Verified — not spine related','Could not verify'],{blank:false}),
        mSelect('If it was spine surgery, record it as',st,'event',OUTSIDE_EVENTS,{hint:'Adds it to outside surgeries, so it counts toward secondary surgery'})),
      mArea('What the records show',st,'details','Facility, date, procedure, diagnosis…')), get:()=>st}),
    saveLabel:'Save verification',
    onSave:v=>{
      const prev=rep.status;
      rep.status=v.status||'Verified — spine related'; rep.details=v.details;
      if(v.event){
        rep.surgery=true;
        c.external=c.external||{linked:false,outsideEvents:[]};
        c.external.outsideEvents.push({date:rep.date, type:v.event, facility:rep.where||'Outside facility', source:'Patient self-report'});
      }
      logAudit(c,'Outside care verified','outsideCare',prev,rep.status);
      toast('Verification saved'); go('case');
    }});
}
function outsideCareCard(c){
  ensureExtras(c);
  const yes = (b,t)=> b? t : null;
  const pending = c.outsideCare.filter(o=>o.status==='To verify').length;
  return el('div',{class:'pcard'},
    el('h4',{},'Care elsewhere, reported by the patient'),
    c.outsideCare.length
      ? tableEl([{label:'Reported',key:'d',mono:true},{label:'What',key:'w'},{label:'Where',key:'p'},{label:'Status',key:'s'}],
          c.outsideCare.slice().reverse().map(o=>({d:o.date,
            w: [yes(o.er,'ER visit'),yes(o.admitted,'Hospital stay'),yes(o.surgery,'Spine surgery'),yes(o.injection,'Injection')].filter(Boolean).join(', ')||'—',
            p: o.where||'—',
            s: o.status==='To verify'
              ? el('button',{class:'btn sm',type:'button',onclick:()=>verifyOutside(c,o)},'Verify')
              : el('span',{class:'st '+(/not spine/.test(o.status)?'mute':/Could not/.test(o.status)?'warn':'good')}, o.status.replace('Verified — ','')) })))
      : el('div',{class:'hint'},'Nothing reported. The patient is asked at every follow-up, in the portal and at visits.'),
    pending? el('div',{class:'hint',style:'margin-top:8px'}, `${pending} report${pending===1?'':'s'} waiting for verification.`) : null);
}
function accessCards(c){
  ensureExtras(c);
  const a=c.access, p=c.periop, ind=indicationOf(c);
  const dd = (v,u)=> v==null||v===''? fval(null) : fval(v,u);
  const yn = b => b==null? fval(null) : el('span',{class:'st '+(b?'crit':'good')}, b?'Yes':'No');
  return sec_('s_access', el('div',{class:'pgrid mt',style:'grid-template-columns:1fr 1fr 1fr'},
    el('div',{class:'pcard'},
      el('h4',{},'Indication'),
      el('div',{style:'margin-bottom:9px'}, indicationChip(c)),
      ind.flags.length
        ? el('div',{class:'taglist'}, ind.flags.map(k=>el('span',{class:'tag o'}, IND[k])))
        : el('div',{class:'hint',style:'margin:0'}, ind.cat==='comparator'? 'No motion-preserving implant, so this case is in the comparator group.'
                                                      : 'Within the general labeled indication for the device class.'),
      el('div',{class:'hint',style:'margin-top:10px'},'Compared with general FDA labeling for the device class. Check the specific device label.')),
    el('div',{class:'pcard'},
      el('h4',{},'Coverage & access'),
      el('dl',{class:'frow'},
        el('dt',{},'Payer'), el('dd',{}, dd(a.payer)),
        el('dt',{},'Prior auth'), el('dd',{}, a.priorAuth? el('span',{class:'st '+(a.priorAuth==='Denied'?'crit':a.priorAuth==='Approved'?'good':'mute')},a.priorAuth) : fval(null)),
        a.priorAuth==='Denied'? el('dt',{},'Reason') : null, a.priorAuth==='Denied'? el('dd',{}, a.denialReason||'—') : null,
        el('dt',{},'Appeal'), el('dd',{}, a.appeal && a.appeal!=='None'? a.appeal+(a.appealResult?' · '+a.appealResult:'') : fval(a.appeal||null)),
        el('dt',{},'Days to decision'), el('dd',{}, dd(a.daysToDecision)),
        el('dt',{},'What happened'), el('dd',{class:'l'}, a.outcome? (a.outcome==='Converted to fusion after denial'
          ? el('span',{class:'st crit'},a.outcome) : a.outcome) : fval(null))),
      el('div',{class:'row',style:'margin-top:10px'}, el('button',{class:'btn sec sm',type:'button',onclick:()=>editAccess(c)},'Edit'))),
    el('div',{class:'pcard'},
      el('h4',{},'Setting of care'),
      el('dl',{class:'frow'},
        el('dt',{},'Setting'), el('dd',{}, dd(p.setting)),
        el('dt',{},'To discharge'), el('dd',{}, dd(p.dischargeHours,'hours')),
        el('dt',{},'Home same day'), el('dd',{}, p.sameDay==null? fval(null) : p.sameDay?'Yes':'No'),
        el('dt',{},'ED ≤ 30 days'), el('dd',{}, yn(p.ed30)),
        el('dt',{},'Readmit ≤ 30 d'), el('dd',{}, yn(p.readmit30)),
        el('dt',{},'Readmit ≤ 90 d'), el('dd',{}, yn(p.readmit90))),
      el('div',{class:'row',style:'margin-top:10px'}, el('button',{class:'btn sec sm',type:'button',onclick:()=>editPeriop(c)},'Edit')))));
}
function sec_(id,node){ return el('div',{id},node); }

/* the outside-care questions on the add-visit form */
function outsideCareBlock(st){
  st.oc = st.oc || {er:'No', admitted:'No', surgery:'No', injection:'No', where:''};
  return el('div',{class:'subcard'},
    el('h5',{},'Care elsewhere since the last visit'),
    el('div',{class:'hint',style:'margin:0 0 8px'},'Ask the patient. Anything marked Yes goes to the verification list on the case record.'),
    el('div',{class:'fgrid c4'},
      mSelect('Emergency room',st.oc,'er',['No','Yes'],{blank:false}),
      mSelect('Hospital stay',st.oc,'admitted',['No','Yes'],{blank:false}),
      mSelect('Spine surgery',st.oc,'surgery',['No','Yes'],{blank:false}),
      mSelect('Spine injection',st.oc,'injection',['No','Yes'],{blank:false})),
    mField('Where (facility, city)',st.oc,'where',{ph:'e.g. St. Mary’s, Long Beach'}));
}
function saveOutsideFromVisit(c, v, tpk){
  const oc=v.oc; if(!oc) return false;
  const any = ['er','admitted','surgery','injection'].some(k=>oc[k]==='Yes');
  if(!any) return false;
  ensureExtras(c);
  c.outsideCare.push({tp:tpk||null, date:v.date, er:oc.er==='Yes', admitted:oc.admitted==='Yes',
    surgery:oc.surgery==='Yes', injection:oc.injection==='Yes', where:oc.where||'', details:'', status:'To verify'});
  return true;
}
function outsideToVerify(){
  const out=[]; CASES.forEach(c=>(c.outsideCare||[]).forEach(o=>{ if(o.status==='To verify') out.push({c,o}); }));
  return out.sort((a,b)=>a.o.date<b.o.date?1:-1);
}

