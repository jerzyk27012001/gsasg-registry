/* ============================ QUESTIONNAIRES BY TEXT ============================
   Each follow-up window opens → a text (and email) with a one-time link goes out;
   reminders on day 3 and day 7; on day 14 the coordinator gets a phone-call task.
   The patient answers on their phone, no login; scores land on the case. A "yes"
   to "another operation?" raises a records request for the coordinator.
   Sending is simulated in this demo. */
const OUTREACH_KEY = 'gsasg_outreach_v1';
const OUTREACH_LADDER = [[0,'Text and email with the link'],[3,'Reminder text'],[7,'Second reminder (text and email)'],[14,'Coordinator phone call']];
const SMS_TEXT = {
  English: (first, tp, site) => `Hi ${first}, it's ${site}. Your ${tp} check-in after spine surgery is ready (5 min): [link]. Reply STOP to opt out.`,
  Spanish: (first, tp, site) => `Hola ${first}, le escribe ${site}. Su control de ${tp} tras la cirugía de columna está listo (5 min): [link]. Responda STOP para no recibir más.`,
};
const TP_ES = {'6 wk':'6 semanas','3 mo':'3 meses','6 mo':'6 meses','1 yr':'1 año','2 yr':'2 años','3 yr':'3 años','4 yr':'4 años','5 yr':'5 años','7 yr':'7 años','10 yr':'10 años'};
function outreachAll(){ try{ return JSON.parse(localStorage.getItem(OUTREACH_KEY)||'{}'); }catch(e){ return {}; } }
function outreachGet(c,k){ return outreachAll()[c.id+'|'+k] || null; }
function outreachSet(c,k,rec){ const a=outreachAll(); a[c.id+'|'+k]=rec; try{ localStorage.setItem(OUTREACH_KEY, JSON.stringify(a)); }catch(e){} }
function outreachSend(c,k){
  const r = outreachGet(c,k) || {sentAt:null, reminders:0, opened:false, completed:false, channel:''};
  const ch = [c.phone && (!c.contactPrefs || c.contactPrefs.textOk!==false)? 'text' : null, c.email? 'email' : null].filter(Boolean);
  if(!r.sentAt){ r.sentAt=new Date().toISOString(); r.channel = ch.join(' + ') || 'phone call'; }
  else r.reminders++;
  outreachSet(c,k,r); return r;
}
function outreachLabel(c,k){
  const r = outreachGet(c,k);
  if(!r || !r.sentAt) return 'Not sent';
  if(r.completed) return 'Completed';
  if(r.opened) return 'Opened, not finished';
  return r.reminders? `Reminder ${r.reminders} sent` : `Sent by ${r.channel}`;
}
/* Disability sections. Production uses the licensed ODI 2.1a / NDI wording; the
   demo shows section names with a plain 0–5 scale. */
const DIS_SECTIONS = {
  Lumbar:['Pain intensity','Personal care','Lifting','Walking','Sitting','Standing','Sleeping','Sex life','Social life','Travelling'],
  Cervical:['Pain intensity','Personal care','Lifting','Reading','Headaches','Concentration','Work','Driving','Sleeping','Recreation'],
};
const DIS_LEVELS = ['No problem','Very mild','Moderate','Fairly severe','Very severe','Worst possible'];
let surveyCtx = null;   /* {caseId, k, step, a:{}} */
function surveyOpen(c,k){
  const r = outreachGet(c,k) || outreachSend(c,k); r.opened = true; outreachSet(c,k,r);
  surveyCtx = {caseId:c.id, k, step:0, a:{dis:{}}, back:current};
  go('survey');
}
function surveySteps(c){
  const S = DIS_SECTIONS[c.region==='Lumbar'? 'Lumbar' : 'Cervical'];
  return [
    ...S.map((t,i)=>({kind:'dis', i, t})),
    {kind:'nrs', key:'axial', t: c.region==='Lumbar'? 'Back pain' : 'Neck pain', q:'How bad has your '+(c.region==='Lumbar'?'back':'neck')+' pain been over the last week?'},
    {kind:'nrs', key:'limb', t: c.region==='Lumbar'? 'Leg pain' : 'Arm pain', q:'How bad has your '+(c.region==='Lumbar'?'leg':'arm')+' pain been over the last week?'},
    {kind:'vas', t:'Your health today', q:'Move the slider: 100 is the best health you can imagine, 0 the worst.'},
    {kind:'pick', key:'again', t:'Your operation', q:'Knowing what you know now, would you have the same operation again?', opts:['Yes','Not sure','No']},
    {kind:'pick', key:'work', t:'Work', q:'Which describes you now?', opts:['Working, full duties','Working, lighter duties','Off work because of my spine','Retired or not working for other reasons']},
    {kind:'pick', key:'reop', t:'Another operation', q:'Since your last questionnaire, have you had another operation on your spine?', opts:['No','Yes']},
    {kind:'reop', t:'About that operation', q:'Where and when was it?'},
  ];
}
function surveyScore(c, a){
  const vals = Object.values(a.dis).filter(v=>v!=null);
  const primary = vals.length? Math.round(vals.reduce((x,y)=>x+y,0) / (5*vals.length) * 100) : null;
  return {primary, axial:a.axial??null, limb:a.limb??null, eq5d:null, eqVas:a.vas??null,
    satisfied: a.again==='Yes', repeat:a.again||null, workStatus:a.work||null, source:'Patient by text', answered:vals.length};
}
function surveyFinish(c){
  const k = surveyCtx.k, a = surveyCtx.a;
  c.proms[k] = {...surveyScore(c,a), at:new Date().toISOString().slice(0,10)};
  if(a.reop==='Yes'){
    c.outsideCare = c.outsideCare||[];
    c.outsideCare.push({tp:k, date:new Date().toISOString().slice(0,10), er:false, admitted:true, surgery:true, injection:false,
      where:a.reopWhere||'Not stated', details:'Spine operation reported by the patient ('+(a.reopWhen||'date not stated')+')', status:'To verify'});
    c.queries = c.queries||[];
    c.queries.push({id:'Q'+Math.floor(1000+Math.random()*9000), field:'Secondary surgery', section:'s_external',
      reason:`Patient reported another spine operation at the ${TP[k].label} questionnaire (${a.reopWhere||'place not stated'}, ${a.reopWhen||'date not stated'}). Obtain the operative record.`,
      raised:new Date().toISOString().slice(0,10), raisedBy:'Patient questionnaire', status:'Open', response:null});
  }
  logAudit(c,'Questionnaire received','PROM '+TP[k].label,'—','by text');
  const r = outreachGet(c,k)||{}; r.completed=true; r.completedAt=new Date().toISOString(); outreachSet(c,k,r);
  if(typeof liveFlush==='function' && LIVE) liveFlush();
}
function renderSurvey(){
  const c = surveyCtx && ALL_CASES.find(x=>x.id===surveyCtx.caseId);
  if(!c) return el('div',{class:'empty'},'This link has expired.');
  const steps = surveySteps(c).filter(s=>s.kind!=='reop' || surveyCtx.a.reop==='Yes');
  const st = surveyCtx; const a = st.a;
  const first = (c.name||'').split(' ')[0];
  const exit = el('button',{class:'svexit',type:'button',onclick:()=>{ const b=st.back||'proms'; surveyCtx=null; go(b); }},'Exit patient view (demo)');
  if(st.step>=steps.length){
    const sc = c.proms[st.k];
    const pre = c.proms.pre && c.proms.pre.primary;
    return el('div',{class:'sv'}, exit, el('div',{class:'svcard svdone'},
      el('div',{class:'big',html:ICON.check}),
      el('h2',{},`Thank you, ${first}`),
      el('p',{},'Your answers have been sent to your surgeon’s team. We will check in again at your next follow-up.'),
      pre!=null && sc && sc.primary!=null ? el('p',{class:'svscore'}, `Your disability score: ${pre} before surgery → ${sc.primary} now (lower is better).`) : null,
      a.reop==='Yes'? el('p',{class:'hint'},'You told us about another operation. Our coordinator will contact you for the records.') : null));
  }
  const s = steps[st.step];
  /* count again after each answer: a "yes" to another operation adds a question */
  const next = () => { st.step++; const total = surveySteps(c).filter(x=>x.kind!=='reop' || st.a.reop==='Yes').length;
    if(st.step>=total && !st.done){ st.done=true; surveyFinish(c); } go('survey'); window.scrollTo && window.scrollTo(0,0); };
  const back = st.step>0? el('button',{class:'svback',type:'button',onclick:()=>{ st.step--; go('survey'); }},'← Back') : el('span');
  let body;
  if(s.kind==='dis'){
    body = el('div',{class:'svopts'}, DIS_LEVELS.map((t,v)=>el('button',{type:'button','aria-pressed':String(a.dis[s.i]===v),onclick:()=>{ a.dis[s.i]=v; next(); }},
      el('b',{},String(v)), t)));
  } else if(s.kind==='nrs'){
    body = el('div',{class:'svnrs'}, [...Array(11).keys()].map(v=>el('button',{type:'button','aria-pressed':String(a[s.key]===v),onclick:()=>{ a[s.key]=v; next(); }}, String(v))),
      el('div',{class:'svends'}, el('span',{},'No pain'), el('span',{},'Worst imaginable')));
  } else if(s.kind==='vas'){
    const out = el('div',{class:'svvas'}, String(a.vas ?? 70));
    body = el('div',{}, out, el('input',{type:'range',min:'0',max:'100',value:String(a.vas ?? 70),class:'svrange',oninput:e=>{ a.vas=+e.target.value; out.textContent=e.target.value; }}),
      el('button',{class:'svnext',type:'button',onclick:()=>{ if(a.vas==null) a.vas=70; next(); }},'Next'));
  } else if(s.kind==='pick'){
    body = el('div',{class:'svopts'}, s.opts.map(o=>el('button',{type:'button','aria-pressed':String(a[s.key]===o),onclick:()=>{ a[s.key]=o; next(); }}, o)));
  } else {
    body = el('div',{},
      el('div',{class:'svlab'},'Where'), el('div',{class:'svopts svrow2'}, ['At the same hospital','At another hospital'].map(o=>el('button',{type:'button','aria-pressed':String(a.reopWhere===o),onclick:()=>{ a.reopWhere=o; go('survey'); }}, o))),
      el('div',{class:'svlab'},'When'), el('div',{class:'svopts svrow2'}, ['In the last 3 months','3 to 12 months ago','More than a year ago'].map(o=>el('button',{type:'button','aria-pressed':String(a.reopWhen===o),onclick:()=>{ a.reopWhen=o; go('survey'); }}, o))),
      el('button',{class:'svnext',type:'button',onclick:next},'Send my answers'));
  }
  const pct = Math.round(100*st.step/steps.length);
  return el('div',{class:'sv'}, exit,
    el('div',{class:'svtop'}, el('div',{class:'svorg'}, c.site), el('div',{class:'svprog'}, el('i',{style:`transform:scaleX(${pct/100})`})),
      el('div',{class:'svstep'}, `${TP[st.k].label} check-in · question ${st.step+1} of ${steps.length}`)),
    el('div',{class:'svcard'},
      s.kind==='dis'? el('div',{class:'svsec'}, `Section ${s.i+1} of 10`) : null,
      el('h2',{}, s.t),
      el('p',{}, s.kind==='dis'? `How much does your ${c.region==='Lumbar'?'back':'neck'} problem affect this today? 0 is no problem, 5 the worst.` : s.q),
      body,
      s.kind==='dis' && s.i===0? el('div',{class:'svnote'},'Demo wording. The registry uses the licensed '+(c.region==='Lumbar'?'ODI 2.1a':'NDI')+' questions.') : null,
      el('div',{class:'svfoot'}, back)));
}
/* coordinator's view of outreach, shown on the Follow-up screen */
function outreachCard(due){
  const site = (SITE_ROSTER[0]||{}).site || 'your surgeon’s office';
  return card('How follow-up runs itself','When a window opens, the patient gets a text and an email with a one-time link. Reminders follow; the coordinator only calls the few who do not answer. Sending is simulated in this demo; in production it runs through an SMS service covered by a HIPAA agreement.',
    el('div',{class:'grid g2',style:'gap:18px'},
      el('div',{},
        el('div',{style:'font-weight:600;margin-bottom:6px'},'Reminder steps'),
        el('ol',{class:'ladder'}, OUTREACH_LADDER.map(([d,t])=>el('li',{}, el('b',{}, d===0? 'Day 0' : 'Day '+d), ' — '+t))),
        el('div',{class:'row',style:'margin-top:12px'},
          el('button',{class:'btn sm',type:'button',onclick:()=>{ let n=0; due.forEach(q=>{ if(!outreachGet(q.c,q.tp.k)){ outreachSend(q.c,q.tp.k); n++; } }); toast(n? `${n} link${n===1?'':'s'} sent (simulated)` : 'All due patients already have a link'); go('proms'); }},'Send all due links'))),
      el('div',{},
        el('div',{style:'font-weight:600;margin-bottom:6px'},'First text'),
        el('div',{class:'smsb'}, SMS_TEXT.English('Maria','1-year',site)),
        el('div',{class:'smsb'}, SMS_TEXT.Spanish('María', TP_ES['1 yr'],site)),
        el('div',{class:'hint',style:'margin:6px 0 0'},'Consent to texts is recorded at Add patient. STOP replies end texts for that patient.'))));
}

