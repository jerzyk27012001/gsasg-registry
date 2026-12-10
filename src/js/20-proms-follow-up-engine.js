/* ====================== PROMS / FOLLOW-UP ENGINE ====================== */
let promTab = 'due';
function renderProms(){
  const DAY = 864e5;
  const tps = TIMEPOINTS.filter(t=>t.k!=='pre');
  const at = (c,days) => new Date(c.date.getTime() + days*DAY);
  const win = k => DUE_WINDOW[k]||60;
  const rel = n => n===0? 'today' : n>0? `in ${n} day${n===1?'':'s'}` : `${-n} day${n===-1?'':'s'} ago`;
  const who = c => el('div',{}, el('div',{style:'font-weight:600'}, lastFirst(c.name)),
    el('div',{class:'hint',style:'margin:0;font-size:12px'}, `${c.id} · ${c.region} · ${c.surgeon}`));
  const contact = c => [c.phone? 'SMS' : null, c.email? 'Email' : null].filter(Boolean).join(' + ') || 'Phone call';

  const due = dueNow().map(q=>({...q, closes: q.tp.days + win(q.tp.k) - q.c.daysSince}))
    .sort((a,b)=>a.closes-b.closes);
  const soon = [];
  const missed = [];
  for(const c of CASES) for(const tp of tps){
    const s = fuStatus(c,tp.k);
    if(s==='future' && tp.days - c.daysSince <= 30) soon.push({c,tp,opens:tp.days - c.daysSince});
    if(s==='missed') missed.push({c,tp,closed:c.daysSince - tp.days - win(tp.k)});
  }
  soon.sort((a,b)=>a.opens-b.opens);
  missed.sort((a,b)=>a.closed-b.closed);

  const tabs = [['due','Due now',due.length],['soon','Next 30 days',soon.length],['missed','Missed',missed.length],['all','All patients',CASES.length]];
  const body = el('div',{});
  const tabBar = el('div',{class:'ptabs',role:'tablist'});
  const sendBtn = (c,tp,label) => { const r=outreachGet(c,tp.k);
    return el('button',{class:'btn sec sm',type:'button',
      onclick:e=>{ e.stopPropagation(); const x=outreachSend(c,tp.k); toast(x.reminders? `Reminder sent to ${lastFirst(c.name)} (simulated)` : `Link sent to ${lastFirst(c.name)} by ${x.channel} (simulated)`); draw(); }},
      label || (r && r.sentAt? 'Send reminder' : 'Send link')); };
  const asPatient = (c,tp) => el('button',{class:'btn sec sm',type:'button',title:'Open the questionnaire the patient sees',
    onclick:e=>{ e.stopPropagation(); surveyOpen(c,tp.k); }},'Patient view');

  function draw(){
    tabBar.innerHTML='';
    tabs.forEach(([k,t,n])=>tabBar.append(el('button',{type:'button',role:'tab','aria-selected':String(promTab===k),
      onclick:()=>{ promTab=k; draw(); }}, t, el('span',{class:'ptabn'}, String(n)))));
    body.innerHTML='';
    if(promTab==='due') body.append(
      el('p',{class:'hint ptabnote'},'Questionnaires that can be collected now. Soonest to close first.'),
      tableEl([{label:'Patient',key:'p'},{label:'Visit',key:'t'},{label:'Window closes',key:'w'},{label:'Link',key:'m'},{label:'',key:'a'}],
        due.map(q=>({p:who(q.c), t:TP[q.tp.k].label,
          w: el('span',{class: q.closes<=7? 'pclose':''}, `${dateStr(at(q.c,q.tp.days+win(q.tp.k)))} · ${rel(q.closes)}`),
          m: el('span',{class:'olab'}, outreachLabel(q.c,q.tp.k)),
          a: el('div',{class:'row',style:'gap:6px;justify-content:flex-end;flex-wrap:nowrap'}, sendBtn(q.c,q.tp), asPatient(q.c,q.tp),
               el('button',{class:'btn sm',type:'button',onclick:e=>{ e.stopPropagation(); openCase(q.c.id); caseHub={tile:'visits',sub:'prom'}; go('case'); }},'Enter scores')),
          __click:()=>openCase(q.c.id)})), {empty:'Nothing due right now.'}));
    if(promTab==='soon') body.append(
      el('p',{class:'hint ptabnote'},'Visits whose window opens in the next 30 days. Links go out automatically on the day it opens.'),
      tableEl([{label:'Patient',key:'p'},{label:'Visit',key:'t'},{label:'Window opens',key:'w'},{label:'Send by',key:'m'}],
        soon.map(q=>({p:who(q.c), t:TP[q.tp.k].label, w:`${dateStr(at(q.c,q.tp.days))} · ${rel(q.opens)}`, m:contact(q.c),
          __click:()=>openCase(q.c.id)})), {empty:'Nothing opens in the next 30 days.'}));
    if(promTab==='missed') body.append(
      el('p',{class:'hint ptabnote'},'The window closed before scores came in. These stay in the record as missed. A late questionnaire can still be sent and is stored as out of window.'),
      tableEl([{label:'Patient',key:'p'},{label:'Visit',key:'t'},{label:'Window closed',key:'w'},{label:'',key:'a'}],
        missed.slice(0,60).map(q=>({p:who(q.c), t:TP[q.tp.k].label, w:`${dateStr(at(q.c,q.tp.days+win(q.tp.k)))} · ${rel(-q.closed)}`,
          a: el('div',{style:'text-align:right'}, sendBtn(q.c,q.tp,'Send late')), __click:()=>openCase(q.c.id)})), {empty:'No missed visits.'}),
      missed.length>60? el('p',{class:'hint'},`Showing the 60 most recent of ${missed.length}.`) : null);
    if(promTab==='all') body.append(
      el('p',{class:'hint ptabnote'},'Where each patient stands. Open a row for the full questionnaire history.'),
      tableEl([{label:'Patient',key:'p'},{label:'Surgery',key:'s',mono:true},{label:'Collected',key:'n'},{label:'Last collected',key:'l'},{label:'Next visit',key:'x'}],
        CASES.slice().sort((a,b)=>lastFirst(a.name).localeCompare(lastFirst(b.name))).map(c=>{
          const past = tps.filter(t=>t.days<=c.daysSince);
          const got = past.filter(t=>c.proms[t.k]);
          const lp = latestProm(c);
          const nx = tps.find(t=>t.days>c.daysSince) || null;
          const dueT = tps.find(t=>fuStatus(c,t.k)==='due');
          return {p:who(c), s:dateStr(c.date), n:`${got.length} of ${past.length}`,
            l: lp? TP[lp.k].label : '—',
            x: dueT? el('span',{class:'pclose'}, `${TP[dueT.k].label} — due now`) : nx? `${TP[nx.k].label} · ${dateStr(at(c,nx.days))}` : 'Follow-up complete',
            __click:()=>openCase(c.id)};
        })));
  }
  draw();

  const rates = tps.map(t=>({t, r:fuRate(t.k)})).filter(x=>x.r.d>0);
  const instruments = [
    ['ODI 2.1a','Lumbar function','Pre-op to 10 yr'],
    ['NDI','Cervical function','Pre-op to 10 yr'],
    ['NRS back / neck','Axial pain 0–10','Pre-op to 10 yr'],
    ['NRS leg / arm','Limb pain 0–10','Pre-op to 10 yr'],
    ['EQ-5D-5L','Health utility','Pre-op to 10 yr'],
    ['PROMIS-10 Global','General health','Pre-op, 1 yr, 5 yr'],
    ['Return to work','Occupation','6 mo to 10 yr'],
    ['Satisfaction / would repeat','Experience','1 yr to 10 yr'],
  ];

  return el('div',{},
    el('div',{class:'card',style:'padding:0;overflow:hidden'}, el('div',{style:'padding:14px 18px 0'}, tabBar), el('div',{style:'padding:4px 18px 16px'}, body)),
    el('div',{class:'mt'}, outreachCard(due)),
    el('div',{class:'grid g21 mt'},
      card('Collection rate by visit','Patients past each visit who returned questionnaires. Target is 80% at every visit.',
        tableEl([{label:'Visit',key:'t'},{label:'Eligible',key:'d',num:true,mono:true},{label:'Collected',key:'n',num:true,mono:true},{label:'Rate',key:'r',num:true,mono:true}],
          rates.map(({t,r})=>({t:t.label, d:String(r.d), n:String(r.n),
            r: el('span',{class: r.rate<70? 'pclose' : ''}, fmt(r.rate,0)+'%')})))),
      card('Questionnaires','The same set as the American Spine Registry where possible, so results stay comparable.',
        tableEl([{label:'Instrument',key:'i'},{label:'Measures',key:'d'},{label:'When',key:'s'}],
          instruments.map(([i,d,s])=>({i:el('strong',{},i),d,s:el('span',{style:'white-space:nowrap'},s)}))))));
}

