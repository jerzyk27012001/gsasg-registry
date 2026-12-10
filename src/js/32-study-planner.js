/* ===================== STUDY PLANNER (power) ===================== */
/* Inverse normal CDF, Acklam's rational approximation. */
function zq(p){
  const a=[-39.69683028665376,220.9460984245205,-275.9285104469687,138.3577518672690,-30.66479806614716,2.506628277459239];
  const b=[-54.47609879822406,161.5858368580409,-155.6989798598866,66.80131188771972,-13.28068155288572];
  const c=[-0.007784894002430293,-0.3223964580411365,-2.400758277161838,-2.549732539343734,4.374664141464968,2.938163982698783];
  const d=[0.007784695709041462,0.3224671290700398,2.445134137142996,3.754408661907416];
  const pl=0.02425;
  let q,r;
  if(p<pl){ q=Math.sqrt(-2*Math.log(p));
    return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if(p>1-pl){ q=Math.sqrt(-2*Math.log(1-p));
    return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5])/((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  q=p-0.5; r=q*q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q/(((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}
function sampleSize(p1, p2, alpha, power, dropout){
  if(p1<=0||p1>=1||p2<=0||p2>=1||p1===p2) return null;
  const za=zq(1-alpha/2), zb=zq(power), pbar=(p1+p2)/2;
  const n = Math.pow(za*Math.sqrt(2*pbar*(1-pbar)) + zb*Math.sqrt(p1*(1-p1)+p2*(1-p2)), 2)/Math.pow(p1-p2,2);
  const perGroup = Math.ceil(n/(1-dropout));
  return {perGroup, total:perGroup*2};
}
let planner = {p1:25, rrr:50, alpha:5, power:80, dropout:25, rate:9, fu:5};
function renderPlanner(){
  const P=planner;
  /* Results repaint in place. Re-rendering the screen on each keystroke would
     rebuild the field being typed into and close the keyboard on a phone. */
  const outWrap=el('div',{class:'grid',style:'grid-template-columns:1fr;gap:13px'});
  const sensWrap=el('div',{});
  const sensNote=el('div',{class:'hint',style:'margin-top:10px'});
  const f=(label,key,opts={})=>el('label',{class:'f'},
    el('span',{},label),
    el('input',{class:'inp',type:'number',inputmode:'decimal',step:opts.step||'1',value:P[key],
      oninput:e=>{
        const raw=e.target.value;
        if(raw===''||raw==='.'||raw==='-'||raw==='-.') return;
        const v=parseFloat(raw);
        if(!isFinite(v)) return;
        P[key]=v; paint();
      },
      onblur:e=>{
        let v=parseFloat(e.target.value);
        if(!isFinite(v)) v=opts.fallback!=null?opts.fallback:0;
        if(opts.min!=null) v=Math.max(opts.min,v);
        if(opts.max!=null) v=Math.min(opts.max,v);
        e.target.value=v; P[key]=v; paint();
      }}),
    opts.hint? el('div',{class:'hint'},opts.hint):null);

  const paint=()=>{
    const p1=P.p1/100, p2=p1*(1-P.rrr/100);
    const res=sampleSize(p1,p2,P.alpha/100,P.power/100,P.dropout/100);
    const months = res? Math.ceil(res.total/Math.max(P.rate,0.1)) : null;
    const toAnswer = months!=null? months + P.fu*12 : null;
    const sens=[20,30,40,50,60,70].map(r=>{
      const q=sampleSize(p1, p1*(1-r/100), P.alpha/100, P.power/100, P.dropout/100);
      return {r, n:q?q.total:null};
    });
    outWrap.innerHTML='';
    outWrap.append(
      tile('Cases required', res? String(res.total):'\u2014',
        res? `${res.perGroup} per group, after ${P.dropout}% attrition`:'Check the inputs'),
      tile('Enrollment period', months!=null? months+'<small> months</small>':'\u2014',
        months!=null? `at ${P.rate} cases/month`:''),
      tile('Time to the answer', toAnswer!=null? (toAnswer/12).toFixed(1)+'<small> years</small>':'\u2014',
        toAnswer!=null? `enrollment plus ${P.fu}-year follow-up`:''));
    sensWrap.innerHTML='';
    sensWrap.append(barsH({bars:sens.map(x=>({label:x.r+'% reduction', value:x.n||0, unit:'Cases'})),
      labelW:132, width:560, valFmt:v=>String(v)}));
    sensNote.textContent =
      `At the current assumptions, detecting a ${P.rrr}% reduction needs ${res?res.total:'\u2014'} cases. Halving the effect roughly quadruples the sample.`;
  };
  paint();

  return el('div',{},
    el('div',{class:'sect'},
      el('p',{},'The first question a sponsor asks is how many patients, for how long, and when the answer arrives. This sizes the primary endpoint — adjacent-level reoperation — and converts it into a calendar.')),

    el('div',{class:'grid g21'},
      card('Assumptions','Change any input; everything below recomputes.',
        el('div',{class:'fgrid c2'},
          f('Event rate, low-motion group (%)','p1',{min:0.1,max:99,fallback:25,hint:'Adjacent-level event by the follow-up horizon'}),
          f('Relative reduction to detect (%)','rrr',{min:1,max:99,fallback:50,hint:'In the high-motion group'})),
        el('div',{class:'fgrid c3'},
          f('Alpha (%)','alpha',{min:0.1,max:20,fallback:5}),
          f('Power (%)','power',{min:50,max:99,fallback:80}),
          f('Loss to follow-up (%)','dropout',{min:0,max:90,fallback:25,hint:'Inflates the sample'})),
        el('div',{class:'fgrid c2'},
          f('Enrollment (cases/month)','rate',{step:'0.5',min:0.5,max:200,fallback:9}),
          f('Follow-up horizon (years)','fu',{min:1,max:20,fallback:5})),
        el('div',{class:'hint',style:'margin-top:4px'},
          'Two-sided test of two independent proportions, 1:1 allocation, with the sample inflated for attrition.')),

      el('div',{}, outWrap)),

    el('div',{class:'mt'},
      card('How the sample grows as the effect shrinks',
        'The practical message: a registry powered only for a large effect cannot rule out a small one.',
        sensWrap, sensNote)),

    el('div',{class:'mt'},
      card('Reading this honestly',null,
        el('div',{class:'banner warn'},
          el('span',{html:ICON.alert}),
          el('div',{html:'<b>Illustrative only.</b> The default event rate is drawn from this prototype’s synthetic cohort, not from real data. Before any of these numbers reach a sponsor they must be re-derived from published rates or from the registry’s own pilot, and the primary analysis should be a time-to-event model rather than a comparison of proportions — which usually needs fewer patients than shown here.'}))))
  );
}

