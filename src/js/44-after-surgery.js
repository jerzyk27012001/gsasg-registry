/* ============================ AFTER SURGERY ============================
   The surgeon's only job: confirm what was done where. Patients come from the
   Add patient queue. Dictate or photograph the op note, scan the implant
   stickers, check, Confirm. If nothing else is missing the case is saved to the
   registry straight away; otherwise it waits for the coordinator. */
const EBL_OPTS = [['<50','Under 50 mL'],['50-100','50–100'],['100-250','100–250'],['250-500','250–500'],['>500','Over 500']];
let afterId = null, afterMsg = null;
/* the sample stickers match the sample dictation: a Cervical disc A1 (GS1) and an ACDF cage (HIBCC) */
const IK_SAMPLE_STICKERS = ['(01)00999900010014(17)290430(10)MC24117(21)A0459', '+H125ACDF071/$$3290630PK5530'];
function afterQueue(){
  return intakeVisibleQueue().filter(x=>!x.surgeonConfirmed)
    .sort((a,b)=>String((a.surgery||{}).date||'9').localeCompare(String((b.surgery||{}).date||'9')));
}
function renderAfterSurgery(){
  const q = afterQueue();
  const it = afterId && intakeQueue().find(x=>x.id===afterId);
  if(!it){
    afterId=null;
    const mine = q.filter(x=>!isINI() && currentUser.name.includes(x.doctorInCharge||'~'));
    return el('div',{class:'ik'},
      afterMsg? el('div',{class:'banner',style:'margin-bottom:14px'}, el('span',{html:ICON.check}), el('div',{}, afterMsg)) : null,
      el('div',{class:'card'},
        el('h3',{},'Cases to confirm'),
        el('p',{class:'lead'},'Patients added at the front desk whose operation has not been confirmed yet. Tap one, then dictate or snap the op note and scan the implant stickers.'),
        q.length? [...mine, ...q.filter(x=>!mine.includes(x))].map(x=>el('button',{type:'button',class:'afterrow',onclick:()=>{ afterId=x.id; afterMsg=null; go('surgery'); }},
          el('div',{class:'who'}, el('b',{}, x.name? lastFirst(x.name) : 'Unnamed'),
            el('small',{}, [x.dob, x.region, x.doctorInCharge, (x.surgery||{}).date? 'surgery '+x.surgery.date : 'surgery date not set'].filter(Boolean).join(' · '))),
          el('span',{class:'btn sm'},'Confirm'))) : el('div',{class:'hint'},'Nothing to confirm. Patients appear here after the front desk adds them.')));
  }

  it.surgery = it.surgery || {date:'', levels:{}};
  if(!it.surgery.date) it.surgery.date = new Date().toISOString().slice(0,10);
  it.auto = it.auto || {}; it.docs = it.docs || [];
  const S = it.surgery;
  const save = () => { const qq=intakeQueue(); const i=qq.findIndex(x=>x.id===it.id); if(i>=0){ qq[i]=it; intakeQueueSet(qq); } };
  const region = it.region || 'Cervical';
  const lv = region==='Lumbar'? LUMB : CERV;
  const status = el('div',{class:'hint',style:'min-height:18px;margin:10px 0 0;font-size:13.5px'});
  const wrap = el('div',{class:'ik'});

  const runText = (txt, src) => {
    const r = ikApply(ikParse(txt), it); it.docs.push({name:src, at:new Date().toISOString()});
    save(); status.textContent = r.filled? `Read ${src}: filled ${r.filled} item${r.filled===1?'':'s'}.` : `Read ${src}: nothing new.`; draw();
  };
  const assignUdi = (p, info) => {
    const want = info && info.tx;
    const open = Object.entries(S.levels).filter(([,L])=>!L.udi);
    let target = open.find(([,L])=>info && L.device===info.device) || open.find(([,L])=>want && L.tx===want);
    if(!target && open.length===1 && (!want || open[0][1].tx===want)) target = open[0];
    if(!target){ pendingUdi = {p, info}; draw(); return; }
    setUdi(target[0], p, info);
  };
  const setUdi = (l, p, info) => {
    const L = S.levels[l];
    L.udi = p.raw; L.udiScheme = p.scheme; L.lot = p.lot||''; L.expiry = p.expiry||'';
    if(info){ if(info.device) L.device = info.device; if(info.size) L.size = info.size; if(info.tx && L.tx==='none') L.tx = info.tx; }
    pendingUdi = null; save(); draw();
    status.textContent = `${p.scheme} UDI read${info? ': '+info.device+(info.size? ', '+info.size : '') : ''} → ${l}${p.valid? '' : ' (check digit did not match — rescan)'}`;
  };
  let pendingUdi = null;
  const readUdi = async raw => {
    const p = udiParse(raw);
    if(!p){ status.textContent = 'That barcode is not a UDI. Scan the label with the device identifier.'; return; }
    const info = udiLookup(p) || await udiLookupLive(p);
    assignUdi(p, info);
  };
  const scanPhotos = fs => (async()=>{
    for(const f of fs){
      status.textContent = 'Reading the barcode…';
      try{ const codes = await ikScan(f); if(!codes.length){ status.textContent='No barcode found in that photo. Hold the sticker flat and fill the frame.'; continue; } for(const c of codes) await readUdi(c); }
      catch(e){ status.textContent = 'Could not read barcodes here ('+(e.message||e)+').'; }
    }
  })();
  let rec = null;
  const dictate = () => {
    if(rec){ try{ rec.stop(); }catch(e){} return; }
    rec = ikDictate(()=>{}, (err, fin)=>{ rec=null; if(fin && fin.trim()) runText(fin,'dictation'); else { if(err && err!=='no-speech' && err!=='aborted') status.textContent='Microphone not available here. Use Safari on the iPad, or the sample.'; draw(); } });
    if(!rec){ status.textContent='This browser cannot take dictation. Use the photo of the op note instead.'; return; }
    draw();
  };
  const pick = (accept, multiple, cb) => { const inp=el('input',{type:'file',accept,style:'display:none'}); if(multiple) inp.multiple=true;
    inp.addEventListener('change',()=>{ const fs=[...(inp.files||[])]; inp.remove(); if(fs.length) cb(fs); }); document.body.append(inp); inp.click(); };
  const segBtns = (key, opts, obj=it) => el('div',{class:'seg'}, opts.map(o=>{ const [v,t]=Array.isArray(o)? o : [o,o];
    return el('button',{type:'button','aria-pressed':String(obj[key]===v),onclick:()=>{ obj[key]=v; save(); draw(); }}, t); }));

  function draw(){
    wrap.innerHTML='';
    const on = Object.entries(S.levels).filter(([l,L])=>lv.includes(l) && L.tx!=='none');
    const needDev = on.filter(([,L])=>deviceList(L.tx,region).length && !L.device).map(([l])=>l);
    const missing = [!on.length && 'levels', needDev.length && 'device at '+needDev.join(', '), !it.ioComp && 'complications', !it.losNights && 'length of stay'].filter(Boolean);
    const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    ikAppend(wrap,
      el('div',{class:'row',style:'margin-bottom:12px'},
        el('button',{class:'btn sec sm',type:'button',onclick:()=>{ afterId=null; go('surgery'); }},'← Cases to confirm'),
        el('div',{style:'flex:1;min-width:0'}, el('div',{style:'font-size:20px;font-weight:650'}, it.name? lastFirst(it.name) : 'Unnamed'),
          el('div',{class:'hint',style:'margin:0'}, [it.dob, region, it.doctorInCharge].filter(Boolean).join(' · ')))),
      el('div',{class:'cap cap3'},
        el('button',{type:'button',class:'capt'+(rec?' rec':''),onclick:dictate}, el('span',{html:svg(rec? '<rect x="7" y="7" width="10" height="10" rx="2"/>' : '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>')}),
          el('b',{}, rec? 'Stop and read' : 'Dictate the op note'), el('span',{class:'capsub'}, rec? 'Listening…' : 'Levels, implants, complications, discharge')),
        el('button',{type:'button',class:'capt',onclick:()=>pick('image/*,application/pdf',false,async fs=>{ status.textContent='Reading the op note…'; try{ const f=fs[0]; const isPdf=/pdf/.test(f.type)||/\.pdf$/i.test(f.name); runText(isPdf? await ikPdf(f) : await ikOcr(f), 'op note photo'); }catch(e){ status.textContent='Could not read that file here.'; } })},
          el('span',{html:svg('<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M8.5 6l1.4-2.2h4.2L15.5 6"/><circle cx="12" cy="13" r="3.6"/>')}), el('b',{},'Photo of the op note'), el('span',{class:'capsub'},'Or the PDF from the EHR')),
        el('button',{type:'button',class:'capt',onclick:()=>pick('image/*',true,scanPhotos)},
          el('span',{html:svg('<path d="M4 7V5a1 1 0 011-1h2M17 4h2a1 1 0 011 1v2M20 17v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2"/><path d="M8 8v8M11 8v8M14 8v8M16.5 8v8"/>')}), el('b',{},'Scan implant stickers'), el('span',{class:'capsub'},'Photo of the sticker sheet; UDIs fill in'))),
      status,
      el('div',{class:'capdemo'}, el('span',{class:'hint',style:'margin:0'},'Demo:'),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>runText(IK_SAMPLE_DICT,'sample dictation')},'Try a sample dictation'),
        el('button',{class:'btn sec sm',type:'button',onclick:async()=>{ for(const s of IK_SAMPLE_STICKERS) await readUdi(s.startsWith('+')? s+hibcCheck(s) : s); }},'Try sample stickers')),
      pendingUdi? el('div',{class:'banner',style:'margin:12px 0'}, el('span',{html:ICON.info}),
        el('div',{style:'flex:1'}, el('b',{},'Which level is this implant? '), (pendingUdi.info? pendingUdi.info.device : pendingUdi.p.di),
          el('div',{class:'chips',style:'margin-top:8px'}, on.map(([l])=>el('button',{type:'button',class:'chip',onclick:()=>setUdi(l,pendingUdi.p,pendingUdi.info)}, l))))) : null,
      el('div',{class:'card',style:'margin-top:14px'},
        el('h3',{},'Operation'),
        el('div',{class:'chips',style:'margin:10px 0 6px'}, lv.map(l=>el('button',{type:'button',class:'chip','aria-pressed':String(!!(S.levels[l] && S.levels[l].tx!=='none')),
          onclick:()=>{ if(S.levels[l] && S.levels[l].tx!=='none') delete S.levels[l]; else S.levels[l]={tx:'adr',device:''}; save(); draw(); }}, l))),
        on.map(([l,L])=>el('div',{class:'afterlv'},
          el('div',{class:'svrow'}, el('b',{},l),
            el('select',{class:'inp','aria-label':'Procedure at '+l,onchange:e=>{ L.tx=e.target.value; L.device=''; save(); draw(); }},
              TX_ORDER.filter(k=>k!=='none').map(k=>el('option',{value:k,selected:L.tx===k?'selected':null},TX[k].label))),
            deviceList(L.tx,region).length
              ? el('select',{class:'inp','aria-label':'Device at '+l,onchange:e=>{ L.device=e.target.value; save(); draw(); }},
                  el('option',{value:''},'Device…'), deviceList(L.tx,region).map(([n,mf])=>el('option',{value:n,selected:L.device===n?'selected':null}, mf&&mf!=='—'? `${n} — ${mf}`:n)))
              : el('span',{class:'hint',style:'margin:0'},'No device')),
          deviceList(L.tx,region).length ? el('div',{class:'udiline'+(L.udi?' ok':'')},
            L.udi ? [el('b',{},'UDI '), el('code',{}, L.udi), L.size? el('span',{},' · '+L.size) : null, L.lot? el('span',{},' · lot '+L.lot) : null, L.expiry? el('span',{},' · exp '+L.expiry) : null]
                  : el('span',{},'No UDI yet — scan the sticker')) : null)),
        el('div',{class:'g2',style:'margin-top:16px'},
          el('div',{class:'f'}, el('span',{class:'lab'},'Date of surgery'), el('input',{class:'inp',type:'date',value:S.date,onchange:e=>{ S.date=e.target.value; save(); }})),
          el('div',{})),
        el('div',{class:'f'}, el('span',{class:'lab'},'Intra-operative complications'), segBtns('ioComp', IO_COMP)),
        el('div',{class:'f'}, el('span',{class:'lab'},'Blood loss (mL)'), segBtns('ebl', EBL_OPTS)),
        el('div',{class:'f'}, el('span',{class:'lab'},'Length of stay'), segBtns('losNights', LOS_OPTS))),
      el('div',{class:'ikbar'}, el('div',{class:'in'},
        el('div',{class:'msg'}, missing.length? 'Still needed: '+missing.join(', ') : 'Ready to confirm'),
        el('button',{class:'btn',type:'button',disabled:missing.length? 'disabled' : null,onclick:confirmOp},'Confirm operation'))));
  }
  async function confirmOp(){
    it.surgeonConfirmed = {by: currentUser.name, at: new Date().toISOString()};
    save();
    const d = intakeToDraft(it);
    const miss = enrollMissing(d);
    afterId = null;
    if(!miss.length){
      draft = d; await saveDraftAsCase();
      toast('Saved to the registry — '+(it.name||'patient'));
    } else {
      afterMsg = `${it.name||'The patient'}: operation confirmed. The coordinator will finish ${miss.map(x=>x.label.toLowerCase()).join(', ')}.`;
      go('surgery');
    }
  }
  draw();
  return wrap;
}

