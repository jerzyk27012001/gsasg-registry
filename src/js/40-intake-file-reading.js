/* ---------- reading files (libraries load on first use, files stay on the device) ---------- */
function ikScript(src){
  return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=src; s.onload=res;
    s.onerror=()=>rej(new Error('Could not load '+src.split('/').slice(0,5).join('/'))); document.head.append(s); });
}
async function ikOcr(source, onProg){
  if(!window.Tesseract) await ikScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const r = await window.Tesseract.recognize(source,'eng',{logger:m=>{ if(m.status==='recognizing text' && onProg) onProg(m.progress); }});
  return ikOcrFix(r.data.text||'');
}
/* Text read from an image has predictable slips: letters swapped for look-alikes in
   short medical abbreviations, and spaces inserted after dots. Fixed only for text
   that came from an image, never for typed or pasted text. */
function ikOcrFix(text){
  return String(text||'')
    .replace(/[¢©]/g,'C')
    .replace(/\bH[I1l|]N\b/g,'HTN').replace(/\bHT[MH]\b/g,'HTN')
    .replace(/\b(no|denies|PMH:?|hx of|history of)\s+[O0]M(2?)\b/gi,(x,a,b)=>a+' DM'+b).replace(/\b[O0]M2\b/g,'DM2').replace(/\bT2[O0]M\b/g,'T2DM')
    .replace(/\b[DJ][O0]B\b/g,'DOB').replace(/\bM[R]N\b/g,'MRN').replace(/\bE[B8]L\b/g,'EBL')
    .replace(/(\d)\s?[1I|]l?bs?\b/g,'$1 lb')
    .replace(/([A-Za-z0-9._%+\-])\.\s+([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g,'$1.$2')
    .replace(/([A-Za-z0-9._%+\-]+)\s+@\s*([A-Za-z0-9.\-]+\.[A-Za-z]{2,})/g,'$1@$2');
}
/* Join the text pieces of a PDF page by where they sit. Many PDFs (Google Docs,
   Word, EHR printouts) split one word or number into several pieces, so pieces
   that touch are joined directly, a normal gap becomes one space, a wide gap
   (between columns) two spaces, and a step down the page a new line. */
function ikPdfJoin(items){
  const its = items.filter(it=>it && typeof it.str==='string' && it.transform)
    .map(it=>({s:it.str, x:it.transform[4], y:it.transform[5], w:it.width||0,
      fs: Math.abs(it.transform[3]) || Math.abs(it.transform[0]) || 10, eol: !!it.hasEOL}));
  let out='', last=null;
  for(const it of its){
    if(last){
      const fs = Math.max(4, Math.min(last.fs, it.fs) || 10);
      if(Math.abs(it.y-last.y) > fs*0.5) out += '\n';
      else {
        const gap = it.x - (last.x + last.w);
        if(gap > fs*1.5) out += '  ';
        else if(gap > fs*0.15 && !/\s$/.test(out) && !/^\s/.test(it.s)) out += ' ';
      }
    }
    out += it.s;
    if(it.s || it.w) last = it;
    if(it.eol && !it.s) { out += '\n'; last = null; }
  }
  return out.replace(/[ \t]+\n/g,'\n');
}
async function ikPdf(file, onProg){
  const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
  const pdfjs = await import(/* webpackIgnore: true */ base+'pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = base+'pdf.worker.min.mjs';
  const doc = await pdfjs.getDocument({data:await ikBuf(file)}).promise;
  let s='';
  for(let i=1;i<=Math.min(doc.numPages,8);i++){
    const p=await doc.getPage(i); const c=await p.getTextContent();
    s += ikPdfJoin(c.items) + '\n';
  }
  if(s.replace(/\s/g,'').length>=40) return s;
  /* a scanned PDF has no text layer: render page 1 and read it */
  const p=await doc.getPage(1); const vp=p.getViewport({scale:2});
  const cv=document.createElement('canvas'); cv.width=vp.width; cv.height=vp.height;
  await p.render({canvasContext:cv.getContext('2d'), viewport:vp}).promise;
  return ikOcr(cv, onProg);
}
function ikBuf(blob){
  if(blob.arrayBuffer) return blob.arrayBuffer();
  return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error); r.readAsArrayBuffer(blob); });
}
/* Minimal DICOM header reader: modality, study date and whether a patient
   name is present. Good enough to label the film; the server does the rest. */
async function ikDicom(file){
  const ab = await ikBuf(file.slice(0, Math.min(file.size, 1024*1024)));
  const dv = new DataView(ab), u8 = new Uint8Array(ab);
  if(u8.length<136 || String.fromCharCode(u8[128],u8[129],u8[130],u8[131])!=='DICM') return null;
  const str=(o,l)=>{ let s=''; for(let i=0;i<l && o+i<u8.length;i++) s+=String.fromCharCode(u8[o+i]); return s.replace(/\0/g,'').trim(); };
  const LONG=['OB','OW','OF','SQ','UT','UN','OD','OL','UC','UR','OV','SV','UV'];
  const want={'00080020':'studyDate','00080060':'modality','00081030':'studyDesc','00180015':'bodyPart','00100010':'patientName'};
  const out={}; let off=132, explicit=true, little=true, guard=0;
  while(off+8<=u8.length && guard++<4000){
    const meta = dv.getUint16(off,true)===0x0002;
    const le = meta||little, ex = meta||explicit;
    const g=dv.getUint16(off,le), e=dv.getUint16(off+2,le);
    const tag=g.toString(16).padStart(4,'0')+e.toString(16).padStart(4,'0');
    if(tag==='7fe00010') break;
    let len, hdr;
    if(ex){ const vr=str(off+4,2); if(LONG.includes(vr)){ if(off+12>u8.length) break; len=dv.getUint32(off+8,le); hdr=12; } else { len=dv.getUint16(off+6,le); hdr=8; } }
    else { len=dv.getUint32(off+4,le); hdr=8; }
    const v=off+hdr;
    if(len===0xFFFFFFFF){            /* undefined length: skip to the sequence delimiter */
      let i=v, found=-1;
      while(i+8<=u8.length){ if(u8[i]===0xFE&&u8[i+1]===0xFF&&u8[i+2]===0xDD&&u8[i+3]===0xE0){ found=i; break; } i++; }
      if(found<0) break; off=found+8; continue;
    }
    if(tag==='00020010'){ const ts=str(v,len); explicit = ts!=='1.2.840.10008.1.2'; little = ts!=='1.2.840.10008.1.2.2'; }
    if(want[tag]) out[want[tag]]=str(v,len);
    off=v+len;
  }
  return {modality:out.modality||'', studyDate:ikDate(out.studyDate||'')||'', studyDesc:out.studyDesc||'',
    bodyPart:out.bodyPart||'', hasName:!!(out.patientName && out.patientName.replace(/[\^\s]/g,''))};
}
async function ikAddImage(file, slot, label){
  const id='IMG-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const meta={id, slot, label, timepoint:intake.timepoint, name:file.name||'photo', size:file.size||0,
    kind:'photo', added:new Date().toISOString()};
  const isDcm = /\.dcm$/i.test(file.name||'') || file.type==='application/dicom' || (!file.type && file.size>132);
  if(isDcm){
    let h=null; try{ h=await ikDicom(file); }catch(e){}
    if(h){ Object.assign(meta,{kind:'dicom', modality:h.modality, studyDate:h.studyDate, studyDesc:h.studyDesc, hasName:h.hasName});
      if(h.studyDate && !intake.studyDate){ intake.studyDate=h.studyDate; intake.auto.studyDate='DICOM header of '+(file.name||'file'); } }
  }
  if(meta.kind==='photo' && !/^image\//.test(file.type||'')) meta.kind='file';
  if(!meta.studyDate && intake.studyDate) meta.studyDate=intake.studyDate;
  INTAKE_FILES.set(id,{file, url: meta.kind==='photo' && URL.createObjectURL? URL.createObjectURL(file) : null});
  if(slot!=='other') intake.images = intake.images.filter(x=>!(x.slot===slot && x.timepoint===intake.timepoint));
  intake.images.push(meta);
  intakeSave();
}

