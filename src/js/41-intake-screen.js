/* ---------- the screen ---------- */
function renderIntake(){
  if(!intake) intake = intakeLoad() || newIntake();
  const wrap = el('div',{class:'ik'});
  const STEPS = [['Step 1','Capture'],['Step 2','Check'],['Step 3','Films'],['Step 4','Send']];

  const goStep = i => { intakeStep=Math.max(0,Math.min(3,i)); draw(); try{ window.scrollTo({top:0,behavior:'instant'}); }catch(e){} };
  /* capture="environment" opens the back camera straight away on a phone or iPad */
  const pickFile = (accept, multiple, cb, camera) => {
    const inp=el('input',{type:'file',accept,style:'display:none'}); if(multiple) inp.multiple=true;
    if(camera) inp.setAttribute('capture','environment');
    inp.addEventListener('change',()=>{ const fs=[...(inp.files||[])]; inp.remove(); if(fs.length) cb(fs); });
    document.body.append(inp); inp.click();
  };

  /* field helpers: large inputs, blue highlight on anything read from a document */
  const reqSet = new Set(INTAKE_REQ.map(r=>r[0]));
  const srcNote = key => intake.auto[key] ? el('div',{class:'src'},'Read from document: ', el('i',{},'“'+intake.auto[key]+'”')) : null;
  const touch = (key, box) => { if(intake.auto[key]){ delete intake.auto[key]; box.classList.remove('auto'); const s=box.querySelector('.src'); if(s) s.remove(); } };
  const field = (label, key, o={}) => {
    const box = el('label',{class:'f'+(intake.auto[key]?' auto':'')+(reqSet.has(key)?' req':'')});
    const inp = el('input',{class:'inp', type:o.type||'text', inputmode:o.inputmode||null, autocomplete:o.ac||'off',
      placeholder:o.ph||'', value:intake[key]??'', id:'ik_'+key,
      oninput:e=>{ intake[key]=e.target.value; touch(key,box); intakeSave(); if(o.after) o.after(); paintBar(); }});
    ikAppend(box,el('span',{},label), inp, srcNote(key), o.hint? el('div',{class:'hint'},o.hint) : null);
    return box;
  };
  const seg = (label, key, options, o={}) => {
    const box = el('div',{class:'f'+(intake.auto[key]?' auto':'')+(reqSet.has(key)?' req':''), style:'margin-bottom:16px'});
    const row = el('div',{class:'seg',role:'group','aria-label':label});
    options.forEach(opt=>{
      const [val,txt] = Array.isArray(opt)? opt : [opt,opt];
      row.append(el('button',{type:'button','aria-pressed':String(intake[key]===val), onclick:()=>{
        intake[key]=val; touch(key,box);
        row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.v===val)));
        intakeSave(); if(o.after) o.after(); paintBar(); }, 'data-v':val}, txt));
    });
    ikAppend(box,el('span',{class:'lab'},label), row, srcNote(key));
    return box;
  };
  const select = (label, key, options) => {
    const box = el('label',{class:'f'+(intake.auto[key]?' auto':'')+(reqSet.has(key)?' req':'')});
    ikAppend(box,el('span',{},label),
      el('select',{class:'inp', id:'ik_'+key, onchange:e=>{ intake[key]=e.target.value; touch(key,box); intakeSave(); paintBar(); }},
        el('option',{value:''},'— select'),
        options.map(o=>el('option',{value:o, selected:intake[key]===o?'selected':null},o))),
      srcNote(key));
    return box;
  };

  /* the bottom bar */
  const bar = el('div',{class:'ikbar'});
  const barMsg = el('div',{class:'msg'});
  function paintBar(){
    const miss = intakeMissing(intake);
    const autoN = Object.keys(intake.auto).length;
    barMsg.textContent =
      intakeStep===0 ? (intake.docs.length? `${intake.docs.length} source${intake.docs.length===1?'':'s'} read — add more, or check the details` : 'Snap, upload, dictate or paste. Add as many as you like.')
    : intakeStep===2 ? `${intake.images.length} image${intake.images.length===1?'':'s'} attached`+(intake.images.length? '' : ' — films can also be added later.')
    : miss.length ? `${miss.length} required: ${miss.map(x=>x[1]).join(', ')}`
    : autoN ? `All required fields done · ${autoN} filled for you, shown in blue`
    : 'All required fields done';
  }
  function drawBar(){
    bar.innerHTML='';
    const back = intakeStep>0 ? el('button',{class:'btn sec',type:'button',onclick:()=>goStep(intakeStep-1)},'← Back') : null;
    const next = intakeStep<3
      ? el('button',{class:'btn',type:'button',onclick:()=>goStep(intakeStep+1)}, 'Next: '+STEPS[intakeStep+1][1]+' →')
      : null;
    bar.append(el('div',{class:'in'}, back, barMsg, next));
    paintBar();
  }

  /* ---------------- step 1: document ---------------- */
  function stepDoc(){
    const status = el('div',{class:'hint',style:'font-size:13.5px;margin-top:10px;min-height:18px'});
    const prog = el('div',{class:'ikprog',style:'display:none'}, el('i',{}));
    const ta = el('textarea',{class:'inp', id:'ikText', placeholder:'Text read from your photos, files and dictation appears here. You can also paste or dictate straight into this box.',
      oninput:e=>{ intakeDocText=e.target.value; }});
    ta.value = intakeDocText;
    const result = el('div',{});
    const showResult = () => {
      result.innerHTML='';
      if(!intakeFillMsg) return;
      const {filled, kept, err} = intakeFillMsg;
      result.append(el('div',{class:'banner'+(err?' crit':''),style:'margin-top:14px'},
        el('span',{html: err? ICON.alert : ICON.check}),
        el('div',{style:'flex:1'},
          err ? el('span',{}, err)
              : el('span',{}, intakeFillMsg.newPatient? el('b',{}, `This is a different patient (${intakeFillMsg.newPatient}), so a new patient was started. `) : null,
                  el('b',{}, filled? `Filled ${filled} field${filled===1?'':'s'}. ` : 'Nothing new found. '),
                  filled? 'Add another source, or check the details.' : 'Try a clearer photo, another file, or dictate the details.',
                  kept? ` ${kept} field${kept===1?' was':'s were'} already filled and kept.` : '')),
        !err && filled ? el('button',{class:'btn sm',type:'button',onclick:()=>goStep(1)},'Check details →') : null));
    };
    const runText = (txt, srcName) => {
      const found = ikParse(txt);
      /* a document for someone else never fills in the current patient */
      const other = ikOtherPatient(intake, found);
      if(other){ intake = newIntake(); intakeDocText = ''; intakeReadText = ''; }
      intakeFillMsg = ikApply(found);
      if(other) intakeFillMsg.newPatient = other;
      intakeDocText = (intakeDocText.trim()? intakeDocText.trim()+'\n\n' : '') + `— ${srcName} —\n` + txt.trim();
      ta.value = intakeDocText; intakeReadText = intakeDocText;
      intake.docs.push({name:srcName, at:new Date().toISOString(), fields:Object.keys(found).length, text:String(txt).slice(0,30000)});
      intakeSave(); showResult(); paintSources(); paintBar();
    };
    const isPdfF = f => f.type==='application/pdf' || /\.pdf$/i.test(f.name||'');
    const isImgF = f => /^image\//.test(f.type||'') || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name||'');
    const showProg = p => { prog.style.display=''; prog.firstChild.style.width = Math.max(4,Math.round(p*100))+'%'; };
    const hideProg = () => setTimeout(()=>{ prog.style.display='none'; }, 700);
    /* the text of one file */
    const fileText = async (file, label, onProg) => {
      status.textContent = isImgF(file)? `${label} — the first photo takes a little longer…` : `${label}…`;
      return isPdfF(file)? await ikPdf(file, onProg) : isImgF(file)? await ikOcr(file, onProg) : ikStructured(await ikReadText(file), file.name||'file');
    };
    const readFile = async (file) => {
      const name = file.name||'photo';
      try{
        showProg(0.04);
        const text = await fileText(file, `Reading ${name}`, showProg);
        showProg(1); status.textContent = `Read ${name}.`;
        runText(text, name);
      }catch(e){
        status.textContent='';
        intakeFillMsg = {err:`Could not read ${name} here (${e.message||e}). Try another source, or dictate the details.`}; showResult();
      }
      hideProg();
    };
    /* several photos or PDFs at once are pages of one patient's record: read them
       all, then fill the fields from the pages together, as one source */
    const readPages = async (pages, label) => {
      const texts=[], failed=[];
      for(let i=0;i<pages.length;i++){
        const f=pages[i];
        try{ texts.push(await fileText(f, `Reading page ${i+1} of ${pages.length}`, p=>showProg((i+p)/pages.length))); }
        catch(e){ failed.push(f.name||('page '+(i+1))); }
      }
      showProg(1); status.textContent = `Read ${texts.length} of ${pages.length} page${pages.length===1?'':'s'}.`;
      if(texts.length) runText(texts.join('\n\n'), label || `${pages.length} pages`);
      if(failed.length){ intakeFillMsg = {...(intakeFillMsg||{}), err:`Could not read ${failed.join(', ')}. The other pages were read.`}; showResult(); }
      hideProg();
    };
    const readFiles = async fs => {
      intakeFillMsg=null; showResult();
      const pages = fs.filter(f=>isPdfF(f)||isImgF(f)), records = fs.filter(f=>!pages.includes(f));
      for(const f of records) await readFile(f);
      if(pages.length===1) await readFile(pages[0]);
      else if(pages.length>1) await readPages(pages, `${pages.length} ${pages.every(isImgF)? 'photos' : 'pages'}`);
    };

    /* In-app camera: a live viewfinder, a shutter, as many pages as needed, then read
       them together. Falls back to the phone's own camera app where the browser
       does not allow camera access (an app's built-in browser, an embedded page). */
    const openCamera = async () => {
      const fallback = why => { if(why) toast(why); pickFile('image/*', false, readFiles, true); };
      if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fallback('Opening the camera app');
      let stream;
      try{ stream = await navigator.mediaDevices.getUserMedia({audio:false, video:{facingMode:{ideal:'environment'}, width:{ideal:2560}, height:{ideal:1920}}}); }
      catch(e){ return fallback(e && e.name==='NotAllowedError'? 'Camera access was not allowed. Opening the camera app instead' : 'Opening the camera app'); }
      const shots = [];
      const video = el('video',{autoplay:'',playsinline:'',muted:'',class:'camvid'}); video.muted=true; video.setAttribute('playsinline',''); video.srcObject = stream;
      const strip = el('div',{class:'camstrip'});
      const useBtn = el('button',{type:'button',class:'btn camuse',disabled:'disabled'},'Use photos');
      const close = () => { stream.getTracks().forEach(t=>t.stop()); wrap.remove(); document.body.style.overflow=''; };
      const paintStrip = () => {
        strip.innerHTML='';
        shots.forEach((sh,i)=>strip.append(el('div',{class:'camthumb'}, el('img',{src:sh.url,alt:'Page '+(i+1)}),
          el('button',{type:'button','aria-label':'Delete page '+(i+1),onclick:()=>{ URL.revokeObjectURL(sh.url); shots.splice(i,1); paintStrip(); }},'✕'))));
        useBtn.disabled = !shots.length; useBtn.textContent = shots.length? `Use ${shots.length} photo${shots.length===1?'':'s'}` : 'Use photos';
      };
      const flash = el('div',{class:'camflash'});
      const shoot = () => {
        if(!video.videoWidth) return;
        const c=document.createElement('canvas'); c.width=video.videoWidth; c.height=video.videoHeight;
        c.getContext('2d').drawImage(video,0,0);
        c.toBlob(b=>{ if(!b) return; const file=new File([b],`page-${shots.length+1}.jpg`,{type:'image/jpeg'}); shots.push({file, url:URL.createObjectURL(b)}); paintStrip(); },'image/jpeg',0.92);
        flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on');
      };
      useBtn.onclick = () => { const files=shots.map(x=>x.file); close(); readFiles(files); };
      const wrap = el('div',{class:'camwrap',role:'dialog','aria-label':'Camera'},
        el('div',{class:'camtop'},
          el('button',{type:'button',class:'btn sec sm',onclick:close},'Cancel'),
          el('span',{class:'camhint'},'Fill the frame with the page. Take one photo per page.')),
        el('div',{class:'camview'}, video, flash),
        el('div',{class:'cambar'}, strip,
          el('button',{type:'button',class:'camshutter','aria-label':'Take photo',onclick:shoot}),
          useBtn));
      document.body.append(wrap); document.body.style.overflow='hidden';
      try{ await video.play(); }catch(e){}
    };

    /* dictation */
    const recording = !!ikRec;
    const toggleDictation = () => {
      if(ikRec){ try{ ikRec.stop(); }catch(e){} return; }
      const base = intakeDocText;
      const r = ikDictate((fin, interim)=>{ const box=document.getElementById('ikText'); if(box) box.value = (base.trim()? base.trim()+'\n\n— Dictation —\n' : '— Dictation —\n') + fin + interim; },
        (err, fin)=>{
          ikRec = null;
          if(err && err!=='no-speech' && err!=='aborted'){
            intakeFillMsg = {err: err==='not-allowed'||err==='service-not-allowed'
              ? (/Android/i.test(navigator.userAgent)? 'The microphone is blocked for this page. In Chrome tap the icon left of the address, allow Microphone, and try again. Or use the microphone on the keyboard in the text box below.'
                 : 'The microphone is blocked here. Allow the microphone for this page (in Safari on the iPad: aA → Website settings), or tap the microphone on the keyboard in the text box below.')
              : err==='network'? 'Dictation needs an internet connection. Try again, or use the microphone on the keyboard in the text box below.'
              : 'Dictation stopped ('+err+'). Try again, or use the microphone on the keyboard in the text box below.'};
            box.open = true;
          }
          intakeDocText = base;
          if(fin && fin.trim()) runText(fin, 'Dictation'); else draw();
        });
      if(!r){
        /* Samsung Internet and Firefox have no speech recognition: the keyboard's
           own microphone works everywhere, so put the cursor in the box for it */
        intakeFillMsg = {err: /SamsungBrowser/i.test(navigator.userAgent)
          ? 'Samsung Internet cannot take dictation in a web page. Tap the microphone on the keyboard (the cursor is in the box below), or open the registry in Chrome.'
          : 'This browser cannot take dictation in a web page. Tap the microphone on the keyboard: the cursor is in the box below.'};
        showResult(); box.open = true; ta.scrollIntoView && ta.scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(()=>ta.focus(),300); return; }
      ikRec = r; draw();
    };

    const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    const capTile = (icon, title, sub, on, extra={}) => el('button',{type:'button',class:'capt'+(extra.cls||''),onclick:on},
      el('span',{html:svg(icon)}), el('b',{},title), el('span',{class:'capsub'},sub));
    const sources = el('div',{});
    function paintSources(){
      sources.innerHTML='';
      if(!intake.docs.length) return;
      sources.append(el('div',{class:'capsrc'}, el('b',{},'Read so far: '),
        intake.docs.map((d,i)=>el('span',{class:'chip on srcchip',style:'cursor:default'}, d.name,
          el('button',{type:'button',class:'srcx','aria-label':'Remove '+d.name, title:'Remove this source',
            onclick:e=>ikTwoTap(e.currentTarget,()=>removeSource(i),'Remove?')}, '✕')))));
    }
    /* Remove a source added by mistake: clear what the readers filled in, keep
       anything a person typed or changed, then read the remaining sources again. */
    function removeSource(i){
      const gone = intake.docs[i]; if(!gone) return;
      const keep = intake.docs.filter((_,j)=>j!==i);
      const blank = newIntake();
      const auto = Object.keys(intake.auto||{});
      auto.forEach(k=>{ intake[k] = JSON.parse(JSON.stringify(blank[k] ?? (Array.isArray(intake[k])? [] : ''))); });
      if(auto.includes('surgery')) intake.surgery = {date:'', levels:{}};
      intake.auto = {}; intake.docs = [];
      let text = '';
      keep.forEach(d=>{
        if(d.text){ ikApply(ikParse(d.text)); text += (text? '\n\n' : '') + `— ${d.name} —\n` + d.text.trim(); }
        intake.docs.push(d);
      });
      intakeDocText = text; intakeReadText = text; ta.value = text;
      intakeFillMsg = null; intakeSave(); showResult(); paintSources(); paintBar();
      toast(`Removed ${gone.name}. What it filled in was cleared`);
    }
    paintSources();

    /* Paste: read the clipboard in one tap where the browser allows it; otherwise
       open the text box with the cursor in it, ready for a long-press Paste */
    const pasteText = async () => {
      let clip = '';
      try{ if(navigator.clipboard && navigator.clipboard.readText) clip = await navigator.clipboard.readText(); }catch(e){}
      if(clip && clip.trim().length>=20){ runText(clip,'Pasted text'); toast('Read the copied text'); return; }
      box.open = true;
      ta.scrollIntoView && ta.scrollIntoView({behavior:'smooth',block:'center'}); setTimeout(()=>ta.focus(),300);
      toast(clip && clip.trim()? 'The copied text is very short. Paste the whole note into the box' : 'Long-press in the box, choose Paste, then tap Fill fields');
    };
    const box = el('details',{class:'card capbox',open: recording? 'open' : null},
        el('summary',{}, el('b',{},'Text read so far'), el('span',{class:'hint',style:'margin:0 0 0 8px'},'open to paste, edit or read again')),
        ta,
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'btn',type:'button',onclick:()=>{ if(!intakeDocText.trim()){ toast('Paste or dictate some text first'); return; }
            /* read only what was added since the last read */
            const fresh = intakeReadText && intakeDocText.startsWith(intakeReadText);
            const txt = fresh? intakeDocText.slice(intakeReadText.length) : intakeDocText;
            if(!txt.trim()){ toast('Nothing new to read'); return; }
            intakeDocText = fresh? intakeReadText : ''; runText(txt,'Pasted text'); }},'Fill fields from this text')));
    const tiles = [
        capTile('<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M8.5 6l1.4-2.2h4.2L15.5 6"/><circle cx="12" cy="13" r="3.6"/>',
          'Take photos','Opens the camera here: snap each page of a referral, clinic note, op note or intake sheet', openCamera),
        capTile('<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 15.5l-5-5L6 20"/>',
          'Choose photos','From the phone\'s gallery or photos: pick one or several pages', ()=>pickFile('image/*', true, readFiles)),
        capTile('<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 005.5 20h13a1.5 1.5 0 001.5-1.5V15"/>',
          'Upload files','PDFs or an export from any EHR (C-CDA, FHIR, CSV, text), one or several', ()=>pickFile('.pdf,.xml,.json,.csv,.txt,.cda,.ccd,.ccda,image/*,application/pdf,text/*,application/json,application/xml', true, readFiles)),
        capTile(recording? '<rect x="7" y="7" width="10" height="10" rx="2"/>' : '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
          recording? 'Stop and read' : 'Dictate', recording? 'Listening… say the details, then tap to finish' : 'Say the details, or read the op note aloud', toggleDictation, {cls: recording? ' rec':''}),
        capTile('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5h6v2.5H9z"/><path d="M9 11h6M9 14.5h4"/>',
          'Paste text','Copy a note in DrChrono, an email or a message, then tap here', pasteText, {cls:' wide'})];
    return el('div',{},
      el('div',{class:'cap'}, ...tiles),
      prog, status, result, sources, box,
      el('div',{class:'hint',style:'margin:10px 0 4px;font-size:13.5px'},'Many patients at once? ', el('a',{href:'#',onclick:e=>{e.preventDefault();go('import');}},'Import an EHR export (CSV)')),
      el('div',{class:'capdemo'}, el('span',{class:'hint',style:'margin:0'},'Demo, synthetic records:'),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>runText(IK_SAMPLE,'Sample referral')},'Try a sample referral'),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>runText(IK_SAMPLE_DICT,'Sample op-note dictation')},'Try a sample dictation'),
        el('button',{class:'btn sec sm',type:'button',onclick:()=>runText(ikStructured(IK_SAMPLE_FHIR,'record.json'),'Sample FHIR record')},'Try a sample FHIR record')),
      (showResult(), null));
  }

  /* surgery: tap the levels, then what was done and the device */
  function surgeryCard(){
    const S = intake.surgery || (intake.surgery={date:'',levels:{}});
    const lv = intake.region==='Lumbar'? LUMB : intake.region==='Cervical'? CERV : null;
    const box = el('div',{class:'card'+(intake.auto.surgery?' autocard':'')});
    box.append(el('h3',{},'Operation'),
      el('p',{class:'lead'},'Tap each level that was treated. Skip this if the patient has not had surgery yet.'),
      srcNote('surgery'));
    if(!lv){ box.append(el('div',{class:'hint'},'Choose the spine region under Visit first.')); return box; }
    box.append(el('div',{class:'chips',style:'margin-bottom:6px'}, lv.map(l=>el('button',{type:'button',class:'chip','aria-pressed':String(!!S.levels[l]),
      onclick:()=>{ if(S.levels[l]) delete S.levels[l]; else S.levels[l]={tx:'adr', device:''}; delete intake.auto.surgery; intakeSave(); draw(); }}, l))));
    Object.entries(S.levels).filter(([l])=>lv.includes(l)).forEach(([l,L])=>{
      box.append(el('div',{class:'svrow'}, el('b',{},l),
        el('select',{class:'inp','aria-label':'Treatment at '+l, onchange:e=>{ L.tx=e.target.value; L.device=''; intakeSave(); draw(); }},
          TX_ORDER.filter(k=>k!=='none').map(k=>el('option',{value:k, selected:L.tx===k?'selected':null}, TX[k].label))),
        deviceList(L.tx, intake.region).length
          ? el('select',{class:'inp','aria-label':'Device at '+l, onchange:e=>{ L.device=e.target.value; intakeSave(); }},
              el('option',{value:''},'Device…'),
              deviceList(L.tx, intake.region).map(([n,mf])=>el('option',{value:n, selected:L.device===n?'selected':null}, mf&&mf!=='—'? `${n} — ${mf}` : n)))
          : el('span',{class:'hint',style:'margin:0'},'No device')));
    });
    box.append(el('label',{class:'f',style:'max-width:320px;margin-top:14px'}, el('span',{},'Date of surgery'),
      el('input',{class:'inp',type:'date',value:S.date||'',oninput:e=>{ S.date=e.target.value; intakeSave(); }})),
      seg('Intra-operative complications','ioComp',IO_COMP),
      seg('Length of stay','losNights',LOS_OPTS));
    return box;
  }
  /* health history: all taps */
  function historyCard(){
    intake.comorbidities = intake.comorbidities||[]; intake.meds = intake.meds||[];
    const toggle = (arr, v) => { const i=arr.indexOf(v); if(i>=0) arr.splice(i,1); else arr.push(v); };
    const addMed = el('select',{class:'inp',style:'max-width:360px',onchange:e=>{ if(e.target.value && !intake.meds.includes(e.target.value)) intake.meds.push(e.target.value); intakeSave(); draw(); }},
      el('option',{value:''},'Add a medication…'), DRUGS.filter(([n])=>!intake.meds.includes(n)).map(([n,c])=>el('option',{value:n}, `${n} — ${c}`)));
    return el('div',{class:'card'},
      el('h3',{},'Health history'),
      el('p',{class:'lead'},'Filled from the record where possible. Tap to change.'),
      seg('Tobacco','tobaccoStatus',TOBACCO,{after:()=>draw()}),
      ['Former','Current'].includes(intake.tobaccoStatus) ? el('div',{style:'max-width:240px'}, field('Pack-years','tobaccoPackYears',{type:'number',inputmode:'decimal'})) : null,
      seg('Alcohol','alcoholStatus',ALCOHOL),
      seg('Cannabis','cannabisStatus',CANNABIS),
      seg('Prior spine surgery','priorSpine',PRIOR_SPINE),
      el('div',{class:'f'+(intake.auto.comorbidities?' auto':''),style:'margin-bottom:16px'}, el('span',{class:'lab'},'Conditions'),
        el('div',{class:'chips'}, COMORBIDITIES.map(c=>el('button',{type:'button',class:'chip','aria-pressed':String(intake.comorbidities.includes(c)),
          onclick:e=>{ toggle(intake.comorbidities,c); delete intake.auto.comorbidities; e.currentTarget.setAttribute('aria-pressed',String(intake.comorbidities.includes(c))); intakeSave(); }}, c))),
        srcNote('comorbidities')),
      el('div',{class:'f'+(intake.auto.meds?' auto':'')}, el('span',{class:'lab'},'Medications'),
        el('div',{class:'chips',style:'margin-bottom:10px'}, intake.meds.length? intake.meds.map(n=>el('button',{type:'button',class:'chip on','aria-label':'Remove '+n,
          onclick:()=>{ toggle(intake.meds,n); delete intake.auto.meds; intakeSave(); draw(); }}, n, el('span',{style:'margin-left:8px;opacity:.75'},'✕'))) : el('span',{class:'hint',style:'margin:0'},'None recorded')),
        addMed, srcNote('meds')));
  }

  /* ---------------- step 2: patient ---------------- */
  function stepPatient(){
    const ageOut = el('div',{class:'inp',style:'background:var(--page);display:flex;align-items:center'});
    const bmiOut = el('div',{class:'inp',style:'background:var(--page);display:flex;align-items:center;gap:9px'});
    const derive = () => {
      const a=ageFromDob(intake.dob); ageOut.textContent = a==null? '—' : a+' years';
      const b=bmiFrom(parseFloat(intake.heightCm), parseFloat(intake.weightKg)); bmiOut.innerHTML='';
      if(b==null) bmiOut.append(el('span',{class:'unrec q'},'—'));
      else { const band=bmiBand(b); bmiOut.append(el('strong',{},String(b)), el('span',{class:'st '+band[1]},band[0])); }
    };
    /* height and weight in US units, stored in cm and kg */
    const hIn = parseFloat(intake.heightCm)? parseFloat(intake.heightCm)/2.54 : null;
    const ftV = hIn? Math.floor(Math.round(hIn)/12) : '', inV = hIn? Math.round(hIn)%12 : '';
    const lbV = parseFloat(intake.weightKg)? Math.round(parseFloat(intake.weightKg)/0.45359237) : '';
    const bodyBox = el('div',{class:'f'+(intake.auto.heightCm||intake.auto.weightKg?' auto':'')});
    const setH = (ft,inch) => { const t=(parseFloat(ft)||0)*12+(parseFloat(inch)||0); intake.heightCm = t>0? (t*2.54).toFixed(1) : ''; delete intake.auto.heightCm; };
    const setW = lb => { intake.weightKg = parseFloat(lb)>0? (parseFloat(lb)*0.45359237).toFixed(1) : ''; delete intake.auto.weightKg; };
    const unitsSeg = el('div',{class:'seg',style:'max-width:260px;margin-bottom:12px'},
      ['us','metric'].map(u=>el('button',{type:'button','aria-pressed':String(intakeUnits===u),
        onclick:()=>{ intakeUnits=u; draw(); }}, u==='us'?'ft · in · lb':'cm · kg')));
    let ftI, inI;
    const bodyInputs = intakeUnits==='us'
      ? el('div',{class:'g3'},
          el('label',{class:'f'},el('span',{},'Height — feet'), ftI=el('input',{class:'inp',type:'number',inputmode:'numeric',value:ftV,oninput:()=>{ setH(ftI.value,inI.value); derive(); intakeSave(); }})),
          el('label',{class:'f'},el('span',{},'inches'), inI=el('input',{class:'inp',type:'number',inputmode:'numeric',value:inV,oninput:()=>{ setH(ftI.value,inI.value); derive(); intakeSave(); }})),
          el('label',{class:'f'},el('span',{},'Weight — lb'), el('input',{class:'inp',type:'number',inputmode:'decimal',value:lbV,oninput:e=>{ setW(e.target.value); derive(); intakeSave(); }})))
      : el('div',{class:'g2'},
          el('label',{class:'f'},el('span',{},'Height — cm'), el('input',{class:'inp',type:'number',inputmode:'decimal',value:intake.heightCm,oninput:e=>{ intake.heightCm=e.target.value; delete intake.auto.heightCm; derive(); intakeSave(); }})),
          el('label',{class:'f'},el('span',{},'Weight — kg'), el('input',{class:'inp',type:'number',inputmode:'decimal',value:intake.weightKg,oninput:e=>{ intake.weightKg=e.target.value; delete intake.auto.weightKg; derive(); intakeSave(); }})));
    ikAppend(bodyBox,unitsSeg, bodyInputs, srcNote('heightCm'), srcNote('weightKg'),
      el('label',{class:'f',style:'max-width:300px'}, el('span',{},'BMI ',el('span',{class:'calc'},'calc')), bmiOut));

    const dobBox = field('Date of birth','dob',{type:'date', after:derive});
    derive();
    const dups = findDuplicates({name:intake.name, dob:intake.dob});

    return el('div',{},
      dups.length ? el('div',{class:'banner crit',style:'margin-bottom:14px'}, el('span',{html:ICON.alert}),
        el('div',{}, el('b',{},'This patient may already be in the registry: '),
          dups.slice(0,3).map(c=>`${lastFirst(c.name)} (${c.id})`).join(', '), '. Check with the coordinator before sending.')) : null,
      el('div',{class:'card'},
        el('h3',{},'Who is the patient?'),
        el('p',{class:'lead'},'Fields marked * are needed before sending. Blue fields were read from the document.'),
        field('Full name','name',{ph:'First Last', ac:'off'}),
        el('div',{class:'g2'}, dobBox, el('label',{class:'f'}, el('span',{},'Age ',el('span',{class:'calc'},'calc')), ageOut)),
        seg('Sex at birth','sexAtBirth',SEX_BIRTH),
        field('Medical record number (DrChrono chart ID)','mrn',{ph:'e.g. NSG-204817'})),
      el('div',{class:'card'},
        el('h3',{},'How do we reach them?'),
        el('p',{class:'lead'},'Questionnaires (ODI, NDI, pain scores) are sent to this phone and email at every follow-up.'),
        el('div',{class:'g2'},
          field('Mobile phone','phone',{type:'tel',inputmode:'tel',ph:'(310) 555-0100'}),
          field('Email','email',{type:'email',inputmode:'email',ph:'name@example.com'})),
        field('Home address','address'),
        el('div',{class:'g2'},
          seg('OK to text questionnaire links?','textOk',['Yes','No']),
          seg('Preferred language','language',['English','Spanish','Other']))),
      el('div',{class:'card'},
        el('h3',{},'Body measurements'),
        bodyBox),
      el('div',{class:'card'},
        el('h3',{},'Visit'),
        seg('Spine region','region',['Cervical','Lumbar']),
        el('div',{class:'g2'},
          select('Surgeon','doctorInCharge',scopedSurgeons()),
          isINI()? select('Site','site',SITES) : el('div',{})),
        field('Reason for visit','dx',{ph:'e.g. C5-C6 radiculopathy'}),
        el('div',{class:'g2'},
          field('Symptom duration (months)','symptomMonths',{type:'number',inputmode:'numeric'}),
          field('Referring physician','referrer')),
        seg("Workers' compensation or litigation",'wcLit',['No','Yes']),
        seg('Registry consent','consentSigned',[['Yes','Signed'],['No','Not yet']]),
        seg('Prior authorization','priorAuth',PA_RESULTS),
        seg('Setting of care','setting',SETTINGS)),
      surgeryCard(),
      historyCard(),
      el('div',{class:'card'},
        el('h3',{},'Background and coverage'),
        seg('Ethnicity','ethnicity',ETHNICITY),
        el('div',{class:'g2'}, select('Race','race',RACE), select('Insurance','payer',PAYERS)),
        el('div',{class:'hint',style:'font-size:12.5px;margin-top:-4px'},'Race and ethnicity are self-reported. Ask the patient, or leave blank.')));
  }

  /* ---------------- step 3: images ---------------- */
  function stepImages(){
    const region = intake.region || 'Cervical';
    const tpImgs = intake.images.filter(x=>x.timepoint===intake.timepoint);
    const tile = (slot,label,optional,meta) => {
      const f = meta && INTAKE_FILES.get(meta.id);
      const pv = el('div',{class:'pv', role:'button', tabindex:'0', onclick:()=>add(slot,label),
        onkeydown:e=>{ if(e.key==='Enter'){ add(slot,label); } }});
      if(!meta){
        pv.append(el('span',{html:'<svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'}),
          el('span',{},'Tap to take a photo or choose a file'));
      } else if(f && f.url){
        pv.append(el('img',{src:f.url, alt:label}));
      } else {
        pv.append(el('span',{html:ICON.xray}),
          el('span',{}, meta.kind==='dicom'? `DICOM${meta.modality?' · '+meta.modality:''}${meta.studyDate?' · '+meta.studyDate:''}` : (f? meta.name : 'Saved on the device that captured it')));
      }
      return el('div',{class:'slot'+(meta?'':' empty')},
        optional && !meta ? el('span',{class:'opt'},'OPTIONAL') : null,
        pv,
        el('div',{class:'ft'},
          el('b',{}, label,
            meta ? el('small',{}, meta.name+(meta.size? ' · '+Math.max(1,Math.round(meta.size/1024))+' KB':'')) : el('small',{}, optional?'If available':'Needed for range of motion'),
            meta && meta.hasName ? el('span',{class:'tag'},'Name in file — removed on upload') : null),
          meta ? el('button',{class:'x',type:'button','aria-label':'Remove '+label, onclick:()=>{
            const ff=INTAKE_FILES.get(meta.id); if(ff&&ff.url) URL.revokeObjectURL(ff.url); INTAKE_FILES.delete(meta.id);
            intake.images=intake.images.filter(x=>x.id!==meta.id); intakeSave(); draw(); }},'✕') : null));
    };
    const add = (slot,label) => pickFile('image/*,.dcm,application/dicom', slot==='other', async fs=>{
      for(const f of fs) await ikAddImage(f, slot, label);
      toast(fs.length>1? `${fs.length} images added` : label+' added'); draw();
    });
    const slots = IK_SLOTS[region].flatMap(([k,label,opt])=>{
      if(k==='other'){
        const others = tpImgs.filter(x=>x.slot==='other');
        return [...others.map(m=>tile('other','Other',true,m)), tile('other', others.length?'Add another':'Other', true, null)];
      }
      return [tile(k,label,!!opt,tpImgs.find(x=>x.slot===k))];
    });
    const otherTps = IK_TIMEPOINTS.filter(t=>t!==intake.timepoint && intake.images.some(x=>x.timepoint===t));

    return el('div',{},
      el('div',{class:'card'},
        el('h3',{},'Films for this visit'),
        el('p',{class:'lead'},'Take a photo of each view, or choose the DICOM or image files. Flexion and extension films let the registry measure segmental motion.'),
        intake.region ? null : seg('Spine region','region',['Cervical','Lumbar'],{after:()=>draw()}),
        seg('Time point','timepoint',IK_TIMEPOINTS,{after:()=>draw()}),
        el('div',{class:'g2'}, field('Date the films were taken','studyDate',{type:'date'}), el('div',{})),
        otherTps.length? el('div',{class:'hint',style:'font-size:13px;margin-top:-6px'}, 'Also attached: '+otherTps.map(t=>`${t} (${intake.images.filter(x=>x.timepoint===t).length})`).join(', ')) : null),
      el('div',{class:'slots'}, slots),
      el('div',{class:'banner',style:'margin-top:16px'}, el('span',{html:ICON.info}),
        el('div',{}, el('b',{},'Photos of a monitor or film: '), 'keep the patient\'s name and the date stamp out of the frame where you can. DICOM files are stripped of identifiers when they reach the registry server. ',
          el('span',{style:'color:var(--muted)'},'In this demo, images stay in this browser tab and are not uploaded.'))));
  }

  /* ---------------- step 4: review ---------------- */
  function stepReview(){
    const miss = intakeMissing(intake);
    const autoKeys = Object.keys(intake.auto).filter(k=>k!=='studyDate');
    let confirmed = !autoKeys.length;
    const sendBtn = el('button',{class:'btn',type:'button',onclick:send}, 'Send to surgeon’s queue');
    const paintSend = () => { sendBtn.disabled = !!miss.length || !confirmed; };
    const row = (label, val, key) => [el('dt',{},label),
      el('dd',{class:(val? '' : (reqSet.has(key)? 'miss':''))+'', style: key && intake.auto[key]? 'color:var(--s3)' : null},
        val || (reqSet.has(key)? 'Missing' : '—'))];
    const age = ageFromDob(intake.dob);
    const h = parseFloat(intake.heightCm), w = parseFloat(intake.weightKg);
    const hTxt = h? `${Math.floor(Math.round(h/2.54)/12)}′ ${Math.round(h/2.54)%12}″ (${Math.round(h)} cm)` : '';
    const wTxt = w? `${Math.round(w/0.45359237)} lb (${w.toFixed(1)} kg)` : '';
    const byTp = IK_TIMEPOINTS.map(t=>[t, intake.images.filter(x=>x.timepoint===t)]).filter(x=>x[1].length);
    const dups = findDuplicates({name:intake.name, dob:intake.dob});

    function send(){
      if(miss.length || !confirmed) return;
      const item = JSON.parse(JSON.stringify(intake));
      item.sent = new Date().toISOString(); item.by = currentUser? currentUser.name : '';
      item.autoFields = Object.keys(item.auto); delete item.auto;
      const q = intakeQueue(); q.push(item); intakeQueueSet(q);
      intakeSent = {id:item.id, name:item.name};
      intake = newIntake(); intakeStep = 0; intakeDocText=''; intakeReadText=''; intakeFillMsg=null;
      try{ localStorage.removeItem(INTAKE_CUR_KEY); }catch(e){}
      buildNav(); draw(); try{ window.scrollTo({top:0,behavior:'instant'}); }catch(e){}
    }

    const confirmBox = autoKeys.length ? el('label',{class:'banner',style:'cursor:pointer;margin-top:14px;align-items:center;font-size:14.5px'},
      el('input',{type:'checkbox',style:'width:24px;height:24px;flex:0 0 24px',onchange:e=>{ confirmed=e.target.checked; paintSend(); }}),
      el('span',{}, el('b',{},`${autoKeys.length} field${autoKeys.length===1?' was':'s were'} read from a document. `), 'I have checked them against the document (shown in blue).')) : null;
    paintSend();

    return el('div',{},
      dups.length ? el('div',{class:'banner crit',style:'margin-bottom:14px'}, el('span',{html:ICON.alert}),
        el('div',{}, el('b',{},'Possible duplicate: '), dups.slice(0,3).map(c=>`${lastFirst(c.name)} (${c.id})`).join(', '))) : null,
      el('div',{class:'card'},
        el('h3',{},'Check and send'),
        el('p',{class:'lead'},'The surgeon gets this patient in their queue, with these details and films already filled in. They add the operative record.'),
        el('dl',{class:'ikrev'},
          row('Name', intake.name, 'name'),
          row('Date of birth', intake.dob? `${intake.dob}${age!=null?' ('+age+' years)':''}` : '', 'dob'),
          row('Sex at birth', intake.sexAtBirth, 'sexAtBirth'),
          row('Chart ID', intake.mrn, 'mrn'),
          row('Mobile phone', intake.phone ? intake.phone + (intake.textOk==='Yes'?' · OK to text':' · no texts') : '', 'phone'),
          row('Email', intake.email, 'email'),
          row('Language', intake.language, 'language'),
          row('Height / weight', [hTxt,wTxt].filter(Boolean).join(' · '), 'heightCm'),
          row('Region', intake.region, 'region'),
          row('Surgeon', intake.doctorInCharge, 'doctorInCharge'),
          row('Reason for visit', intake.dx, 'dx'),
          row('Insurance', intake.payer, 'payer'),
          row('Operation', Object.entries((intake.surgery||{}).levels||{}).map(([l,L])=>`${l} ${TX[L.tx].short}${L.device?' ('+L.device+')':''}`).join(', ')
            + ((intake.surgery||{}).date? ' · '+intake.surgery.date : ''), 'surgery'),
          row('Tobacco / alcohol', [intake.tobaccoStatus && 'Tobacco: '+intake.tobaccoStatus+(intake.tobaccoPackYears?' ('+intake.tobaccoPackYears+' pack-yr)':''), intake.alcoholStatus && 'Alcohol: '+intake.alcoholStatus].filter(Boolean).join(' · '), 'tobaccoStatus'),
          row('Conditions', (intake.comorbidities||[]).join(', '), 'comorbidities'),
          row('Medications', (intake.meds||[]).join(', '), 'meds'),
          row('Images', byTp.length? byTp.map(([t,a])=>`${t}: ${a.map(x=>x.label).join(', ')}`).join(' · ') : '', 'images')),
        miss.length ? el('div',{class:'banner crit',style:'margin-top:14px;align-items:center'}, el('span',{html:ICON.alert}),
          el('div',{style:'flex:1'}, el('b',{},'Still needed: '), miss.map(x=>x[1]).join(', ')),
          el('button',{class:'btn sm',type:'button',onclick:()=>goStep(1)},'Fill in')) : null,
        confirmBox,
        el('div',{class:'row',style:'margin-top:18px'}, sendBtn,
          el('button',{class:'btn sec',type:'button',onclick:e=>ikTwoTap(e.currentTarget,()=>{ intake=newIntake(); intakeStep=0; intakeDocText=''; intakeReadText=''; intakeFillMsg=null; intakeSave(); draw(); },'Tap again to clear')},'Start over'))),
      queueCard());
  }

  function queueCard(){
    const q = intakeVisibleQueue();
    if(!q.length) return null;
    return el('div',{class:'card'},
      el('h3',{},`Waiting for the operative record (${q.length})`),
      el('p',{class:'lead'},'Sent from intake. The surgeon or coordinator opens each one in Enroll case.'),
      q.slice().reverse().map(it=>el('div',{class:'ikq'},
        el('div',{class:'who'}, el('b',{}, it.name? lastFirst(it.name) : 'Unnamed'),
          el('small',{}, [it.dob, it.region, it.doctorInCharge, `${(it.images||[]).length} image${(it.images||[]).length===1?'':'s'}`,
            'sent '+new Date(it.sent||it.created).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})].filter(Boolean).join(' · '))),
        el('button',{class:'btn sm',type:'button',onclick:()=>intakeStartEnroll(it.id)},'Open in Enroll case'),
        el('button',{class:'btn sec sm',type:'button','aria-label':'Remove from queue',onclick:e=>ikTwoTap(e.currentTarget,()=>{ intakeQueueRemove(it.id); buildNav(); draw(); },'Remove?')},'✕'))));
  }

  function draw(){
    wrap.innerHTML='';
    const focusBtn = el('button',{class:'btn sec sm',type:'button',onclick:()=>{ document.body.classList.toggle('ikfocus'); draw(); }},
      document.body.classList.contains('ikfocus')? 'Show menu' : 'Full screen');
    wrap.append(el('div',{class:'row',style:'margin:2px 0 14px'},
      el('div',{class:'hint',style:'flex:1;min-width:0;font-size:13.5px;margin:0'},'Use whatever record you have. The registry reads it and you only tap to confirm.'),
      focusBtn));

    if(intakeSent){
      ikAppend(wrap, el('div',{class:'card ikdone'},
        el('div',{class:'big',html:ICON.check}),
        el('h3',{},`${intakeSent.name||'The patient'} is in the surgeon’s queue`),
        el('p',{class:'lead',style:'max-width:520px;margin:8px auto 20px'},'Their details and films will be waiting when the surgeon opens Enroll case.'),
        el('div',{class:'row',style:'justify-content:center'},
          el('button',{class:'btn',type:'button',onclick:()=>{ intakeSent=null; intakeStep=0; draw(); }},'Start the next patient'),
          el('button',{class:'btn sec',type:'button',onclick:()=>{ const id=intakeSent.id; intakeSent=null; intakeStartEnroll(id); }},'Open in Enroll case'))),
        queueCard());
      return;
    }

    const missN = intakeMissing(intake).length;
    wrap.append(el('div',{class:'iksteps'}, STEPS.map(([n,t],i)=>el('button',{type:'button',
      class: (i===1 && !missN) || (i===2 && intake.images.length) || (i===0 && intake.docs.length) ? 'done' : '',
      'aria-current':String(i===intakeStep), onclick:()=>goStep(i)}, el('b',{},n), t))));
    wrap.append([stepDoc,stepPatient,stepImages,stepReview][intakeStep]());
    drawBar(); wrap.append(bar);
  }

  draw();
  return wrap;
}

