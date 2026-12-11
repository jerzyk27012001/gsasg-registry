/* ===================== ePRO PORTAL ===================== */
const LADDER = [
  ['Day 0','Email','Secure link, no login. Opens straight to the first question.', 46],
  ['Day 3','SMS','One line, one link. The single highest-yield step.', 22],
  ['Day 7','Email reminder','Different subject line; shows progress if partially done.', 9],
  ['Day 14','Coordinator call','Completes by phone and logs mode as telephone.', 11],
  ['Day 21','Postal / portal','Last resort before the window closes.', 4],
];
let eproStep=0, eproAns={};
function renderEpro(){
  const items=[
    {k:'pain', title:'Pain intensity',
     q:'Please pick the one statement that best describes your pain today.',
     opts:['I have no pain at the moment','The pain is very mild at the moment',
           'The pain is moderate at the moment','The pain is fairly severe at the moment',
           'The pain is very severe at the moment','The pain is the worst imaginable at the moment']},
    {k:'lifting', title:'Lifting',
     q:'Which statement fits you best?',
     opts:['I can lift heavy weights without extra pain','I can lift heavy weights but it gives extra pain',
           'Pain prevents me lifting heavy weights off the floor','Pain prevents me lifting heavy weights, but I can manage light to medium weights',
           'I can lift only very light weights','I cannot lift or carry anything']},
    {k:'nrs', title:'Pain right now', q:'0 is no pain, 10 is the worst you can imagine.', nrs:true},
    {k:'outside', title:'Care somewhere else', multi:true,
     q:'Since your last check-in, have you had any of these anywhere other than your surgeon’s office? Tap all that apply.',
     opts:['Emergency room visit','Overnight hospital stay','Another spine surgery','Spine injection','None of these']},
  ];
  const item=items[Math.min(eproStep,items.length-1)];
  const pct0=Math.round(100*(eproStep)/items.length);
  const afterFirst = LADDER.slice(1).reduce((a,s)=>a+s[3],0);

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'Patients answer their follow-up questionnaires here, on their own phone or computer, at every timepoint from 3 months to 10 years. This screen shows what the patient receives, and the reminder sequence that follows if they have not answered.')),

    el('div',{class:'grid',style:'grid-template-columns:320px 1fr;gap:26px;align-items:start'},
      el('div',{},
        el('div',{class:'phone'},
          el('div',{class:'notch'}),
          el('div',{class:'pbody'},
            el('div',{class:'phead'},
              el('div',{class:'glyph',html:ICON.survey}),
              el('b',{},'GSASG Registry · 2-year check-in')),
            el('div',{class:'bar'}, el('i',{style:'width:'+Math.max(pct0,6)+'%'})),
            el('h5',{},item.title),
            el('div',{class:'q'},item.q),
            item.nrs
              ? el('div',{},
                  el('div',{class:'nrs'}, [0,1,2,3,4,5,6,7,8,9,10].slice(0,6).map(n=>
                    el('button',{type:'button','aria-pressed':String(eproAns[item.k]===n),
                      onclick:()=>{eproAns[item.k]=n;go('epro');}},String(n)))),
                  el('div',{class:'nrs'}, [6,7,8,9,10].map(n=>
                    el('button',{type:'button','aria-pressed':String(eproAns[item.k]===n),
                      onclick:()=>{eproAns[item.k]=n;go('epro');}},String(n)))))
              : item.multi
              ? el('div',{}, item.opts.map((o,i)=>{
                  const cur = eproAns[item.k]||[], none = item.opts.length-1, on = cur.includes(i);
                  return el('div',{class:'opt multi',role:'checkbox','aria-checked':String(on),
                    onclick:()=>{ let n = on? cur.filter(x=>x!==i) : (i===none? [none] : [...cur.filter(x=>x!==none), i]);
                      eproAns[item.k]=n; go('epro'); }},
                    el('i',{}), el('span',{},o)); }),
                  (eproAns[item.k]||[]).some(x=>x<item.opts.length-1)
                    ? el('div',{class:'q',style:'margin-top:8px;font-size:12px'},'Thank you. The research coordinator will call to ask where, so it can be added to your record.') : null)
              : el('div',{}, item.opts.map((o,i)=>
                  el('div',{class:'opt',role:'radio','aria-checked':String(eproAns[item.k]===i),
                    onclick:()=>{eproAns[item.k]=i;go('epro');}},
                    el('i',{}), el('span',{},o)))),
            el('div',{class:'pfoot'},
              el('button',{type:'button',onclick:()=>{eproStep=Math.max(0,eproStep-1);go('epro');}},'Back'),
              el('button',{class:'prim',type:'button',
                onclick:()=>{ if(eproStep<items.length-1){eproStep++;go('epro');}
                  else { toast('Submitted — coordinator queue updated'); eproStep=0; eproAns={}; go('epro'); } }},
                eproStep<items.length-1? 'Next':'Submit')))),
        el('div',{class:'hint',style:'margin-top:12px;width:300px'},
          'No login, no app. One tap from an SMS, three minutes, works on any phone. Every friction point costs capture at year five.')),

      el('div',{},
        card('Outreach ladder','Each step is tried only if the one before it did not land. Percentages are the share of eventual responses that arrive at that step.',
          el('div',{class:'ladder'},
            LADDER.map(([day,ch,desc,share])=>
              el('div',{class:'step'+(/call/i.test(ch)?' call':'')},
                el('b',{}, day+' — '+ch),
                el('p',{}, desc),
                el('div',{class:'hint',style:'margin-top:3px'}, share+'% of responses arrive here')))),
          el('div',{class:'banner',style:'margin-top:6px'},
            el('span',{html:ICON.info}),
            el('div',{html:`The ladder is the difference between a registry that holds <b>70% at five years</b> and one that reports 44% and has to apologize for it. ${afterFirst}% of eventual responses arrive only after the first email went unanswered — that is the entire argument for automating the chase.`}))),
        el('div',{style:'height:14px'}),
        card('What the coordinator sees',null,
          tableEl([{label:'Case',key:'c'},{label:'Timepoint',key:'t'},{label:'Step reached',key:'s'},{label:'Days past',key:'d',num:true,mono:true}],
            dueNow().slice(0,6).map((q,i)=>({
              c:q.c.id, t:TP[q.tp.k].label,
              s: LADDER[Math.min(i%LADDER.length,LADDER.length-1)][0]+' · '+LADDER[Math.min(i%LADDER.length,LADDER.length-1)][1],
              d:'+'+q.overdue})), {empty:'Queue clear'}))))
  );
}

