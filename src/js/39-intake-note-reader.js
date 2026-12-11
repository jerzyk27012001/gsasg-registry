/* ---------- reading a document ---------- */
function ikIso(y,mo,d){
  const ty=new Date().getFullYear();
  if(!(mo>=1&&mo<=12&&d>=1&&d<=31&&y>1900&&y<=ty)) return null;
  return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function ikDate(s){
  s=String(s||'').trim(); let m;
  if((m=s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/))) return ikIso(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{4})(\d{2})(\d{2})$/))) return ikIso(+m[1],+m[2],+m[3]);
  if((m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/))){
    let y=+m[3]; if(y<100) y += y>(new Date().getFullYear()%100)? 1900 : 2000;
    return ikIso(y,+m[1],+m[2]);
  }
  const MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  if((m=s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,9})\.?[\s\-,]+(\d{4})$/)) && MON[m[2].slice(0,3).toLowerCase()]) return ikIso(+m[3],MON[m[2].slice(0,3).toLowerCase()],+m[1]);
  const d=new Date(s.replace(/\./g,''));
  return isNaN(d)? null : ikIso(d.getFullYear(),d.getMonth()+1,d.getDate());
}
function ikPayer(s){
  const x=String(s).toLowerCase();
  if(/medicare\s+advantage|\bmapd?\b|advantage/.test(x)) return 'Medicare Advantage';
  if(/medicare/.test(x)) return 'Medicare';
  if(/medicaid|medi-cal/.test(x)) return 'Medicaid';
  if(/worker|\bwc\b|work comp/.test(x)) return "Workers' compensation";
  if(/\bva\b|tricare|veteran/.test(x)) return 'VA / TRICARE';
  if(/self[- ]?pay|uninsured|\bcash\b/.test(x)) return 'Self-pay';
  return 'Commercial';
}
function ikRace(s){
  const x=String(s).toLowerCase();
  if(/more than one|multi|two or more|mixed/.test(x)) return RACE[5];
  if(/hawaii|pacific/.test(x)) return RACE[3];
  if(/american indian|alaska/.test(x)) return RACE[0];
  if(/black|african/.test(x)) return RACE[2];
  if(/white|caucasian/.test(x)) return RACE[4];
  if(/asian/.test(x)) return RACE[1];
  return RACE[6];
}
/* Returns {field: {v, src}} for everything it can find. Labelled lines win
   over free text, and the first match of each field is kept. */
/* Text from a PDF or a photo keeps the page layout: lines wrapped mid-sentence and
   wide gaps between columns. Join a line to the next unless it ends a sentence or
   the next line starts a new labelled field, a numbered item or a paragraph. */
function ikUnwrap(text){
  const lines = String(text||'').replace(/\r/g,'').replace(/[ \t]{3,}/g,'  ').split('\n');
  const out=[];
  for(const line of lines){
    const prev = out.length? out[out.length-1] : null;
    const starts = /^\s*(?:[A-Z][A-Za-z\/&#()'. ]{0,30}:|\d+[.)]\s|[-•*]\s|—)/.test(line);
    if(prev!==null && prev.trim() && line.trim() && !/[.:;!?]\s*$/.test(prev) && !starts
       && !/^\s*[A-Z][A-Z &]{3,}$/.test(prev)) out[out.length-1] = prev.replace(/\s+$/,'')+' '+line.trim();
    else out.push(line);
  }
  /* keep a wide gap only where it separates two labelled fields ("JANE M   DOB:") */
  return out.join('\n').replace(/[ \t]{2,}(?![A-Z][A-Za-z\/#()'. ]{0,25}:)/g,' ');
}
function ikParse(text){
  const t=ikUnwrap(text).replace(/(\d)(st|nd|rd|th)\b/gi,'$1');
  const out={}; let m;
  const put=(k,v,src)=>{ if(v==null || (typeof v==='string' && v.trim()==='') || (k in out)) return;
    out[k]={v: typeof v==='string'? v.replace(/\s{2,}/g,' ').trim() : v, src:String(src||'').replace(/\s+/g,' ').trim().slice(0,110)}; };
  const END='(?=\\s{2,}|\\t|$)';
  const lab=(re)=>t.match(re);

  if((m=lab(new RegExp('(?:^|\\n)\\s*(?:patient(?:\\s+name)?|pt\\.?|re|name)\\s*[:\\-]\\s*([^\\n]+?)'+END,'im')))){
    let n=m[1].replace(/\s*\(.*$/,'').replace(/,\s*\d.*$/,'').replace(/\s+(?:DOB|D\.O\.B|Sex|MRN|Age)\b.*$/i,'').replace(/\s+\S*[:#\d].*$/,'').trim();
    if(n.includes(',')){ const [last,...rest]=n.split(','); n=(rest.join(' ').trim()+' '+last.trim()).trim(); }
    n=n.replace(/\b([A-Z])([A-Z'\-]{1,})\b/g,(x,a,b)=>a+b.toLowerCase());
    /* a "name" with digits in it is a misread (e.g. "Jane O08"): leave it for a person */
    if(/[A-Za-z]/.test(n) && !/\d/.test(n)) put('name',n,m[0]);
  }
  if((m=lab(/\b(?:DOB|D\.O\.B\.?|[DJ][O0][B8]|date\s+of\s+birth|birth\s*date)\s*[:\-]?\s*(\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}[\s\-][A-Za-z]{3,9}\.?[\s\-,]+\d{4})/i))){
    const d=ikDate(m[1]); if(d) put('dob',d,m[0]);
  }
  if((m=lab(/\b(?:sex(?:\s+at\s+birth)?|legal\s+sex|birth\s+sex|gender)\s*[:\-]\s*(male|female|m|f)\b/i))) put('sexAtBirth',/^m/i.test(m[1])?'Male':'Female',m[0]);
  else if((m=lab(/\b\d{1,3}\s*[- ]?(?:years?|yrs?|y\.\s?o\.?|yo|y\/o)(?:[- ]old)?[\s,]+(male|female|man|woman|gentleman|lady|m|f)\b/i)) ||
          (m=lab(/(?:^|[\s(,])([1-9]\d)\s?([MF])(?=[\s,.)]|$)/)))
    put('sexAtBirth',/^(male|man|gentleman|m)$/i.test(m[m.length-1])?'Male':'Female',m[0].trim());
  if((m=lab(/\b(?:MRN|medical\s+record\s+(?:no\.?|number|#)|chart\s*(?:no\.?|#|number|id)|patient\s+id)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\-]{3,})/i))) put('mrn',m[1],m[0]);
  if((m=lab(/\b(?:mobile|cell|phone|tel(?:ephone)?|home\s+phone)\s*[:#\-]?\s*(\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})\b/i))) put('phone',m[1],m[0]);
  else {
    const line=t.split('\n').find(l=>!/fax/i.test(l) && /\(?\b\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}\b/.test(l));
    if(line) put('phone',line.match(/\(?\b\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}\b/)[0],line);
  }
  if((m=lab(/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i))) put('email',m[0],m[0]);
  if((m=lab(/\baddress\s*[:\-]\s*([^\n]+)/i))) put('address',m[1].trim(),m[0]);
  /* height: 5'5", 5 ft 5 in, 165 cm, 65 in, 1.65 m, "Height (in): 65", unlabelled 5'5" */
  const IN='(?:"|”|\'\'|in(?:ches)?\\b)';
  if((m=lab(/\b(?:height|ht)\.?\s*\((cm|in|m)\)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i))){
    const v=+m[2], u=m[1].toLowerCase(), cm = u==='cm'? v : u==='m'? v*100 : v*2.54; if(cm>100&&cm<230) put('heightCm',cm.toFixed(1),m[0]);
  } else if((m=lab(/\b(?:height|ht)\.?\s*[:\-]?\s*([12]\.\d{1,3})\s*m\b/i))){
    const cm=+m[1]*100; if(cm>100&&cm<230) put('heightCm',cm.toFixed(1),m[0]);
  } else if((m=lab(/\b(?:height|ht)\.?\s*[:\-]?\s*(\d)\s*(?:'|’|ft\.?|feet|-(?=\d{1,2}\b))\s*(\d{1,2})?/i))){
    const cm=((+m[1])*12+(+(m[2]||0)))*2.54; if(cm>100&&cm<230) put('heightCm',cm.toFixed(1),m[0]);
  } else if((m=lab(/\b(?:height|ht)\.?\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(cm|in(?:ches)?)\b/i))){
    const cm=/^in/i.test(m[2])? (+m[1])*2.54 : +m[1]; if(cm>100&&cm<230) put('heightCm',cm.toFixed(1),m[0]);
  } else if((m=lab(new RegExp("\\b([4-7])\\s*(?:'|’|ft\\.?|feet)\\s*(\\d{1,2})\\s*"+IN,'i')))){
    const cm=((+m[1])*12+(+m[2]))*2.54; if(cm>100&&cm<230) put('heightCm',cm.toFixed(1),m[0]);
  } else if((m=lab(/\b([4-7])\s*(?:ft|feet|foot)\s+tall\b/i))){
    put('heightCm',((+m[1])*12*2.54).toFixed(1),m[0]);
  }
  /* weight: 142 lb, 142 lb 3 oz, 64 kg, 142#, "Wt (lb): 142", "weighs 142 pounds", unitless */
  const LB='(lbs?|[1I|]l?bs?|pounds|#|kg|kilograms?)';
  const toKg=(v,u,oz)=> /^k/i.test(u||'')? v : (v+(oz||0)/16)*0.45359237;
  if((m=lab(/\b(?:weight|wt)\.?\s*\((lbs?|kg)\)\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)/i))){
    const kg=toKg(+m[2],m[1]); if(kg>25&&kg<300) put('weightKg',kg.toFixed(1),m[0]);
  } else if((m=lab(new RegExp('\\b(?:(?:body\\s+)?weight|wt\\.?|weighs?(?:\\s+(?:about|approximately|approx\\.?|~))?)\\s*[:\\-=]?\\s*(\\d{2,3}(?:\\.\\d+)?)\\s*'+LB+'(?:\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*oz)?','i')))){
    const kg=toKg(+m[1],m[2],m[3]?+m[3]:0); if(kg>25&&kg<300) put('weightKg',kg.toFixed(1),m[0]);
  } else if((m=lab(/\b(?:weight|wt)\.?\s*[:\-=]?\s*(\d{2,3}(?:\.\d+)?)\b(?!\s*(?:%|cm|in\b|mm|\/))/i))){
    /* no unit: a US note means pounds; below 80 it can only be kilograms */
    const v=+m[1], kg = v<80? v : v*0.45359237; if(kg>25&&kg<300) put('weightKg',kg.toFixed(1),m[0]+(v<80?' (read as kg)':' (read as lb)'));
  }
  if((m=lab(new RegExp('\\b(?:primary\\s+)?(?:insurance|ins\\.?|payer|payor|carrier|coverage)\\s*[:\\-]\\s*([^\\n]+?)'+END,'im')))) put('payer',ikPayer(m[1]),m[0]);
  if((m=lab(new RegExp('\\b(?:referred\\s+by|referring\\s+(?:physician|provider|doctor|md)|ref(?:erral)?(?:\\s+from)?\\s*:)\\s*[:\\-]?\\s*([^\\n]+?)'+END,'im')))) put('referrer',m[1],m[0]);
  if((m=lab(new RegExp('\\bethnicity\\s*[:\\-]\\s*([^\\n]+?)'+END,'im')))){
    const x=m[1].toLowerCase();
    put('ethnicity', /not\s+hisp|non[- ]?hisp/.test(x)? ETHNICITY[1] : /hispanic|latin/.test(x)? ETHNICITY[0] : ETHNICITY[2], m[0]);
  }
  if((m=lab(new RegExp('\\brace\\s*[:\\-]\\s*([^\\n]+?)'+END,'im')))) put('race',ikRace(m[1]),m[0]);
  if((m=lab(/\b(?:preferred\s+)?language\s*[:\-]\s*([A-Za-z]+)/i)))
    put('language', /^eng/i.test(m[1])?'English' : /^(span|esp)/i.test(m[1])?'Spanish':'Other', m[0]);
  const cer=t.match(/cervical|\bneck\b|myelopath|\bC[2-7]\s*[-–\/]\s*(?:C?[3-7]|T1)\b/gi)||[];
  const lum=t.match(/lumbar|low back|sciatica|\bL[1-5]\s*[-–\/]\s*(?:L?[2-5]|S1)\b/gi)||[];
  if(cer.length||lum.length){
    const r = cer.length>=lum.length? 'Cervical' : 'Lumbar';
    put('region', r, 'mentions: '+[...new Set((r==='Cervical'?cer:lum).slice(0,4))].join(', '));
  }
  if((m=lab(/\b(?:reason\s+for\s+(?:referral|visit|consult(?:ation)?)|diagnos[ie]s|assessment(?:\s*(?:and|&)\s*plan)?|a\/p|impression|chief\s+complaint)\s*[:\-]\s*([^\n]+)/i)))
    put('dx', m[1].trim().replace(/\.$/,'').slice(0,160), m[0]);
  const U='(wks?|weeks?|mos?|months?|yrs?|years?)';
  const SYM='(?:pain|symptoms?|radicul\\w*|numbness|weakness|tingling|sciatica)';
  if((m=lab(new RegExp('\\b(?:symptom\\s+)?duration\\s*[:\\-]\\s*(\\d+(?:\\.\\d+)?)\\s*'+U,'i'))) ||
     (m=lab(new RegExp('\\b(\\d+(?:\\.\\d+)?)[- ]'+U+'\\s+(?:of|history\\s+of)\\s+[^.\\n]{0,40}?'+SYM,'i'))) ||
     (m=lab(new RegExp(SYM+'[^.\\n]{0,60}?\\bx\\s*~?\\s*(\\d+(?:\\.\\d+)?)\\s*'+U+'\\b','i'))) ||
     (m=lab(new RegExp('\\b(?:onset|began|started|beginning|began about)\\s+(?:about\\s+|approx\\.?\\s+|~\\s*)?(\\d+(?:\\.\\d+)?)\\s*'+U+'\\s+ago','i'))) ||
     (m=lab(new RegExp(SYM+'[^.\\n]{0,40}?\\b(?:for|over|x)\\s+(?:the\\s+(?:past|last)\\s+)?(?:about\\s+|~\\s*)?(\\d+(?:\\.\\d+)?)\\s*'+U+'\\b','i'))) ||
     (m=lab(new RegExp('\\b(?:for|over)\\s+(?:the\\s+(?:past|last)\\s+)?(?:about\\s+|~\\s*)?(\\d+(?:\\.\\d+)?)\\s*'+U+'\\b[^.\\n]{0,30}?'+SYM,'i'))) ||
     ((m=lab(new RegExp(SYM+'[^.\\n]{0,40}?\\b(?:over|for)\\s+the\\s+(?:past|last)\\s+(year|month)\\b','i'))) && (m=[m[0],'1',m[1]]))){
    const n=+m[1], u=m[2].toLowerCase();
    const mo = /^w/.test(u)? Math.max(1,Math.round(n/4.35)) : /^y/.test(u)? Math.round(n*12) : Math.round(n);
    put('symptomMonths', String(mo), m[0]);
  }
  ikParseMore(t, out, put);
  return out;
}
/* Operation, health history and coverage, read from free text or dictation. */
function ikSentence(t, re){ const s=t.split(/[.;\n]+/).find(x=>re.test(x)); return s? s.trim() : ''; }
function ikNegated(sentence, idx, len){
  if(/\b(no|denies|denied|negative for|without|not|never had|off(?: of)?|stopped|discontinued|weaned(?: off)?|no longer (?:on|taking))\b[^,]*$/i.test(sentence.slice(Math.max(0,idx-40), idx))) return true;
  /* "Diabetes: No", "Osteoporosis - none" */
  return len!=null && /^[\w\s]{0,12}?\s*[:\-]\s*(?:no|none|negative|denies|never|n\/a)\b/i.test(sentence.slice(idx+len, idx+len+30));
}
const IK_TXK = [
  ['facet', /\bTOPS\b|facet arthroplasty|facet replacement|facet system/i],
  ['interspinous', /coflex|interspinous/i],
  ['dynamic', /dynesys|dynamic stabili[sz]ation|dynamic system|\bDSS\b|cosmic/i],
  ['adr', /disc replacement|disc arthroplasty|arthroplasty|\bADR\b|\bTDR\b|\bCDA\b|\bCDR\b|\b[CL]TDR\b|\b[CL]-?ADR\b|\bTDA\b|mobi-?\s?c\b|prestige|prodisc|\bM6\b|simplify disc|secure-?c|baguera|activ-?l|(?:cervical|lumbar) disc [A-L]\d/i],
  ['fusion', /fusion|arthrodesis|\bACDF\b|\bTLIF\b|\bALIF\b|\bLLIF\b|\bPLIF\b|\bXLIF\b|interbody|\bcage\b/i],
  ['decomp', /laminectomy|laminotomy|foraminotomy|decompression|dis[ck]ectomy/i],
];
/* Product names as they appear in real notes. Used only to recognise the
   implant named in a note; the demo's own data uses invented devices and
   companies, so no real product is ever shown with made-up results. */
const IK_REAL_DEVICES = {
  adr: ['Mobi-C','Prestige LP','prodisc C Vivo','prodisc C Nova','prodisc C','prodisc L','prodisc','M6-C','M6-L','Simplify Disc','Secure-C','Baguera C','activL'],
  facet: ['TOPS System'], dynamic: ['Dynesys','DSS-HPS','Cosmic MIA'], interspinous: ['coflex'],
};
function ikDevice(tx, region, seg){
  const esc_ = s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[- ]/g,'[-\\s]?');
  const hit = deviceList(tx, region).find(([n])=>new RegExp(esc_(n),'i').test(seg));
  if(hit) return hit[0];
  const real = (IK_REAL_DEVICES[tx]||[]).find(n=>new RegExp(esc_(n),'i').test(seg));
  if(real) return real;
  if(tx==='facet' && /\bTOPS\b/.test(seg)) return 'TOPS System';
  if(tx==='fusion'){
    if(region==='Cervical') return 'ACDF cage + plate';
    if(/\bALIF\b|anterior lumbar/i.test(seg)) return /stand-?\s?alone/i.test(seg)? 'Standalone ALIF' : 'ALIF cage + plate';
    if(/\bLLIF\b|\bXLIF\b|lateral/i.test(seg)) return 'LLIF cage + PS';
    if(/\bTLIF\b|\bPLIF\b|transforaminal|posterior lumbar/i.test(seg)) return 'TLIF cage + PS';
  }
  if(tx==='facet') return (deviceList('facet')[0]||[''])[0];
  if(tx==='interspinous') return (deviceList('interspinous')[0]||[''])[0];
  return '';
}
function ikParseMore(t, out, put){
  let m;
  /* spoken name and date of birth ("patient Daniel Brennan, born July 22 1971") */
  if(!out.name && ((m=t.match(/\b(?:[Pp]atient(?:'s)?\s+name\s+is|[Tt]his\s+is|[Pp]atient)\s+([A-Z][a-z'\-]+(?:\s+[A-Z][a-z'\-]+){1,2})\b/)) ||
      (m=t.match(/\b(?:Mr|Mrs|Ms|Miss)\.?\s+([A-Z][a-z'\-]+(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z'\-]+))\b/)) ||
      (m=t.match(/(?:^|\n)\s*([A-Z][a-z'\-]+(?:\s+[A-Z]\.?)?\s+[A-Z][a-z'\-]+)\s+is\s+an?\s+\d{1,3}/)))) put('name', m[1], m[0]);
  /* a date of birth with no label, next to the stated age ("58 y.o. female 3/14/1968") */
  if(!out.dob && (m=t.match(/\b(\d{1,3})\s*(?:y\.?\s?o\.?|yo|y\/o|years?\s+old|-year-old)[^\n]{0,40}?\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i))){
    const d=ikDate(m[2]); if(d){ const age=new Date().getFullYear()-(+d.slice(0,4)); if(Math.abs(age-(+m[1]))<=1) put('dob',d,m[0]); } }
  if(!out.dob && (m=t.match(/\bborn(?:\s+on)?\s+(\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i))){ const d=ikDate(m[1]); if(d) put('dob',d,m[0]); }

  /* operation: levels, what was done at each, device, date */
  const levels={}; let firstSrc='';
  const LRE=/\b([CL])\s?(\d)\s*(?:-|–|\/|\s|to|through)\s*([CTLS])?\s?(\d)\b/gi;
  t.split(/[.;\n]+/).forEach(sent=>{
    const hits=[...sent.matchAll(LRE)].map(x=>{
      const A=x[1].toUpperCase(), n1=+x[2], n2=+x[4];
      let B=(x[3]||A).toUpperCase();
      if(A==='C' && n1===7 && n2===1) B='T';
      if(A==='L' && n1===5 && n2===1) B='S';
      return {key:`${A}${n1}-${B}${n2}`, i:x.index, end:x.index+x[0].length};
    }).filter(h=>CERV.includes(h.key)||LUMB.includes(h.key));
    hits.forEach((h,j)=>{
      /* what follows the level ("C5-C6 disc replacement"), else what precedes it ("ACDF at C6-C7") */
      /* levels listed together ("C5-6 and C6-7 fusion") share the procedure named after the last of them */
      let k=j; while(k<hits.length-1 && /^[\s,]*(?:and|&|\/)?[\s,]*$/i.test(sent.slice(hits[k].end, hits[k+1].i))) k++;
      const after = k>j? sent.slice(h.i, h.end) + sent.slice(hits[k].end, k<hits.length-1? hits[k+1].i : sent.length)
                       : sent.slice(h.i, j<hits.length-1? hits[j+1].i : sent.length);
      /* "two-level CDA C4-5 and C5-6": every level in the list takes what precedes the list */
      let g=j; while(g>0 && /^[\s,]*(?:and|&|\/)?[\s,]*$/i.test(sent.slice(hits[g-1].end, hits[g].i))) g--;
      const before = sent.slice(g===0? 0 : hits[g-1].end, hits[g].i);
      let seg = after, tx = (IK_TXK.find(([,re])=>re.test(after))||[])[0];
      if(!tx){ seg = before; tx = (IK_TXK.find(([,re])=>re.test(before))||[])[0]; }
      if(!tx) return;
      /* a level named in several sentences ("discectomy C5-6 and C6-7", then
         "disc arthroplasty C5-6") keeps the most specific procedure */
      const RANK = {adr:3, facet:3, dynamic:3, interspinous:3, fusion:2, decomp:1};
      if(levels[h.key] && (RANK[tx]||0) <= (RANK[levels[h.key].tx]||0)) return;
      const performed = /\b(performed|underwent|placed|implanted|procedures?|operation|s\/p|status post|had (?:her|his|the) surgery)\b/i.test(sent);
      if(/\b(plan(?:ned|ning)?|recommend(?:ed|s)?|consider|candidate|discussed|options?|scheduled|upcoming|next (?:week|month)|will (?:submit|schedule|proceed|undergo))\b/i.test(sent) && !performed) return;
      if(/\b(stenosis|herniation|protrusion|shows|MRI|x-?rays?)\b/i.test(seg) && !performed) return;
      const region = CERV.includes(h.key)? 'Cervical' : 'Lumbar';
      levels[h.key] = {tx, device: ikDevice(tx, region, seg)};
      if(!firstSrc) firstSrc = sent.trim();
    });
  });
  let sdate='';
  if((m=t.match(/\b(?:date\s+of\s+(?:surgery|procedure|operation)|DOS|surgery\s+date|procedure\s+date|operative\s+date|operation\s+date|operated\s+on)\s*[:\-]?\s*(\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})/i))) sdate = ikDate(m[1])||'';
  if(Object.keys(levels).length || sdate){
    put('surgery', {date:sdate, levels}, firstSrc || (m&&m[0]) || '');
    if(!out.region && Object.keys(levels).length){ const k=Object.keys(levels)[0]; put('region', CERV.includes(k)?'Cervical':'Lumbar', firstSrc); }
  }

  /* tobacco, alcohol, cannabis */
  const sm = [['Never',/never smok|non-?smoker|denies (?:any )?(?:tobacco|smoking|cigarette)|no (?:tobacco|smoking)\b|does not smoke|doesn't smoke/i],
              ['Former',/former smoker|ex-?smoker|quit smoking|stopped smoking|former tobacco|previous smoker/i],
              ['Current',/current(?:ly)? smok|\bsmokes\b|active smoker|\bsmoker\b|vapes|vaping/i]];
  const smLab = [...t.matchAll(/\b(smokeless\s+tobacco|(?:tobacco|cigarette)(?:\s+use)?|smoking(?:\s+status)?|smoker)\s*[:\-]\s*([^\n.;]{0,40})/gi)].filter(x=>!/^smokeless/i.test(x[1]));
  const smAns = a => /^\s*(never|none|no\b|denies|non)/i.test(a)? 'Never' : /^\s*(former|quit|ex\b|ex-|past|previous)/i.test(a)? 'Former' : /^\s*(current|yes|every\s*day|some\s*days|daily|smokes|active|\d)/i.test(a)? 'Current' : null;
  const smHit = smLab.find(x=>smAns(x[2]));
  if(smHit) put('tobaccoStatus', smAns(smHit[2]), smHit[0]);
  else for(const [v,re] of sm){ if(re.test(t)){ put('tobaccoStatus', v, ikSentence(t,re)); break; } }
  if((m=t.match(/(\d+(?:\.\d+)?)\s*(?:pack[- ]?y(?:ea)?rs?|pk[- ]?y(?:ea)?rs?|PY\b)/i)) || (m=t.match(/\bpack[- ]?years?\s*[:\-]\s*(\d+(?:\.\d+)?)/i))) put('tobaccoPackYears', m[1], m[0]);
  else if((m=t.match(/\b(\d+(?:\.\d+)?|1\/2|half(?:\s+a)?)\s*(?:ppd|packs?\s+(?:per|a)\s+day)\s*(?:x|for)\s*(\d+)\s*(?:years?|yrs?)/i))){
    const ppd = /half|1\/2/i.test(m[1])? 0.5 : +m[1]; put('tobaccoPackYears', String(+(ppd*+m[2]).toFixed(1)), m[0]); }
  const al = [[ALCOHOL[0],/\b(?:alcohol(?:\s+use)?|etoh|drinks?)\s*[:\-]\s*(?:no\b|none|never|denies|negative)|denies (?:alcohol|etoh)|no etoh|denies alcohol|no alcohol|does not drink|doesn't drink|non-?drinker|never drinks|abstains from alcohol/i],
              [ALCOHOL[4],/former (?:heavy )?drinker|quit drinking|stopped drinking|in recovery from alcohol|sober for/i],
              [ALCOHOL[3],/heavy (?:alcohol|drink)|alcohol (?:abuse|use disorder)|daily heavy/i],
              [ALCOHOL[2],/(?:drinks|alcohol|etoh|wine|beers?)[^.\n]{0,25}(?:daily|every day|most days|moderate)|moderate (?:alcohol|drink)/i],
              [ALCOHOL[1],/\b(?:alcohol(?:\s+use)?|etoh)\s*[:\-]\s*(?:social|occasional|rare|seldom|minimal)|(?:drinks?|alcohol|etoh|wine|beers?)[^.\n]{0,25}(?:occasional|socially|rarely|seldom|weekends?|once a week)|occasional (?:alcohol|drink)|social drinker/i]];
  const perWk = t.match(/(?:etoh|alcohol|drinks?)?[^.\n]{0,20}?\b(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(?:standard\s+)?(?:drinks?|glass(?:es)?|beers?|units?)(?:\s+of\s+\w+)?(?:\s+\w+)?\s*(?:\/|per|a|each)\s*(wk|week|day|d)\b/i);
  if(perWk){ const top=+(perWk[2]||perWk[1]), wk=/^d/i.test(perWk[3])? top*7 : top;
    put('alcoholStatus', wk<=2? ALCOHOL[1] : wk<=7? ALCOHOL[2] : ALCOHOL[3], perWk[0].trim()); }
  else for(const [v,re] of al){ if(re.test(t)){ put('alcoholStatus', v, ikSentence(t,re)); break; } }
  const cn = [['Never',/\b(?:(?:cannabis|marijuana|THC)(?:\s+use)?|(?:illicit|recreational|street)?\s*drugs?(?:\s+use)?)\s*[:\-]\s*(?:no\b|none|never|denies|negative)|no (?:cannabis|marijuana|THC)|denies (?:cannabis|marijuana|recreational drug|illicit drug|drug use)|never used (?:cannabis|marijuana)/i],
              ['Daily',/(?:cannabis|marijuana|THC)[^.\n]{0,20}daily|daily (?:cannabis|marijuana)/i],
              ['Weekly',/(?:cannabis|marijuana|THC)[^.\n]{0,20}weekly|weekly (?:cannabis|marijuana)/i],
              ['Former',/former (?:cannabis|marijuana)|quit (?:cannabis|marijuana)|stopped (?:cannabis|marijuana)/i],
              ['Occasional',/cannabis|marijuana|\bTHC\b/i]];
  for(const [v,re] of cn){ if(re.test(t)){ put('cannabisStatus', v, ikSentence(t,re)); break; } }

  /* conditions and medications, skipping negated mentions ("denies diabetes") */
  const findAll = (pairs) => { const got=[]; let src='';
    t.split(/[.;\n]+/).forEach(sent=>pairs.forEach(([name,re])=>{
      const x = sent.match(re); if(!x || got.includes(name) || ikNegated(sent, x.index, x[0].length)) return;
      got.push(name); if(!src) src=sent.trim(); }));
    return {got, src}; };
  const COND_RE = [['Diabetes mellitus',/diabet|\bT2DM\b|\bDM2?\b|\bNIDDM\b|\bIDDM\b/i],['Hypertension',/hypertension|\bHTN\b|high blood pressure/i],
    ['Coronary artery disease',/coronary|\bCAD\b|myocardial infarction|\bNSTEMI\b|\bSTEMI\b|cardiac stent/i],['COPD / asthma',/\bCOPD\b|asthma|emphysema/i],
    ['Osteoporosis / osteopenia',/osteopor|osteopen/i],['Rheumatoid arthritis',/rheumatoid|(?<!(?:on|%)\s?)\bRA\b(?!\s*(?:\)|sat))/],['Chronic kidney disease',/\bCKD\b|chronic kidney|renal insufficiency/i],
    ['Obesity (BMI ≥ 30)',/\bobes/i],['Depression',/\bdepress(?:ion|ive)/i],['Anxiety disorder',/anxiety/i],['Fibromyalgia / central sensitization',/fibromyalgia/i],
    ['Thyroid disease',/thyroid/i],['Malignancy (current or prior)',/cancer|malignan|carcinoma|lymphoma|melanoma/i],['Peripheral neuropathy',/peripheral neuropathy|polyneuropathy/i],
    ['Sleep apnea',/sleep apnea|\bOSA\b/i]];
  const conds = findAll(COND_RE);
  if(conds.got.length) put('comorbidities', conds.got, conds.src);
  const MED_RE = DRUGS.map(([n])=>{
    const base=n.split(' (')[0], brands=(n.match(/\(([^)]+)\)/)||[,''])[1].split(',').map(s=>s.trim()).filter(Boolean);
    const words=[base==='Calcium supplement'?'calcium':base, ...brands].map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+'));
    return [n, new RegExp('\\b(?:'+words.join('|')+')s?(?![a-z])','i')];
  });
  const meds = findAll(MED_RE);
  if(meds.got.length) put('meds', meds.got, meds.src);

  /* coverage and setting */
  if((m=t.match(/\b(?:(?:prior\s+)?auth(?:ori[sz]ation)?|PA|pre-?cert(?:ification)?|pre-?auth(?:ori[sz]ation)?)\b[^.\n]{0,25}?\b(approved|obtained|received|granted|denied|pending|submitted|not required)/i))){
    const a=m[1].toLowerCase();
    put('priorAuth', a==='not required'? 'Not required' : /approved|obtained|received|granted/.test(a)? 'Approved' : a==='denied'? 'Denied' : 'Pending', m[0]); }
  const st = [[SETTINGS[0],/\bASC\b|ambulatory surgery|surgery cent(?:er|re)/i],[SETTINGS[1],/hospital outpatient|outpatient (?:surgery|procedure|basis)|same[- ]day discharge|discharged (?:home )?the same day/i],
              [SETTINGS[2],/\binpatient\b|admitted (?:overnight|for|to the (?:floor|ward|hospital))|overnight stay|post-?op(?:erative)? day (?:1|one)|POD\s*#?\s*1\b/i]];
  for(const [v,re] of st){ if(re.test(t)){ put('setting', v, ikSentence(t,re)); break; } }
  /* core items the enrollment form needs: complications, length of stay, prior
     spine surgery, workers' compensation or litigation, explicit "no" for diabetes
     and osteoporosis */
  const io = [['None',/complications?\s*[:\-]\s*(?:none|nil|no)\b|no (?:intra-?operative |operative |surgical )?complications|without complications?|uncomplicated|no (?:intraoperative )?adverse events/i],
              ['Dural tear',/dural tear|durotomy|CSF leak/i],['Vascular injury',/vascular injury|vertebral artery injury|esophageal injury/i],
              ['Neural injury',/nerve root injury|neural injury|cord injury/i],['Wrong level',/wrong[- ]level/i]];
  for(const [v,re] of io){ if(re.test(t)){ put('ioComp', v, ikSentence(t,re)); break; } }
  if((m=t.match(/discharged (?:home )?(?:the )?same day|same[- ]day discharge|discharged (?:home )?from (?:the )?recovery|outpatient (?:surgery|procedure)/i))) put('losNights','0',m[0]);
  else if((m=t.match(/(?:discharged |went home |home )?(?:on )?(?:post-?op(?:erative)? day|POD)\s*#?\s*(\d+|one|two|three|four|five)\b/i))){
    const n = {one:1,two:2,three:3,four:4,five:5}[m[1].toLowerCase()] ?? +m[1]; put('losNights', n>=4? '4+' : String(n), m[0]); }
  else if((m=t.match(/(\d+)\s*nights?\s*(?:in (?:the )?hospital|stay|admission)|(?:length of stay|\bLOS)\s*[:\-]?\s*(\d+)|admitted for (\d+) (?:nights?|days?)/i))){ const n=+(m[1]||m[2]||m[3]); put('losNights', n>=4? '4+' : String(n), m[0]); }
  else if((m=t.match(/\b(?:went home|discharged(?: home)?) the (?:next|following) day|\b23[- ]hour (?:observation|obs|stay)/i))) put('losNights','1',m[0]);
  else if((m=t.match(/\bovernight (?:stay|admission|observation)|kept overnight|admitted [^.\n]{0,30}overnight/i))) put('losNights','1',m[0]);
  if((m=t.match(/\bno (?:prior|previous|history of) (?:(?:spine|spinal|neck|back|cervical|lumbar)(?:\s+or\s+(?:spine|spinal|neck|back|cervical|lumbar))?\s+)?(?:spine |spinal )?(?:surgery|surgeries|operations?)(?:\s+(?:to|on)\s+the\s+(?:spine|neck|back))?|no (?:prior|previous) (?:spine|spinal) (?:surgery|operations?)|never had (?:spine|back|neck) surgery|\bfirst (?:spine|spinal|neck|back) (?:surgery|operation)|\bPSH\s*[:\-]\s*(?:none|negative|n\/a|denies)\b/i))) put('priorSpine','None',m[0]);
  else {
    const PROC='(?:(?:spine|spinal|back|neck)\\s+surgery|surgery|fusion|ACDF|TLIF|ALIF|PLIF|laminectomy|laminotomy|discectomy|microdiscectomy|decompression|disc\\s+replacement|arthroplasty)';
    const thisYear = new Date().getFullYear();
    const cands = [...t.matchAll(new RegExp('\\b(prior|previous|history\\s+of|hx\\s+of|s\\/p|status\\s+post|PSH\\s*:|past\\s+surgical\\s+history\\s*:)\\s*((?:cervical|lumbar|thoracic|back|neck)\\s+)?[^.\\n]{0,25}?'+PROC+'[^.\\n]{0,30}','gi'))];
    for(const c of cands){
      /* "s/p" in a post-op note is this operation: count it only when it names an earlier year */
      const yr = (c[0].match(/\b(19\d{2}|20\d{2})\b/)||[])[1];
      if(/^(s\/p|status)/i.test(c[1]) && !(yr && +yr < thisYear)) continue;
      const word = (c[2]||'').trim().toLowerCase(), lvl = c[0].match(/\b([CL])\s?\d\s*[-–\/]/i);
      const r = /cervical|neck/.test(word)||/ACDF/i.test(c[0])||(lvl&&/c/i.test(lvl[1]))? 'Cervical'
              : /lumbar|back/.test(word)||/TLIF|ALIF|PLIF/i.test(c[0])||(lvl&&/l/i.test(lvl[1]))? 'Lumbar' : null;
      const reg = out.region && out.region.v;
      if(r && reg){ put('priorSpine', r===reg? 'Same region' : 'Other region', c[0].trim()); break; }
    }
  }
  const WC="(?:work(?:er|man|men)?(?:'?s'?)?\\s*comp(?:ensation)?|\\bWC\\b|litigation|lawsuit|attorney|legal\\s+(?:claim|case))(?:\\s+(?:claim|case|status))?";
  if((m=t.match(new RegExp(WC+'\\s*[:\\-]\\s*(?:no\\b|none|n\\/a|denies|negative)','i'))) ||
     (m=t.match(/\b(?:not (?:a )?|no |non-?)(?:work(?:er|man|men)?(?:'?s'?)? ?comp(?:ensation)?|\bWC\b|work(?:-related)? injury)|no (?:pending |active )?(?:litigation|lawsuit|legal (?:claim|case)|attorney(?: involvement)?)/i))) put('wcLit','No',m[0]);
  else if((m=t.match(/\bworkers'? ?comp(?:ensation)?\b|\bwork comp\b|\bWC\s*[:\-]\s*(?:yes|open|active|pending)|\blitigation\b|\blawsuit\b|personal injury claim|attorney (?:involved|representing)/i))) put('wcLit','Yes',ikSentence(t,/workers'? ?comp|work comp|\bWC\b|litigation|lawsuit|personal injury claim|attorney/i));
  const negCond = []; let negSrc = '';
  t.split(/[.;\n]+/).forEach(sent=>COND_RE.forEach(([name,re])=>{ const x=sent.match(re); if(x && ikNegated(sent,x.index,x[0].length) && !negCond.includes(name)){ negCond.push(name); if(!negSrc) negSrc=sent.trim(); } }));
  if(negCond.length) put('comorbiditiesNo', negCond, negSrc);
  if((m=t.match(/(?:blood loss|\bEBL\b)\s*(?:of|was|:|-)?\s*(?:minimal|negligible|scant|<\s*10)\b(?!\s*\d)/i))) put('ebl','<50',m[0]);
  else if((m=t.match(/(?:blood loss|\bEBL\b)\s*(?:of|was|:|-)?\s*(?:about |approximately |approx\.? |less than |under |<\s*|~\s*|minimal,? )?(\d+)\s*(?:ml|cc|milli-?liters?)?\b/i))){
    const n=+m[1]; put('ebl', n<50? '<50' : n<=100? '50-100' : n<=250? '100-250' : n<=500? '250-500' : '>500', m[0]);
  }
  if(/\binsulin\b/i.test(t) && !/\b(?:no|not on|denies)\s+insulin/i.test(t)) put('diabetesInsulin','Yes', ikSentence(t,/insulin/i));
}

/* Records from other systems, turned into labelled lines the reader already understands. */
function ikStructured(text, name){
  const s = String(text||'').trim();
  if(/^[{[]/.test(s)){ try{ return ikFhirText(JSON.parse(s)); }catch(e){} }
  if(/<ClinicalDocument|urn:hl7-org:v3/i.test(s)) return ikCcdaText(s);
  if(/\.csv$/i.test(name||'') || (s.split('\n').length>1 && s.split('\n')[0].split(',').length>=3 && !/[.!?]\s/.test(s.split('\n')[0]))) return ikCsvText(s);
  if(/^\s*</.test(s)) return s.replace(/<[^>]+>/g,' ').replace(/[ \t]+/g,' ');
  return s;
}
function ikFhirText(j){
  const res=[]; const walk=o=>{ if(!o||typeof o!=='object') return; if(Array.isArray(o)){ o.forEach(walk); return; }
    if(o.resourceType) res.push(o); if(o.entry) o.entry.forEach(e=>walk(e.resource)); if(o.contained) walk(o.contained); };
  walk(j);
  const L=[], txt=[], cc=c=>c&&(c.text||((c.coding||[])[0]||{}).display)||'';
  res.forEach(r=>{
    if(r.resourceType==='Patient'){
      const n=(r.name||[])[0]||{}; if(n.family||n.given) L.push(`Patient: ${n.family||''}, ${(n.given||[]).join(' ')}`);
      if(r.birthDate) L.push(`DOB: ${r.birthDate}`); if(r.gender) L.push(`Sex: ${r.gender}`);
      (r.telecom||[]).forEach(tc=>{ if(tc.system==='phone') L.push(`Phone: ${tc.value}`); if(tc.system==='email') L.push(`Email: ${tc.value}`); });
      const a=(r.address||[])[0]; if(a) L.push(`Address: ${[...(a.line||[]),a.city,a.state,a.postalCode].filter(Boolean).join(', ')}`);
      (r.identifier||[]).forEach(id=>{ if(/"MR"/.test(JSON.stringify(id.type||{})) || /mrn/i.test(id.system||'')) L.push(`MRN: ${id.value}`); });
      (r.extension||[]).forEach(e=>{ const tx=(e.extension||[]).find(x=>x.url==='text');
        if(/us-core-race/.test(e.url)&&tx) L.push(`Race: ${tx.valueString}`); if(/us-core-ethnicity/.test(e.url)&&tx) L.push(`Ethnicity: ${tx.valueString}`); });
    }
    if(r.resourceType==='Condition' && cc(r.code)){
      if(!L.some(x=>/^Diagnosis:/.test(x)) && /spin|lumbar|cervical|disc|stenosis|radicul|myelopath|spondyl/i.test(cc(r.code))) L.push('Diagnosis: '+cc(r.code));
      else txt.push('History of '+cc(r.code)+'.');
    }
    if(/^Medication(Statement|Request)$/.test(r.resourceType) && cc(r.medicationCodeableConcept)) txt.push('Medication: '+cc(r.medicationCodeableConcept)+'.');
    if(r.resourceType==='Procedure' && cc(r.code)) txt.push('Procedure performed: '+cc(r.code)+(r.performedDateTime? '. Date of surgery: '+r.performedDateTime.slice(0,10) : '')+'.');
    if(r.resourceType==='Coverage'){ const p=(r.payor||[])[0]; if(p&&p.display) L.push('Insurance: '+p.display); }
    if(r.resourceType==='Observation'){
      const t=cc(r.code), vq=r.valueQuantity;
      if(vq && /height/i.test(t)) L.push(`Height: ${vq.value} ${/in/i.test(vq.unit||vq.code||'')?'in':'cm'}`);
      if(vq && /weight/i.test(t)) L.push(`Weight: ${vq.value} ${/lb/i.test(vq.unit||vq.code||'')?'lb':'kg'}`);
      if(/smok|tobacco/i.test(t) && cc(r.valueCodeableConcept)) txt.push(cc(r.valueCodeableConcept)+'.');
    }
    if(r.resourceType==='DocumentReference') (r.content||[]).forEach(c=>{ if(c.attachment&&c.attachment.data){ try{ txt.push(atob(c.attachment.data)); }catch(e){} } });
  });
  return L.join('\n')+'\n'+txt.join('\n');
}
function ikCcdaText(xml){
  let doc; try{ doc=new DOMParser().parseFromString(xml,'application/xml'); }catch(e){ return xml.replace(/<[^>]+>/g,' '); }
  const q=(root,tag)=>root? [...root.getElementsByTagNameNS('*',tag)] : [];
  const one=(root,tag)=>q(root,tag)[0]||null;
  const L=[]; const pr=one(doc,'patientRole'), p=one(pr,'patient');
  if(p){
    const nm=one(p,'name');
    if(nm){ const fam=((one(nm,'family')||{}).textContent||'').trim(); const giv=q(nm,'given').map(g=>g.textContent.trim()).join(' '); L.push(`Patient: ${fam}, ${giv}`); }
    const bt=one(p,'birthTime'), v=bt&&bt.getAttribute('value'); if(v&&v.length>=8) L.push(`DOB: ${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6,8)}`);
    const g=one(p,'administrativeGenderCode'); if(g) L.push('Sex: '+(g.getAttribute('displayName')||g.getAttribute('code')||''));
    const race=one(p,'raceCode'); if(race&&race.getAttribute('displayName')) L.push('Race: '+race.getAttribute('displayName'));
    const eth=one(p,'ethnicGroupCode'); if(eth&&eth.getAttribute('displayName')) L.push('Ethnicity: '+eth.getAttribute('displayName'));
  }
  q(pr,'telecom').forEach(tc=>{ const v=tc.getAttribute('value')||''; if(/^tel:/i.test(v)) L.push('Phone: '+v.slice(4)); if(/^mailto:/i.test(v)) L.push('Email: '+v.slice(7)); });
  const ad=one(pr,'addr'); if(ad){ const parts=['streetAddressLine','city','state','postalCode'].flatMap(tg=>q(ad,tg).map(x=>x.textContent.trim())); if(parts.length) L.push('Address: '+parts.join(', ')); }
  const id=one(pr,'id'); if(id&&id.getAttribute('extension')) L.push('MRN: '+id.getAttribute('extension'));
  const body=q(doc,'section').map(s=>{ const ti=one(s,'title'), tx=one(s,'text');
    return (ti? ti.textContent.trim()+': ' : '') + (tx? tx.textContent.replace(/\s+/g,' ').trim() : ''); }).join('\n');
  return L.join('\n')+'\n'+body;
}
function ikCsvText(s){
  const rows=s.split(/\r?\n/).filter(r=>r.trim()); if(rows.length<2) return s;
  const split=r=>{ const out=[]; let cur='', q=false; for(const ch of r){ if(ch==='"'){ q=!q; continue; } if(ch===','&&!q){ out.push(cur); cur=''; continue; } cur+=ch; } out.push(cur); return out.map(x=>x.trim()); };
  const h=split(rows[0]), v=split(rows[1]);
  const MAP=[[/^(?:patient|full)?\s*name$|^patient$/i,'Patient'],[/last/i,'__last'],[/first/i,'__first'],[/dob|birth/i,'DOB'],[/sex|gender/i,'Sex'],
    [/mrn|chart|record/i,'MRN'],[/phone|mobile|cell/i,'Phone'],[/e-?mail/i,'Email'],[/address|street/i,'Address'],[/insur|payer/i,'Insurance'],
    [/height/i,'Height'],[/weight/i,'Weight'],[/ethnic/i,'Ethnicity'],[/race/i,'Race'],[/referr/i,'Referred by'],[/diagnos|reason|complaint/i,'Reason for visit']];
  let first='', last=''; const L=[];
  h.forEach((col,i)=>{ const val=v[i]; if(!val) return; const hit=MAP.find(([re])=>re.test(col));
    if(!hit){ L.push(`${col}: ${val}`); return; }
    if(hit[1]==='__last') last=val; else if(hit[1]==='__first') first=val; else L.push(`${hit[1]}: ${val}`); });
  if(first||last) L.unshift(`Patient: ${last}, ${first}`);
  return L.join('\n');
}
function ikReadText(file){
  if(file.text) return file.text();
  return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error); r.readAsText(file); });
}
/* Dictation with the browser's own speech recognition (Safari on iPad, Chrome). */
let ikRec = null;
/* Dictation with the browser's own speech recognition (Chrome, Edge, Safari).
   Android Chrome stops after each pause and repeats words in continuous mode, so
   there each phrase is its own short session, restarted until the person taps Stop.
   Returns a controller with stop(), or null where the browser has no recognition
   (Samsung Internet, Firefox). */
function ikDictate(onText, onEnd){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR) return null;
  const android = /Android/i.test(navigator.userAgent||'');
  let final='', wanted=true, cur=null, fatal=null, starts=0;
  const ctl = { stop(){ wanted=false; try{ cur && cur.stop(); }catch(e){} } };
  const start = () => {
    const r = new SR(); cur=r; starts++;
    r.lang='en-US'; r.interimResults=true; r.continuous=!android; r.maxAlternatives=1;
    let session='';
    r.onresult = e => {
      /* read the whole session each time, so nothing is counted twice */
      let interim=''; session='';
      for(let i=0;i<e.results.length;i++){ const x=e.results[i]; if(x.isFinal) session+=x[0].transcript.trim()+' '; else interim+=x[0].transcript; }
      onText(final+session, interim);
    };
    r.onerror = e => { if(e.error!=='no-speech' && e.error!=='aborted'){ fatal=e.error; wanted=false; } };
    r.onend = () => {
      final += session;
      if(wanted && starts<400){ try{ start(); return; }catch(e){ fatal=fatal||'restart'; } }
      onEnd(fatal, final);
    };
    r.start();
  };
  try{ start(); }catch(e){ return null; }
  return ctl;
}
const IK_SAMPLE_DICT = `Operative note dictation. Patient Daniel Brennan, born July 22nd 1971. Date of surgery December 9th 2026. Procedure performed: C5-C6 total disc replacement with Cervical disc A1, and C6-C7 anterior cervical discectomy and fusion with cage and plate. No complications. Estimated blood loss 30 milliliters. Discharged home the same day. Former smoker, 10 pack-years, quit in 2015. Drinks alcohol socially on weekends. No cannabis. History of hypertension and sleep apnea, denies diabetes, no osteoporosis. No prior spine surgery. Not a workers' compensation case. Medications gabapentin, naproxen and atorvastatin. Prior authorization approved.`;
const IK_SAMPLE_FHIR = JSON.stringify({resourceType:'Bundle', type:'collection', entry:[
  {resource:{resourceType:'Patient', identifier:[{type:{coding:[{code:'MR'}]}, value:'NSG-311902'}],
    name:[{family:'Okonkwo', given:['Ada']}], gender:'female', birthDate:'1968-04-09',
    telecom:[{system:'phone', value:'(424) 555-0193'},{system:'email', value:'ada.okonkwo.demo@example.com'}],
    address:[{line:['880 Venice Blvd'], city:'Los Angeles', state:'CA', postalCode:'90015'}],
    extension:[{url:'http://hl7.org/fhir/us/core/StructureDefinition/us-core-race', extension:[{url:'text', valueString:'Black or African American'}]},
               {url:'http://hl7.org/fhir/us/core/StructureDefinition/us-core-ethnicity', extension:[{url:'text', valueString:'Not Hispanic or Latino'}]}]}},
  {resource:{resourceType:'Coverage', payor:[{display:'Medicare'}]}},
  {resource:{resourceType:'Observation', code:{text:'Body height'}, valueQuantity:{value:165, unit:'cm'}}},
  {resource:{resourceType:'Observation', code:{text:'Body weight'}, valueQuantity:{value:72, unit:'kg'}}},
  {resource:{resourceType:'Observation', code:{text:'Tobacco smoking status'}, valueCodeableConcept:{text:'Never smoker'}}},
  {resource:{resourceType:'Condition', code:{text:'Lumbar spinal stenosis with neurogenic claudication, L4-L5'}}},
  {resource:{resourceType:'Condition', code:{text:'Osteopenia'}}},
  {resource:{resourceType:'Condition', code:{text:'Type 2 diabetes mellitus'}}},
  {resource:{resourceType:'MedicationStatement', medicationCodeableConcept:{text:'Metformin 500 mg'}}},
  {resource:{resourceType:'MedicationStatement', medicationCodeableConcept:{text:'Vitamin D3'}}},
  {resource:{resourceType:'Procedure', code:{text:'L4-L5 decompression with facet arthroplasty, Facet system H1'}, performedDateTime:'2026-11-18'}},
]}, null, 2);


/* Put parsed values into the intake. A field the person already typed is kept. */
/* The current patient and the document disagree on name or date of birth:
   returns the document's patient, so the screen can start a new one. */
function ikOtherPatient(cur, found){
  if(!cur) return null;
  const key = n => String(n||'').toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>1).sort().join(' ');
  const nm = found.name && found.name.v, db = found.dob && found.dob.v;
  const nameDiff = nm && cur.name && key(nm) && key(cur.name) && !key(nm).split(' ').some(w=>key(cur.name).split(' ').includes(w));
  const dobDiff = db && cur.dob && db!==cur.dob;
  return (nameDiff || dobDiff)? (nm || db) : null;
}
function ikApply(found, target){
  const T = target || intake;
  T.auto = T.auto||{}; T.docs = T.docs||[];
  let filled=0, kept=0;
  Object.entries(found).forEach(([k,{v,src}])=>{
    if(Array.isArray(v)){
      const before=(T[k]||[]).length; T[k]=[...new Set([...(T[k]||[]), ...v])];
      if(T[k].length>before){ T.auto[k]=src; filled++; } return;
    }
    if(k==='surgery'){
      const S = T.surgery = T.surgery||{date:'',levels:{}}; let n=0;
      Object.entries(v.levels||{}).forEach(([l,L])=>{
        if(!S.levels[l]){ S.levels[l]={...L}; n++; }
        else if(!S.levels[l].device && L.device && S.levels[l].tx===L.tx){ S.levels[l].device=L.device; n++; }
      });
      if(v.date && !S.date){ S.date=v.date; n++; }
      if(n){ T.auto.surgery=src; filled++; } return;
    }
    const cur=T[k];
    /* whatever is already there wins, whether typed or read from an earlier source */
    const filledAlready = cur!=null && String(cur).trim()!=='';
    const isDefault = (k==='language' && cur==='English') || (k==='doctorInCharge' && !T.auto[k] && !T.docs.length);
    if(filledAlready && !isDefault){ if(String(cur)!==v) kept++; return; }
    T[k]=v; T.auto[k]=src; filled++;
  });
  if(T===intake) intakeSave();
  return {filled, kept};
}

