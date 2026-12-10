/* ===================== DATA QUALITY ===================== */
let qFilter='Open';
function renderQuality(){
  const qs=allQueries();
  const open=qs.filter(q=>q.status==='Open');
  const shown=qs.filter(q=>qFilter==='All'||q.status===qFilter);
  const aged=open.filter(q=>(Date.now()-new Date(q.raised))/864e5>30).length;
  const rules = [
    ['Segmental ROM','0–25°','Hard range. A value above 25° at a single subaxial level is almost always a measurement error.'],
    ['ODI / NDI','0–100','Hard range, integer.'],
    ['NRS','0–10','Hard range, half-point steps.'],
    ['EQ-5D-5L index','−0.59 to 1.00','Hard range; negative values are valid and often mistyped.'],
    ['Fused level ROM','Must equal 0','Cross-field. A level recorded as fused cannot carry motion.'],
    ['Timepoint window','Within the defined window','Soft warning; entry outside the window is accepted but flagged.'],
    ['Implant UDI','Must match GUDID pattern','Soft warning until live GUDID lookup is wired.'],
    ['Device implant date','Not before device approval','Cross-field against the implant library.'],
    ['Adverse event grade','Required when an AE is recorded','Completeness rule.'],
  ];
  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'Queries, audit trail and the validation rules that fire at the keyboard. Without this layer, data cleaning happens over email and nothing is reproducible — which is the difference between a registry and a spreadsheet.')),
    el('div',{class:'grid g4'},
      tile('Open queries', String(open.length), open.length? 'Across '+new Set(open.map(q=>q.case.site)).size+' sites':'Queue clear', open.length?'bad':'good'),
      tile('Open > 30 days', String(aged), 'Escalation threshold', aged?'bad':'good'),
      tile('Queries per case', (qs.length/CASES.length).toFixed(2), 'Registry-wide burden'),
      tile('Resolved', String(qs.length-open.length), 'With documented response')),
    (()=>{ const ov=outsideToVerify();
      return el('div',{class:'mt'}, card('Care elsewhere to verify',
        'Patients report ER visits, hospital stays, injections and surgery done somewhere else. Each report is checked against records, and confirmed spine surgery counts toward secondary surgery.',
        tableEl([{label:'Reported',key:'d',mono:true},{label:'Case',key:'c'},{label:'What',key:'w'},{label:'Where',key:'p'},{label:'',key:'a'}],
          ov.slice(0,12).map(({c,o})=>({d:o.date, c:el('strong',{},c.id),
            w:[o.er&&'ER visit',o.admitted&&'Hospital stay',o.surgery&&'Spine surgery',o.injection&&'Injection'].filter(Boolean).join(', '),
            p:o.where||'—', a:el('button',{class:'btn sm',type:'button',onclick:e=>{e.stopPropagation(); verifyOutside(c,o);}},'Verify'),
            __click:()=>openCase(c.id)})), {empty:'Nothing waiting for verification'}),
        ov.length>12? el('div',{class:'hint',style:'margin-top:8px'},`${ov.length-12} more`) : null)); })(),
    el('div',{class:'mt'},
      card('Query queue','Each query names the field, the reason, and routes to the record that answers it.',
        el('div',{class:'row',style:'margin-bottom:11px'},
          el('div',{class:'chips'}, ['Open','Resolved','All'].map(x=>
            el('button',{class:'chip',type:'button','aria-pressed':String(qFilter===x),
              onclick:()=>{qFilter=x;go('quality');}},x)))),
        tableEl([{label:'ID',key:'id',mono:true},{label:'Case',key:'c'},{label:'Site',key:'s'},
                 {label:'Field',key:'f'},{label:'Reason',key:'r'},{label:'Raised',key:'d',mono:true},
                 {label:'Status',key:'st'},{label:'',key:'a'}],
          shown.slice(0,40).map(q=>({
            id:q.id, c:q.case.id, s:q.case.site.split('—')[0].trim(), f:el('strong',{},q.field),
            r:q.reason, d:q.raised,
            st: q.status==='Open'? el('span',{class:'st warn',html:ICON.clock+'<span>Open</span>'})
                                 : el('span',{class:'st good',html:ICON.check+'<span>Resolved</span>'}),
            a: q.status==='Open'
              ? el('button',{class:'btn sec sm',type:'button',onclick:ev=>{ev.stopPropagation();
                  q.status='Resolved'; q.response='Resolved from source document';
                  logAudit(q.case,'Query resolved',q.field,'Open','Resolved');
                  toast('Query '+q.id+' resolved'); go('quality');}},'Resolve')
              : el('span',{class:'hint',style:'margin:0'}, q.response||''),
            __click:()=>openCase(q.case.id)
          })), {empty:'No queries in this view'}))),
    el('div',{class:'mt'},
      card('Validation rules','These fire while the coordinator types, not three months later in a data-cleaning pass.',
        tableEl([{label:'Field',key:'f'},{label:'Rule',key:'r',mono:true},{label:'Behavior',key:'b'}],
          rules.map(([f,r,b])=>({f:el('strong',{},f), r, b:el('span',{class:'hint',style:'margin:0'},b)}))))),
    el('div',{class:'mt'},
      card('Audit trail','Every change is attributable, timestamped and reversible — the 21 CFR Part 11 requirement, built in rather than retrofitted.',
        tableEl([{label:'When',key:'ts',mono:true},{label:'Case',key:'c'},{label:'User',key:'u'},
                 {label:'Action',key:'a'},{label:'Field',key:'f'},{label:'From',key:'from'},{label:'To',key:'to'}],
          CASES.flatMap(c=>(c.audit||[]).map(a=>({...a,case:c})))
            .sort((a,b)=>a.ts<b.ts?1:-1).slice(0,12)
            .map(a=>({ts:a.ts, c:a.case.id, u:a.user, a:a.action, f:a.field, from:a.from, to:a.to})))))
  );
}

