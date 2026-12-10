/* ============================ BULK IMPORT ============================
   A patient export from DrChrono (or any EHR) becomes a batch of patients in the
   Add patient queue. Columns are matched automatically and can be changed with a
   tap; each row is read by the same reader as a single record, checked for
   duplicates, and only the rows ticked are imported. */
const IMPORT_FIELDS = [
  ['', 'Ignore'], ['Patient', 'Full name'], ['__last', 'Last name'], ['__first', 'First name'], ['DOB', 'Date of birth'],
  ['Sex', 'Sex'], ['MRN', 'Chart ID / MRN'], ['Phone', 'Phone'], ['Email', 'Email'], ['Address', 'Address'],
  ['__city', 'City'], ['__state', 'State'], ['__zip', 'ZIP'], ['Insurance', 'Insurance'], ['Race', 'Race'],
  ['Ethnicity', 'Ethnicity'], ['Height', 'Height'], ['Weight', 'Weight'], ['Diagnosis', 'Diagnosis'],
  ['Referred by', 'Referring physician'], ['__surgeon', 'Surgeon'], ['Date of surgery', 'Date of surgery'],
  ['__proc', 'Procedure / op note text'], ['__note', 'Other clinical text'],
];
const IMPORT_GUESS = [
  [/^(patient\s*)?(full\s*)?name$|^patient$/i,'Patient'], [/last/i,'__last'], [/first|given/i,'__first'],
  [/dob|birth/i,'DOB'], [/^sex|gender/i,'Sex'], [/mrn|chart|record\s*(no|num|#)|patient\s*id/i,'MRN'],
  [/cell|mobile|phone/i,'Phone'], [/e-?mail/i,'Email'], [/^address|street/i,'Address'], [/^city$/i,'__city'],
  [/^state$/i,'__state'], [/zip|postal/i,'__zip'], [/insur|payer|carrier/i,'Insurance'], [/race/i,'Race'],
  [/ethnic/i,'Ethnicity'], [/height/i,'Height'], [/weight/i,'Weight'], [/diagnos|icd|complaint|reason/i,'Diagnosis'],
  [/referr/i,'Referred by'], [/surgeon|provider|physician|doctor/i,'__surgeon'],
  [/(surgery|procedure|operation|service)\s*date|^dos$/i,'Date of surgery'],
  [/procedure|cpt|operation|op\s*note|description/i,'__proc'], [/note|comment|history/i,'__note'],
];
/* CSV with quotes, embedded commas and line breaks; comma, semicolon or tab */
function csvParse(text){
  const s = String(text||'').replace(/^﻿/,'');
  const first = s.split(/\r?\n/)[0]||'';
  const delim = [',',';','\t'].map(dl=>[dl, first.split(dl).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){ if(ch==='"'){ if(s[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=ch; continue; }
    if(ch==='"'){ q=true; continue; }
    if(ch===delim){ row.push(cur.trim()); cur=''; continue; }
    if(ch==='\n' || ch==='\r'){ if(ch==='\r' && s[i+1]==='\n') i++; row.push(cur.trim()); cur=''; if(row.some(x=>x!=='')) rows.push(row); row=[]; continue; }
    cur+=ch;
  }
  row.push(cur.trim()); if(row.some(x=>x!=='')) rows.push(row);
  return rows;
}
function importGuess(header){ const hit = IMPORT_GUESS.find(([re])=>re.test(header)); return hit? hit[1] : ''; }
/* one row → a queue item, read by the same reader as a single record */
function importRow(cells, map, site){
  const L=[], T=[]; let first='', last='', city='', state='', zip='', surgeon='';
  map.forEach((f,i)=>{
    const v=(cells[i]||'').trim(); if(!v || !f) return;
    if(f==='__last') last=v; else if(f==='__first') first=v; else if(f==='__city') city=v; else if(f==='__state') state=v;
    else if(f==='__zip') zip=v; else if(f==='__surgeon') surgeon=v;
    else if(f==='__proc') T.push('Procedure performed: '+v.replace(/\.$/,'')+'.');
    else if(f==='__note') T.push(v.replace(/\.$/,'')+'.');
    else L.push(`${f}: ${v}`);
  });
  if(first||last) L.unshift(`Patient: ${last}, ${first}`);
  const addrIdx = L.findIndex(x=>x.startsWith('Address:'));
  if(addrIdx>=0 && (city||state||zip)) L[addrIdx] += ', '+[city,[state,zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const it = newIntake(); it.docs=[]; it.auto={};
  if(site) it.site = site;
  ikApply(ikParse(L.join('\n')+'\n'+T.join('\n')), it);
  if(surgeon){ const s = SURGEONS.find(x=>surgeon.toLowerCase().includes(x.split(' ').slice(-1)[0].toLowerCase())); if(s) it.doctorInCharge = s; }
  it.docs.push({name:'EHR export', at:new Date().toISOString()});
  return it;
}
const IMPORT_SAMPLE = `Chart ID,Last Name,First Name,Date of Birth,Gender,Cell Phone,Email,Address,City,State,Zip Code,Primary Insurance,Race,Ethnicity,Provider,Procedure Date,Procedure
NSG-310021,Alvarez,Rosa,1969-05-02,Female,(310) 555-0161,rosa.demo@example.com,14 Rose Ave,Venice,CA,90291,Medicare,White,Hispanic or Latino,Dr. A. Vokshoor,2026-11-12,"C5-C6 total disc replacement with Cervical disc A1"
NSG-310022,Kim,Daniel,1981-10-19,Male,(213) 555-0144,dkim.demo@example.com,"220 S Grand Ave, Apt 4",Los Angeles,CA,90012,Blue Shield PPO,Asian,Not Hispanic or Latino,Dr. A. Vokshoor,2026-11-19,"L4-L5 decompression with facet arthroplasty, Facet system H1"
NSG-310023,Okafor,Grace,1975-02-27,Female,(424) 555-0170,,9 Ocean Park Blvd,Santa Monica,CA,90405,Aetna,Black or African American,Not Hispanic or Latino,Dr. A. Vokshoor,2026-11-26,"C4-C5 disc arthroplasty (Cervical disc C1) and C5-C6 ACDF, hybrid"
NSG-310024,Brennan,Daniel,1971-07-22,Male,(310) 555-0147,dbrennan.demo@example.com,2210 Ocean Park Blvd,Santa Monica,CA,90405,Blue Shield PPO,White,Not Hispanic or Latino,Dr. A. Vokshoor,,
NSG-310025,Haddad,Leila,1988-08-08,Female,(818) 555-0102,leila.demo@example.com,51 Elm St,Burbank,CA,91502,Cigna,White,Not Hispanic or Latino,Dr. A. Vokshoor,2026-12-03,"L5-S1 total disc replacement, Lumbar disc C3"
NSG-310026,,,1990-01-01,,,,,,,,,,,,,`;

let importState = null;   /* {name, header, rows, map, pick} */
function renderImport(){
  const wrap = el('div',{class:'ik'});
  const load = (text, name) => {
    const rows = csvParse(text);
    if(rows.length<2){ toast('That file has no rows to import'); return; }
    const header = rows[0], data = rows.slice(1);
    importState = {name, header, rows:data, map:header.map(importGuess), pick:data.map(()=>true)};
    draw();
  };
  const pickFile = () => { const inp=el('input',{type:'file',accept:'.csv,.tsv,.txt,text/csv',style:'display:none'});
    inp.addEventListener('change',async()=>{ const f=inp.files&&inp.files[0]; inp.remove(); if(f) load(await ikReadText(f), f.name); });
    document.body.append(inp); inp.click(); };

  function draw(){
    wrap.innerHTML='';
    if(!importState){
      ikAppend(wrap, el('div',{class:'card'},
        el('h3',{},'Import patients from an EHR export'),
        el('p',{class:'lead'},'Upload a CSV exported from DrChrono or any other system: a patient list, a surgery schedule or a past cohort. The registry matches the columns, reads each row, flags duplicates and adds the rows you choose to the Add patient queue, where the surgeon confirms each operation.'),
        el('div',{class:'drop',role:'button',tabindex:'0',onclick:pickFile},
          el('span',{html:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15v3.5A1.5 1.5 0 005.5 20h13a1.5 1.5 0 001.5-1.5V15"/></svg>'}),
          el('b',{},'Choose a CSV file'), el('span',{},'Comma, semicolon or tab separated, first row = column names')),
        el('div',{class:'capdemo',style:'margin-top:14px'}, el('span',{class:'hint',style:'margin:0'},'Demo:'),
          el('button',{class:'btn sec sm',type:'button',onclick:()=>load(IMPORT_SAMPLE,'Sample DrChrono export (synthetic)')},'Try a sample DrChrono export'))));
      return;
    }
    const st = importState;
    const items = st.rows.map(r=>importRow(r, st.map, isINI()? null : currentUser.scope));
    const statusOf = (it,i) => {
      const miss = intakeMissing(it).map(x=>x[1]);
      const dupReg = it.name && it.dob ? findDuplicates({name:it.name, dob:it.dob}) : [];
      const dupFile = items.findIndex((o,j)=>j<i && o.name && o.name===it.name && o.dob===it.dob)>=0;
      const nk = n => { const v=String(n||'').toLowerCase().replace(/[^a-z, ]/g,'').trim(); if(v.includes(',')){ const [l,f]=v.split(',').map(x=>x.trim()); return l+','+(f.split(/\s+/)[0]||''); } const w=v.split(/\s+/); return w.length>1 ? w[w.length-1]+','+w[0] : v; };
      const dupQueue = intakeQueue().some(q=>nk(q.name)===nk(it.name) && q.dob===it.dob);
      if(!it.name) return {k:'skip', t:'No patient name — cannot import'};
      if(dupReg.length) return {k:'dup', t:'Already in the registry ('+dupReg[0].id+')'};
      if(dupQueue) return {k:'dup', t:'Already waiting in Add patient'};
      if(dupFile) return {k:'dup', t:'Repeated in this file'};
      if(miss.length) return {k:'warn', t:'Missing: '+miss.join(', ')};
      return {k:'ok', t: Object.keys(it.surgery.levels).length? 'Ready, operation read' : 'Ready'};
    };
    const stats = items.map(statusOf);
    stats.forEach((s,i)=>{ if(s.k==='dup'||s.k==='skip') st.pick[i]=false; });
    const n = st.pick.filter(Boolean).length;

    ikAppend(wrap,
      el('div',{class:'row',style:'margin-bottom:12px'},
        el('button',{class:'btn sec sm',type:'button',onclick:()=>{ importState=null; draw(); }},'← Another file'),
        el('div',{style:'flex:1'}, el('b',{}, st.name), el('span',{class:'hint',style:'margin:0 0 0 8px'}, `${st.rows.length} rows`))),
      el('div',{class:'card'},
        el('h3',{},'Columns'),
        el('p',{class:'lead'},'Matched automatically. Change any that are wrong.'),
        el('div',{class:'impmap'}, st.header.map((h,i)=>el('label',{class:'f'}, el('span',{}, h || '(no name)'),
          el('select',{class:'inp',onchange:e=>{ st.map[i]=e.target.value; draw(); }},
            IMPORT_FIELDS.map(([v,t])=>el('option',{value:v,selected:st.map[i]===v?'selected':null}, t))))))),
      el('div',{class:'card'},
        el('h3',{},'Rows'),
        el('div',{class:'tblwrap'}, el('table',{class:'tbl'},
          el('thead',{}, el('tr',{}, el('th',{},''), el('th',{},'Patient'), el('th',{},'Date of birth'), el('th',{},'Region'), el('th',{},'Operation'), el('th',{},'Status'))),
          el('tbody',{}, items.map((it,i)=>el('tr',{},
            el('td',{}, el('input',{type:'checkbox',checked:st.pick[i]?'checked':null,disabled:(stats[i].k==='dup'||stats[i].k==='skip')?'disabled':null,
              style:'width:20px;height:20px',onchange:e=>{ st.pick[i]=e.target.checked; draw(); }})),
            el('td',{}, el('b',{}, it.name? lastFirst(it.name) : '—'), it.mrn? el('div',{class:'hint',style:'margin:0'}, it.mrn) : null),
            el('td',{}, it.dob||'—'), el('td',{}, it.region||'—'),
            el('td',{style:'max-width:280px'}, Object.entries(it.surgery.levels).map(([l,L])=>`${l} ${TX[L.tx].short}${L.device?' ('+L.device+')':''}`).join(', ') || '—',
              it.surgery.date? el('div',{class:'hint',style:'margin:0'}, it.surgery.date) : null),
            el('td',{}, el('span',{class:'imps '+stats[i].k}, stats[i].t)))))))),
      el('div',{class:'ikbar'}, el('div',{class:'in'},
        el('div',{class:'msg'}, `${n} of ${st.rows.length} rows selected. Each goes to the Add patient queue; the surgeon confirms the operation.`),
        el('button',{class:'btn',type:'button',disabled:n? null : 'disabled',onclick:()=>{
          const q = intakeQueue(); let k=0;
          items.forEach((it,i)=>{ if(!st.pick[i]) return; it.autoFields = Object.keys(it.auto||{}); delete it.auto; it.sent=new Date().toISOString();
            it.by = currentUser? currentUser.name : ''; it.id='IN-'+Date.now().toString(36).toUpperCase()+'-'+i; q.push(it); k++; });
          intakeQueueSet(q); importState=null; buildNav();
          toast(`${k} patient${k===1?'':'s'} imported`); go('cases');
        }}, `Import ${n} patient${n===1?'':'s'}`))));
  }
  draw();
  return wrap;
}

