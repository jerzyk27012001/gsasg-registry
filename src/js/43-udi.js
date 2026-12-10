/* ============================ UDI ============================
   Implant labels carry a UDI in one of two US-accredited formats:
   GS1 (AI 01 = device identifier, 17 = expiry, 10 = lot, 21 = serial) and
   HIBCC (+ labeler code, product code, unit of measure, then /$$… lot and
   expiry, closed by a mod-43 check character). The reader below handles both,
   in the bracketed print form and the raw form a scanner returns. */
function ymd(s){ /* YYMMDD → YYYY-MM-DD, day 00 = end of month */
  if(!/^\d{6}$/.test(s||'')) return '';
  const y=2000+(+s.slice(0,2)), m=+s.slice(2,4); let d=+s.slice(4,6);
  if(!m || m>12) return '';
  if(!d) d=new Date(y,m,0).getDate();
  return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
function gtinValid(g){
  if(!/^\d{14}$/.test(g)) return false;
  const sum=[...g.slice(0,13)].reduce((a,c,i)=>a+(+c)*(i%2? 1 : 3),0);
  return (10-sum%10)%10 === +g[13];
}
const HIBC_SET='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
function hibcCheck(s){ return HIBC_SET[[...s].reduce((a,c)=>a+Math.max(0,HIBC_SET.indexOf(c)),0)%43]; }
function udiParse(raw){
  let s=String(raw||'').trim().replace(/^\*|\*$/g,'').replace(/^\][A-Za-z]\d/,'');
  if(!s) return null;
  if(s[0]==='+'){
    const body=s.slice(0,-1), chk=s.slice(-1);
    const valid = hibcCheck(body)===chk;
    const slash=body.indexOf('/');
    const prim = slash>=0? body.slice(1,slash) : body.slice(1);
    const sec  = slash>=0? body.slice(slash+1) : '';
    const out={scheme:'HIBCC', raw:s, valid, lic:prim.slice(0,4), pcn:prim.slice(4,-1), uom:prim.slice(-1), lot:'', serial:'', expiry:''};
    out.di = '+'+out.lic+out.pcn+out.uom;
    if(sec.startsWith('$$')){
      let r=sec.slice(2);
      const f=r[0];
      if(/[01]/.test(f) && /^\d{4}/.test(r)){ out.expiry = ymd(r.slice(2,4)+r.slice(0,2)+'00'); r=r.slice(4); }
      else if(f==='2'){ const x=r.slice(1,7); out.expiry=ymd(x.slice(4,6)+x.slice(0,2)+x.slice(2,4)); r=r.slice(7); }
      else if(f==='3'){ out.expiry=ymd(r.slice(1,7)); r=r.slice(7); }
      else if(f==='4'){ out.expiry=ymd(r.slice(1,7)); r=r.slice(9); }
      else if(f==='5'||f==='6'){ const y=2000+(+r.slice(1,3)), j=+r.slice(3,6); const dt=new Date(y,0,j); out.expiry=dt.toISOString().slice(0,10); r=r.slice(f==='5'? 6 : 8); }
      else if(f==='7'){ r=r.slice(1); }
      out.lot=r;
    } else if(sec.startsWith('$+')) out.serial=sec.slice(2);
    else if(sec.startsWith('$')) out.lot=sec.slice(1);
    else if(sec && /^\d{5}/.test(sec)){ const y=2000+(+sec.slice(0,2)), j=+sec.slice(2,5); out.expiry=new Date(y,0,j).toISOString().slice(0,10); out.lot=sec.slice(5); }
    return out;
  }
  const ai={};
  if(/^\(\d{2,4}\)/.test(s)){ const re=/\((\d{2,4})\)([^(]*)/g; let m; while((m=re.exec(s))) ai[m[1]]=m[2].trim(); }
  else {
    const GS='\x1d'; let i=0; const FIX={'01':14,'11':6,'13':6,'15':6,'17':6};
    s=s.replace(/[\u001d]/g,GS);
    while(i<s.length){
      if(s[i]===GS){ i++; continue; }
      const k=s.substr(i,2); i+=2;
      if(FIX[k]){ ai[k]=s.substr(i,FIX[k]); i+=FIX[k]; }
      else if(k==='10'||k==='21'){ let j=s.indexOf(GS,i); if(j<0) j=s.length; ai[k]=s.slice(i,j).slice(0,20); i=j; }
      else break;
    }
  }
  if(!ai['01']) return null;
  return {scheme:'GS1', raw:s, di:ai['01'], gtin:ai['01'], valid:gtinValid(ai['01']),
    expiry:ymd(ai['17']), made:ymd(ai['11']), lot:ai['10']||'', serial:ai['21']||''};
}
/* Demo catalog: made-up identifiers standing in for an AccessGUDID lookup. */
const UDI_CATALOG = [
  {di:'00999900010014', device:'Cervical disc A1', tx:'adr', size:'15 × 17 mm, height 5 mm'},
  {di:'00999900010021', device:'ACDF cage + plate', tx:'fusion', size:'14 × 12 mm, height 7 mm'},
  {di:'00999900030012', device:'Cervical disc C1', tx:'adr', size:'Medium, height 6 mm'},
  {di:'00999900020013', device:'Cervical disc B1', tx:'adr', size:'7 × 16 mm'},
  {di:'00999900040011', device:'Cervical disc D1', tx:'adr', size:'Medium, 6 mm'},
  {di:'00999900030036', device:'Lumbar disc C3', tx:'adr', size:'Medium, 10 mm, 6° lordosis'},
  {di:'+H123FACT214', device:'Facet system H1', tx:'facet', size:'Size 2, 14 mm'},
  {di:'+H124ISPD121', device:'Interspinous device L1', tx:'interspinous', size:'12 mm'},
  {di:'+H125ACDF071', device:'ACDF cage + plate', tx:'fusion', size:'PEEK cage, height 7 mm'},
];
function udiLookup(p){
  if(!p) return null;
  const hit = UDI_CATALOG.find(x=>x.di===p.di);
  return hit? {...hit, source:'demo catalog'} : null;
}
/* Live lookup in the FDA's AccessGUDID when the browser can reach it. */
async function udiLookupLive(p){
  try{
    const r = await fetch('https://accessgudid.nlm.nih.gov/api/v3/devices/lookup.json?udi='+encodeURIComponent(p.raw));
    if(!r.ok) return null;
    const j = await r.json(); const dv = j && j.gudid && j.gudid.device;
    if(!dv) return null;
    return {device: dv.brandName || dv.deviceDescription || '', mfr: dv.companyName||'', size: dv.versionModelNumber||'', source:'AccessGUDID'};
  }catch(e){ return null; }
}
/* Barcodes from a photo: the browser's own reader where it exists, otherwise ZXing
   (loaded on first use). Implant labels use GS1 DataMatrix, GS1-128 or HIBC Code 128/39. */
async function ikScan(file){
  if('BarcodeDetector' in window){
    try{
      const det = new window.BarcodeDetector({formats:['data_matrix','code_128','code_39','qr_code']});
      const bmp = await createImageBitmap(file);
      const res = await det.detect(bmp);
      if(res.length) return res.map(r=>r.rawValue);
    }catch(e){}
  }
  if(!window.ZXing) await ikScript('https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js');
  const url = URL.createObjectURL(file);
  try{
    const img = new Image(); img.src=url; await img.decode();
    const hints = new Map(); hints.set(window.ZXing.DecodeHintType.TRY_HARDER, true);
    const reader = new window.ZXing.BrowserMultiFormatReader(hints);
    const r = await reader.decodeFromImageElement(img);
    return r? [r.getText()] : [];
  } finally { URL.revokeObjectURL(url); }
}

