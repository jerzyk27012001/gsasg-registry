/* ============================ FILM VIEWER ============================
   A small DICOM viewer inside the patient record: open films from the record
   or from this device, adjust brightness and contrast, zoom, and measure
   (angle, Cobb angle between two lines, distance in mm when pixel spacing is
   known). Uncompressed DICOM is read here; compressed DICOM is decoded by the
   daikon library, loaded on first use. Films never leave the device in the demo. */
const DCM_STR = new Set(['00280004','00281050','00281051','00281052','00281053','00280030','00181164','00020010','00080060','00080020','00100010','00081030','00180015']);
const DCM_US  = new Set(['00280002','00280010','00280011','00280100','00280101','00280103']);
function dicomParse(ab){
  const dv=new DataView(ab), u8=new Uint8Array(ab);
  if(u8.length<136 || String.fromCharCode(u8[128],u8[129],u8[130],u8[131])!=='DICM') return null;
  const str=(o,l)=>{ let s=''; for(let i=0;i<l && o+i<u8.length;i++) s+=String.fromCharCode(u8[o+i]); return s.replace(/\0/g,'').trim(); };
  const LONG=['OB','OW','OF','SQ','UT','UN','OD','OL','UC','UR','OV','SV','UV'];
  const t={}; let off=132, explicit=true, little=true, ts='', guard=0;
  while(off+8<=u8.length && guard++<20000){
    const meta = dv.getUint16(off,true)===0x0002;
    const le = meta||little, ex = meta||explicit;
    const g=dv.getUint16(off,le), e=dv.getUint16(off+2,le);
    const tag=g.toString(16).padStart(4,'0')+e.toString(16).padStart(4,'0');
    let len, hdr;
    if(ex){ const vr=str(off+4,2); if(LONG.includes(vr)){ len=dv.getUint32(off+8,le); hdr=12; } else { len=dv.getUint16(off+6,le); hdr=8; } }
    else { len=dv.getUint32(off+4,le); hdr=8; }
    const v=off+hdr;
    if(tag==='7fe00010'){ t.pixel={off:v, len: len===0xFFFFFFFF? u8.length-v : len, encapsulated: len===0xFFFFFFFF}; break; }
    if(len===0xFFFFFFFF){ let i=v, found=-1; while(i+8<=u8.length){ if(u8[i]===0xFE&&u8[i+1]===0xFF&&u8[i+2]===0xDD&&u8[i+3]===0xE0){ found=i; break; } i++; } if(found<0) break; off=found+8; continue; }
    if(tag==='00020010'){ ts=str(v,len); explicit = ts!=='1.2.840.10008.1.2'; little = ts!=='1.2.840.10008.1.2.2'; }
    if(DCM_US.has(tag) && len>=2) t[tag]=dv.getUint16(v,le);
    else if(DCM_STR.has(tag)) t[tag]=str(v,len);
    off=v+len;
  }
  const num = (k,i=0) => { const x=t[k]; if(x==null) return null; const n=parseFloat(String(x).split('\\')[i]); return isNaN(n)? null : n; };
  return {ts, little, rows:t['00280010'], cols:t['00280011'], bits:t['00280100']||16, signed:t['00280103']===1, spp:t['00280002']||1,
    photometric:t['00280004']||'MONOCHROME2', slope:num('00281053')??1, intercept:num('00281052')??0,
    wc:num('00281050'), ww:num('00281051'), spacing: num('00280030') ?? num('00181164'),
    modality:t['00080060']||'', studyDate:ikDate(t['00080020']||'')||'', pixel:t.pixel};
}
/* stored pixel values → displayed values, for uncompressed little/big endian */
function dicomPixels(ab, h){
  const n=h.rows*h.cols*h.spp, out=new Float32Array(h.rows*h.cols), dv=new DataView(ab, h.pixel.off);
  for(let i=0;i<h.rows*h.cols;i++){
    let raw;
    if(h.bits===8) raw = dv.getUint8(i*h.spp);
    else raw = h.signed? dv.getInt16(i*2, h.little) : dv.getUint16(i*2, h.little);
    out[i] = raw*h.slope + h.intercept;
  }
  return out;
}
function dicomWindow(vals, h, wc, ww){
  if(wc==null || ww==null){ let lo=Infinity, hi=-Infinity; for(const v of vals){ if(v<lo) lo=v; if(v>hi) hi=v; } wc=(lo+hi)/2; ww=Math.max(1,hi-lo); }
  const lo=wc-ww/2, g=new Uint8ClampedArray(vals.length), inv=h.photometric==='MONOCHROME1';
  for(let i=0;i<vals.length;i++){ let x=Math.round((vals[i]-lo)/ww*255); x=x<0?0:x>255?255:x; g[i]=inv? 255-x : x; }
  return {gray:g, wc, ww};
}
function angleDeg(a,b,c){ /* angle at b between ba and bc */
  const v1=[a.x-b.x,a.y-b.y], v2=[c.x-b.x,c.y-b.y];
  const d=Math.atan2(v1[0]*v2[1]-v1[1]*v2[0], v1[0]*v2[0]+v1[1]*v2[1]);
  return Math.abs(d*180/Math.PI);
}
function cobbDeg(p1,p2,p3,p4){ /* acute angle between line p1p2 and line p3p4 */
  const a1=Math.atan2(p2.y-p1.y,p2.x-p1.x), a2=Math.atan2(p4.y-p3.y,p4.x-p3.x);
  let d=Math.abs(a1-a2)*180/Math.PI % 180; if(d>90) d=180-d; return d;
}
/* Synthetic radiographs for the demo, drawn from the case's own data:
   vertebral bodies, the implants at treated levels, and flexion/extension
   motion at each level. */
function syntheticFilm(c, tp, view){
  const cv=document.createElement('canvas'); cv.width=600; cv.height=800;
  const x=cv.getContext && cv.getContext('2d'); if(!x) return null;
  const lum = c.region==='Lumbar';
  const lv = lum? ['L1','L2','L3','L4','L5','S1'] : ['C2','C3','C4','C5','C6','C7','T1'];
  const g=x.createRadialGradient(300,400,80,300,400,520); g.addColorStop(0,'#2a2f33'); g.addColorStop(1,'#07090a');
  x.fillStyle=g; x.fillRect(0,0,600,800);
  const rom = (c.radio[tp]&&c.radio[tp].rom) || {};
  const H = lum? 92 : 78, W = lum? 150 : 118, gap = lum? 24 : 18;
  /* Each vertebra is a pose: top-centre point and tilt. Anterior is to the
     left (spinous processes point right). Every disc is lordotic, so each
     body is tilted back relative to the one above; flexion takes away half
     the level's range of motion, extension adds half. */
  const step = lum? -6.5 : -3.6;
  const base = (lum? -35 : -14)*Math.PI/180;   /* tilt of S1 / T1, which stays put */
  let ang = 0, cx = 0, cy = 0;
  const pose = [];
  lv.forEach((v,i)=>{
    const seg = i? `${lv[i-1]}-${v}` : null;
    const L = seg && c.levels[seg];
    let mv = 0;
    if(seg){ const r = L && L.tx==='fusion'? 0.5 : (rom[seg] ?? (L && L.tx!=='none'? 7 : 9)); mv = (view==='flexion'? r/2 : view==='extension'? -r/2 : 0); }
    if(i) ang += (step + mv)*Math.PI/180;
    pose.push({v, seg, L, a:ang});
  });
  /* Turn the chain so the bottom vertebra has its fixed tilt, then stack it
     from the top: each disc runs midway between the two tilts. */
  const turn = base - pose[pose.length-1].a;
  pose.forEach((P,i)=>{ P.a += turn;
    if(i){ const U=pose[i-1], m=(U.a+P.a)/2;
      P.cx = U.cx - Math.sin(U.a)*H - Math.sin(m)*gap; P.cy = U.cy + Math.cos(U.a)*H + Math.cos(m)*gap; }
    else { P.cx = 0; P.cy = 0; } });
  /* Pin the bottom vertebra in the same place on every view. */
  const last = pose[pose.length-1], ax = lum? 360 : 285, ay = lum? 650 : 660;
  const dx = ax-last.cx, dy = ay-last.cy; pose.forEach(P=>{ P.cx+=dx; P.cy+=dy; });
  const toW = (P,lx,ly)=>({x:P.cx+lx*Math.cos(P.a)-ly*Math.sin(P.a), y:P.cy+lx*Math.sin(P.a)+ly*Math.cos(P.a)});
  x.filter='blur(1.4px)';
  pose.forEach(P=>{
    x.save(); x.translate(P.cx,P.cy); x.rotate(P.a);
    const body=x.createLinearGradient(-W/2,0,W/2,0); body.addColorStop(0,'#6d7377'); body.addColorStop(.5,'#b9bec1'); body.addColorStop(1,'#7b8185');
    x.fillStyle=body; x.beginPath(); x.roundRect(-W/2,0,W,H,14); x.fill();
    x.fillStyle='#8c9296'; x.beginPath(); x.moveTo(W/2-6,H*0.2); x.lineTo(W/2+70,H*0.45); x.lineTo(W/2+60,H*0.7); x.lineTo(W/2-6,H*0.8); x.fill();
    x.restore();
  });
  x.filter='none';
  const poly = (pts, fill)=>{ x.fillStyle=fill; x.beginPath(); pts.forEach((q,j)=>j? x.lineTo(q.x,q.y) : x.moveTo(q.x,q.y)); x.closePath(); x.fill(); };
  pose.forEach((P,i)=>{
    const L = P.L; if(tp==='pre' || !L || L.tx==='none') return;   /* no implants before surgery */
    const U = pose[i-1], e = W/2-10;
    if(L.tx==='adr'){        /* one plate on each endplate, core between */
      poly([toW(U,-e,H),toW(U,e,H),toW(U,e,H+4),toW(U,-e,H+4)], '#f2f6f7');
      poly([toW(P,-e,-4),toW(P,e,-4),toW(P,e,0),toW(P,-e,0)], '#f2f6f7');
      poly([toW(U,-e+8,H+4),toW(U,e-8,H+4),toW(P,e-8,-4),toW(P,-e+8,-4)], '#9aa3a7');
    } else if(L.tx==='fusion'){   /* cage filling the disc, plate in front */
      poly([toW(U,-e+6,H+1),toW(U,e-14,H+1),toW(P,e-14,-1),toW(P,-e+6,-1)], '#cfd6d9');
      poly([toW(U,-W/2-8,H*0.35),toW(U,-W/2-1,H*0.35),toW(P,-W/2-1,H*0.65),toW(P,-W/2-8,H*0.65)], '#e9eef0');
    } else if(L.tx==='facet'){
      x.save(); x.translate(P.cx,P.cy); x.rotate(P.a); x.fillStyle='#eef3f4'; x.fillRect(W/2+10,-gap-8,46,gap+16); x.fillRect(W/2+20,-H*0.6,8,H*1.2); x.restore();
    }
  });
  /* Endplate corners (anterior, posterior) in image pixels, for measuring. */
  cv.vert = pose.map(P=>({name:P.v, sup:[toW(P,-W/2+8,0), toW(P,W/2-8,0)], inf:[toW(P,-W/2+8,H), toW(P,W/2-8,H)]}));
  x.filter='none';
  const img=x.getImageData(0,0,600,800), d=img.data;
  for(let i=0;i<d.length;i+=4){ const n=(Math.random()-0.5)*18; d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,d[i]+n)); }
  x.putImageData(img,0,0);
  x.fillStyle='#e6e6e6'; x.font='bold 18px sans-serif'; x.fillText(view==='flexion'?'FLEX':view==='extension'?'EXT':'LAT', 24, 40);
  return cv;
}
const FILM_FILES = new Map();   /* uploaded films for this tab: id → {name, canvas|gray, ...} */
function renderFilmViewer(c){
  const wrap = el('div',{class:'fv'});
  const films = [];
  const tps = ['pre', ...RADIO_TPS.filter(k=>k!=='pre' && c.radio[k])].filter((k,i,a)=>a.indexOf(k)===i && (k==='pre' || c.radio[k]));
  tps.slice(-3).forEach(k=>['neutral','flexion','extension'].forEach(v=>films.push({id:`${k}-${v}`, label:`${TP[k].label} · ${v}`, kind:'synthetic', k, v, spacing:0.2})));
  (c.intakeImages||[]).forEach(m=>films.push({id:'ik-'+m.id, label:`${m.timepoint||''} · ${m.label}`, kind:'meta', meta:m}));
  [...FILM_FILES.values()].filter(f=>f.caseId===c.id).forEach(f=>films.push(f));
  let cur = films[0] || null;
  const view = {zoom:1, px:0, py:0, tool:'angle', pts:[], measures:[], wc:null, ww:null};
  const canvas = el('canvas',{class:'fvcv',width:'760',height:'760'});
  const ctx = canvas.getContext && canvas.getContext('2d');
  const readout = el('div',{class:'fvread'});
  const list = el('div',{class:'fvlist'});
  let src = null;   /* {canvas,W,H} for pictures, {vals,hdr,W,H} for DICOM */

  const toImg = e => { const r=canvas.getBoundingClientRect(); const sx=canvas.width/r.width, sy=canvas.height/r.height;
    const cx=(e.clientX-r.left)*sx, cy=(e.clientY-r.top)*sy; return {x:(cx-view.px)/view.zoom, y:(cy-view.py)/view.zoom}; };
  function fit(){ if(!src) return; const w=src.W, h=src.H; view.zoom=Math.min(canvas.width/w, canvas.height/h); view.px=(canvas.width-w*view.zoom)/2; view.py=(canvas.height-h*view.zoom)/2; }
  let baked = null;
  function bake(){
    if(!src || !ctx) return;
    if(src.canvas){ baked=src.canvas; return; }
    const r = dicomWindow(src.vals, src.hdr, view.wc, view.ww); const gray=r.gray;
    if(view.wc==null){ view.wc=r.wc; view.ww=r.ww; }
    const cv=document.createElement('canvas'); cv.width=src.W; cv.height=src.H; const x=cv.getContext('2d'); if(!x) return;
    const im=x.createImageData(src.W,src.H); for(let i=0;i<gray.length;i++){ im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=gray[i]; im.data[i*4+3]=255; }
    x.putImageData(im,0,0); baked=cv;
  }
  function paint(){
    canvas._fv = {view, src};   /* lets scripted demos find landmarks on the film */
    if(!ctx) return;
    ctx.fillStyle='#000'; ctx.fillRect(0,0,canvas.width,canvas.height);
    if(baked){ ctx.imageSmoothingEnabled=true; ctx.drawImage(baked, view.px, view.py, src.W*view.zoom, src.H*view.zoom); }
    const P = p => [view.px+p.x*view.zoom, view.py+p.y*view.zoom];
    const line=(a,b)=>{ ctx.beginPath(); ctx.moveTo(...P(a)); ctx.lineTo(...P(b)); ctx.stroke(); };
    ctx.lineWidth=2; ctx.font='bold 15px sans-serif';
    [...view.measures, view.pts.length? {type:view.tool, pts:view.pts, live:true} : null].filter(Boolean).forEach(m=>{
      ctx.strokeStyle = m.live? '#ffd54a' : '#3fd7a7'; ctx.fillStyle = ctx.strokeStyle;
      m.pts.forEach(p=>{ ctx.beginPath(); ctx.arc(...P(p),4,0,7); ctx.fill(); });
      if(m.type==='angle'){ if(m.pts[1]) line(m.pts[0],m.pts[1]); if(m.pts[2]) line(m.pts[1],m.pts[2]); }
      if(m.type==='cobb'){ if(m.pts[1]) line(m.pts[0],m.pts[1]); if(m.pts[3]) line(m.pts[2],m.pts[3]); }
      if(m.type==='distance' && m.pts[1]) line(m.pts[0],m.pts[1]);
      if(m.value!=null){ const q=P(m.pts[m.pts.length-1]); ctx.fillStyle='#fff'; ctx.fillText(m.text, q[0]+8, q[1]-8); }
    });
  }
  const NEED = {angle:3, cobb:4, distance:2};
  function finish(){
    const p=view.pts, t=view.tool; let value, text;
    if(t==='angle'){ value=angleDeg(p[0],p[1],p[2]); text=value.toFixed(1)+'°'; }
    if(t==='cobb'){ value=cobbDeg(...p); text='Cobb '+value.toFixed(1)+'°'; }
    if(t==='distance'){ const dpx=Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y); const sp=(cur&&cur.spacing)||(src&&src.hdr&&src.hdr.spacing); value= sp? dpx*sp : dpx; text= sp? value.toFixed(1)+' mm' : Math.round(value)+' px'; }
    view.measures.push({type:t, pts:[...p], value, text}); view.pts=[]; paint(); paintRead();
  }
  let drag=null;
  if(ctx){
    canvas.addEventListener('pointerdown',e=>{
      if(!src) return;
      if(view.tool==='pan' || view.tool==='window'){ drag={x:e.clientX,y:e.clientY,px:view.px,py:view.py,wc:view.wc,ww:view.ww}; canvas.setPointerCapture(e.pointerId); return; }
      view.pts.push(toImg(e)); if(view.pts.length>=NEED[view.tool]) finish(); else paint();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag) return;
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      if(view.tool==='pan'){ view.px=drag.px+dx; view.py=drag.py+dy; paint(); }
      else if(view.tool==='window' && src && src.vals){ if(view.wc==null){ const r=dicomWindow(src.vals,src.hdr,null,null); drag.wc=r.wc; drag.ww=r.ww; view.wc=r.wc; view.ww=r.ww; }
        view.ww=Math.max(1,drag.ww+dx*(drag.ww/200)); view.wc=drag.wc+dy*(drag.ww/200); bake(); paint(); paintRead(); }
    });
    canvas.addEventListener('pointerup',()=>{ drag=null; });
    canvas.addEventListener('wheel',e=>{ e.preventDefault(); const f=e.deltaY<0? 1.12 : 1/1.12; const r=canvas.getBoundingClientRect();
      const cx=(e.clientX-r.left)*canvas.width/r.width, cy=(e.clientY-r.top)*canvas.height/r.height;
      view.px=cx-(cx-view.px)*f; view.py=cy-(cy-view.py)*f; view.zoom*=f; paint(); }, {passive:false});
  }
  function paintRead(){
    readout.innerHTML='';
    ikAppend(readout,
      view.measures.length? el('div',{class:'fvms'}, view.measures.map((m,i)=>el('div',{class:'fvm'}, el('b',{}, m.text), el('span',{}, m.type==='cobb'?'between two lines':m.type),
        el('button',{type:'button',class:'x','aria-label':'Delete',onclick:()=>{ view.measures.splice(i,1); paint(); paintRead(); }},'✕')))) : el('div',{class:'hint',style:'margin:0'},'No measurements yet.'),
      src && src.vals ? el('div',{class:'hint',style:'margin:8px 0 0'}, `Window ${Math.round(view.wc??0)} / ${Math.round(view.ww??0)}${src.hdr.modality? ' · '+src.hdr.modality : ''}${src.hdr.spacing? ' · '+src.hdr.spacing+' mm/px' : ''}`) : null,
      view.measures.length? el('button',{class:'btn sm',type:'button',style:'margin-top:10px',onclick:()=>{
        c.filmMeasures = c.filmMeasures||[]; view.measures.forEach(m=>c.filmMeasures.push({film:cur.label, type:m.type, value:+m.value.toFixed(1), text:m.text, at:new Date().toISOString().slice(0,10), by:currentUser.name}));
        logAudit(c,'Measurements saved','Films','—',view.measures.length+' on '+cur.label); toast('Measurements saved to the record'); view.measures=[]; paint(); paintRead(); }},'Save measurements to the record') : null);
  }
  async function load(f){
    cur=f; view.measures=[]; view.pts=[]; view.wc=null; view.ww=null; src=null; baked=null;
    paintList();
    if(f.kind==='synthetic'){ const cv=syntheticFilm(c,f.k,f.v); if(cv) src={canvas:cv, W:cv.width, H:cv.height}; }
    else if(f.kind==='upload'){ src=f.src; if(src.vals && src.hdr.wc!=null && src.hdr.ww){ view.wc=src.hdr.wc; view.ww=src.hdr.ww; } }
    if(src){ fit(); bake(); }
    paint(); paintRead();
  }
  async function openFile(file){
    const id='F'+Date.now().toString(36);
    const isImg = /^image\//.test(file.type||'') && !/dicom/.test(file.type);
    let s=null;
    try{
      if(isImg){
        const url=URL.createObjectURL(file); const img=new Image(); img.src=url; await img.decode();
        const cv=document.createElement('canvas'); cv.width=img.naturalWidth; cv.height=img.naturalHeight; cv.getContext('2d').drawImage(img,0,0); URL.revokeObjectURL(url);
        s={canvas:cv, W:cv.width, H:cv.height};
      } else {
        const ab=await ikBuf(file); const h=dicomParse(ab);
        if(!h) throw new Error('not a DICOM file');
        const plain=['1.2.840.10008.1.2','1.2.840.10008.1.2.1','1.2.840.10008.1.2.2'].includes(h.ts) && !h.pixel.encapsulated;
        if(plain && h.spp===1) s={vals:dicomPixels(ab,h), hdr:h, W:h.cols, H:h.rows};
        else {
          if(!window.daikon) await ikScript('https://cdn.jsdelivr.net/npm/daikon@1.2.46/release/current/daikon-min.js');
          const im=window.daikon.Series.parseImage(new DataView(ab)); const vals=Float32Array.from(im.getInterpretedData());
          s={vals, hdr:{...h, rows:im.getRows(), cols:im.getCols()}, W:im.getCols(), H:im.getRows()};
        }
      }
    }catch(e){ toast('Could not open '+(file.name||'that file')+': '+(e.message||e)); return; }
    const f={id, caseId:c.id, label:file.name||'Film', kind:'upload', src:s, spacing: s.hdr && s.hdr.spacing};
    FILM_FILES.set(id,f); films.push(f); load(f);
  }
  function paintList(){
    list.innerHTML='';
    ikAppend(list,
      films.map(f=>el('button',{type:'button',class:'fvitem','aria-current':String(cur===f),disabled:f.kind==='meta'?'disabled':null,
        onclick:()=>load(f)}, el('b',{}, f.label), el('small',{}, f.kind==='synthetic'? 'Demo film' : f.kind==='meta'? 'Stored on the device that took it' : 'Opened from this device'))),
      el('button',{type:'button',class:'btn sec sm',style:'margin-top:10px;width:100%',onclick:()=>{ const inp=el('input',{type:'file',accept:'.dcm,application/dicom,image/*',style:'display:none'});
        inp.addEventListener('change',()=>{ const f=inp.files&&inp.files[0]; inp.remove(); if(f) openFile(f); }); document.body.append(inp); inp.click(); }},'Open a film from this device'));
  }
  const tools = [['angle','Angle'],['cobb','Cobb'],['distance','Distance'],['pan','Move'],['window','Brightness']];
  const toolbar = el('div',{class:'fvtools'},
    tools.map(([k,t])=>el('button',{type:'button','aria-pressed':String(view.tool===k),onclick:e=>{ view.tool=k; view.pts=[];
      toolbar.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===k))); paint(); },'data-tool':k}, t)),
    el('span',{class:'spacer'}),
    el('button',{type:'button',onclick:()=>{ view.zoom*=1.2; paint(); }},'+'),
    el('button',{type:'button',onclick:()=>{ view.zoom/=1.2; paint(); }},'−'),
    el('button',{type:'button',onclick:()=>{ fit(); view.wc=null; view.ww=null; bake(); paint(); paintRead(); }},'Reset'));
  ikAppend(wrap,
    el('div',{class:'fvgrid'},
      el('div',{}, el('div',{class:'fvhead'},'Films'), list),
      el('div',{}, toolbar, el('div',{class:'fvstage'}, ctx? canvas : el('div',{class:'hint'},'The viewer needs a browser with canvas support.')),
        el('div',{class:'hint',style:'margin:8px 0 0'},'Tap three points for an angle, four for a Cobb angle (two lines), two for a distance. Drag to move or adjust brightness. Demo films are drawn from this record’s data.')),
      el('div',{}, el('div',{class:'fvhead'},'Measurements'), readout,
        (c.filmMeasures||[]).length? el('div',{style:'margin-top:16px'}, el('div',{class:'fvhead'},'Saved on this record'),
          (c.filmMeasures||[]).slice(-6).reverse().map(m=>el('div',{class:'hint',style:'margin:0 0 4px'}, `${m.text} — ${m.film} (${m.at})`))) : null)));
  paintList(); if(cur) load(cur); else { paint(); paintRead(); }
  return wrap;
}

