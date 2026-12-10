/* ===================== RISK CALCULATOR =====================
   A transparent additive model on the log-odds scale. Every weight is shown
   and every contribution is displayed, because a calculator a surgeon cannot
   interrogate is one they are right not to trust.
   =========================================================== */
const RISK_MODEL = {
  mcid:   {intercept: 1.35, label:'Reaches MCID in PROM at 1 year'},
  motion: {intercept: 1.05, label:'Retains ≥ 3° at the index level at 5 years'},
  adjacent:{intercept:-2.30, label:'Adjacent-level event by 5 years'},
  weights: [
    {k:'age',    label:'Age',                   f:v=>(v-50)/10,  w:{mcid:-0.14, motion:-0.22, adjacent: 0.26}, unit:'per 10 yrs over 50'},
    {k:'bmi',    label:'BMI',                   f:v=>(v-26)/5,   w:{mcid:-0.18, motion:-0.10, adjacent: 0.17}, unit:'per 5 over 26'},
    {k:'smoker', label:'Current smoker',        f:v=>v?1:0,      w:{mcid:-0.42, motion:-0.30, adjacent: 0.38}, unit:''},
    {k:'diabetes',label:'Diabetes',             f:v=>v?1:0,      w:{mcid:-0.25, motion:-0.12, adjacent: 0.20}, unit:''},
    {k:'tscore', label:'DEXA T-score',          f:v=>Math.min(0,(v+1.0)), w:{mcid:-0.05, motion:-0.28, adjacent:0.22}, unit:'below −1.0'},
    {k:'basePrim',label:'Baseline disability',  f:v=>(v-45)/10,  w:{mcid: 0.30, motion: 0.00, adjacent: 0.06}, unit:'per 10 pts over 45'},
    {k:'durMo',  label:'Symptom duration',      f:v=>(v-12)/12,  w:{mcid:-0.16, motion:-0.05, adjacent: 0.08}, unit:'per yr over 1'},
    {k:'levels', label:'Index levels',          f:v=>(v-1),      w:{mcid:-0.12, motion:-0.26, adjacent: 0.30}, unit:'per level over 1'},
    {k:'hybrid', label:'Hybrid with fusion',    f:v=>v?1:0,      w:{mcid:-0.05, motion:-0.18, adjacent: 0.34}, unit:''},
    {k:'adjPfirr',label:'Adjacent-level Pfirrmann', f:v=>(v-2),  w:{mcid:-0.06, motion:-0.08, adjacent: 0.42}, unit:'per grade over 2'},
    {k:'comp',   label:'Workers’ compensation', f:v=>v?1:0, w:{mcid:-0.55, motion: 0.00, adjacent: 0.10}, unit:''},
    {k:'opioid', label:'Baseline opioid use',   f:v=>v?1:0,      w:{mcid:-0.38, motion: 0.00, adjacent: 0.12}, unit:''},
  ],
};
const sigmoid = z => 1/(1+Math.exp(-z));
function riskPredict(inp){
  const out={};
  ['mcid','motion','adjacent'].forEach(k=>{
    let z=RISK_MODEL[k].intercept;
    const parts=[];
    RISK_MODEL.weights.forEach(w=>{
      const x=w.f(inp[w.k]), c=x*w.w[k];
      if(Math.abs(c)>0.001) parts.push({label:w.label, c});
      z+=c;
    });
    out[k]={p:sigmoid(z), z, parts:parts.sort((a,b)=>Math.abs(b.c)-Math.abs(a.c))};
  });
  return out;
}
let riskIn = {age:52, bmi:27, smoker:false, diabetes:false, tscore:-0.8, basePrim:48,
  durMo:18, levels:1, hybrid:false, adjPfirr:2, comp:false, opioid:false};
function renderRisk(){
  /* The output panel repaints on its own. Re-rendering the whole screen on
     every keystroke would destroy and rebuild the field being typed into,
     which drops focus and closes the keyboard on a phone after one digit. */
  const outWrap = el('div',{});
  const num=(label,key,opts={})=>el('label',{class:'f'},
    el('span',{},label),
    el('input',{class:'inp',type:'number',inputmode:'decimal',step:opts.step||'1',
      value:riskIn[key],
      oninput:e=>{
        const raw=e.target.value;
        /* '', '-', '.' and '-.' are states you pass through while typing a
           number; treat them as "not yet a value" rather than as zero. */
        if(raw===''||raw==='-'||raw==='.'||raw==='-.') return;
        const v=parseFloat(raw);
        if(!isFinite(v)) return;
        riskIn[key]=v; paint();
      },
      onblur:e=>{
        let v=parseFloat(e.target.value);
        if(!isFinite(v)) v=opts.fallback!=null? opts.fallback : (opts.min!=null?opts.min:0);
        if(opts.min!=null) v=Math.max(opts.min,v);
        if(opts.max!=null) v=Math.min(opts.max,v);
        v=+v.toFixed(opts.step==='0.1'?1:0);
        e.target.value=v; riskIn[key]=v; paint();
      }}),
    opts.hint? el('div',{class:'hint'},opts.hint):null);
  const chk=(label,key)=>el('label',{class:'row',style:'gap:8px;margin-bottom:10px;cursor:pointer'},
    el('input',{type:'checkbox',checked:riskIn[key]?'checked':null,
      onchange:e=>{ riskIn[key]=e.target.checked; paint(); }}),
    el('span',{style:'font-size:13px'},label));

  const outCard=(R,key,good)=>{
    const r=R[key], p=Math.round(100*r.p);
    const cls = good? (p>=70?'good':p>=50?'warn':'crit') : (p<=10?'good':p<=20?'warn':'crit');
    const maxAbs=Math.max(...r.parts.map(x=>Math.abs(x.c)),0.3);
    return el('div',{class:'pcard'},
      el('h4',{class:'sm'},RISK_MODEL[key].label),
      el('div',{class:'row',style:'gap:10px;margin-bottom:12px'},
        el('span',{style:'font-size:30px;font-weight:650;letter-spacing:-0.02em'},p+'%'),
        el('span',{class:'st '+cls}, good? (p>=70?'Favorable':p>=50?'Borderline':'Unfavourable')
                                        : (p<=10?'Low':p<=20?'Moderate':'Elevated'))),
      el('div',{},
        r.parts.slice(0,6).map(x=>{
          const w=Math.min(100,Math.abs(x.c)/maxAbs*48);
          const pos=x.c>0;
          return el('div',{class:'contrib'},
            el('span',{class:'nm'},x.label),
            el('div',{class:'track'},
              el('i',{style:`left:${pos?50:50-w}%;width:${w}%;background:${pos?CSS('--s2'):CSS('--s1')}`})),
            el('span',{class:'vv'}, (x.c>0?'+':'')+x.c.toFixed(2)));
        })),
      el('div',{class:'hint',style:'margin-top:8px'},'Log-odds contribution. Green lowers the probability, orange raises it.'));
  };

  const paint=()=>{
    const R=riskPredict(riskIn);
    outWrap.innerHTML='';
    outWrap.append(
      el('div',{class:'pgrid',style:'grid-template-columns:1fr 1fr'},
        outCard(R,'mcid',true),
        outCard(R,'motion',true)),
      el('div',{style:'height:13px'}),
      outCard(R,'adjacent',false));
  };
  paint();

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'What the registry gives back at the point of care. Enter the patient in front of you and the model returns what the cohort predicts — with every term it used, so the surgeon can disagree with it.')),

    el('div',{class:'grid',style:'grid-template-columns:330px 1fr;gap:20px;align-items:start'},
      el('div',{class:'pcard'},
        el('h4',{},'This patient'),
        el('div',{class:'fgrid c2'},
          num('Age','age',{min:16,max:100,fallback:55}),
          num('BMI','bmi',{step:'0.1',min:14,max:70,fallback:27})),
        el('div',{class:'fgrid c2'},
          num('DEXA T-score','tscore',{step:'0.1',min:-5,max:3,fallback:-0.5}),
          num('Baseline ODI/NDI','basePrim',{min:0,max:100,fallback:48})),
        el('div',{class:'fgrid c2'},
          num('Symptom duration (mo)','durMo',{min:0,max:360,fallback:12}),
          num('Index levels','levels',{min:1,max:6,fallback:1})),
        num('Adjacent-level Pfirrmann','adjPfirr',{min:1,max:5,fallback:3,hint:'Grade 1\u20135 on baseline MRI'}),
        el('div',{style:'margin-top:12px'},
          chk('Current smoker','smoker'),
          chk('Diabetes','diabetes'),
          chk('Hybrid construct with fusion','hybrid'),
          chk('Workers’ compensation','comp'),
          chk('Opioid use at baseline','opioid'))),

      outWrap),

    el('div',{class:'mt'},
      card('Why the weights are on screen',null,
        el('dl',{class:'kv'},
          el('dt',{},'Transparency'), el('dd',{},'Every term and its contribution is displayed. A surgeon who can see that workers’ compensation is driving a pessimistic prediction can weigh that themselves; a black box invites either blind trust or outright dismissal, and both are worse.'),
          el('dt',{},'Calibration before discrimination'), el('dd',{},'A model that ranks patients well but predicts 40% when the truth is 15% is useless at the bedside. Calibration plots and Brier score belong in the validation report alongside the c-statistic.'),
          el('dt',{},'Validation'), el('dd',{},'Internal validation by bootstrap, then temporal validation on cases enrolled after the model was fitted, then external validation at a site that contributed nothing to fitting. Nothing reaches clinic before the third step.'),
          el('dt',{},'Updating'), el('dd',{},'Refitted annually as the cohort matures, with the version recorded against every prediction shown to a patient — otherwise a consent conversation cannot be reconstructed later.')),
        el('div',{class:'banner warn',style:'margin-top:14px'},
          el('span',{html:ICON.alert}),
          el('div',{html:'<b>Illustrative coefficients.</b> These weights express the direction and rough magnitude the literature supports; they are not fitted to real outcomes and must not be used for clinical decisions. The screen exists to show what the registry could deliver once it holds enough events to fit the model properly.'}))))
  );
}

