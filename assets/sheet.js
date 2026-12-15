/* Danish Zaib — zero-dependency Excel (.xlsx) + CSV reader (browser-side upload)
   Uses browser-native DecompressionStream("deflate-raw") — koi library nahi. */
(function(){
"use strict";

// ---------------------------------------------------------------------------
// minimal ZIP reader: central directory -> entries (uncompressed or deflate-raw)
// ---------------------------------------------------------------------------
function readZip(buf){
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  const td = new TextDecoder("utf-8");
  // find EOCD (End Of Central Directory) — signature 0x06054b50, scan from end
  let eocd = -1;
  for(let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--){
    if(dv.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  }
  if(eocd < 0) throw new Error("Ye valid .xlsx (zip) file nahi hai");
  const count = dv.getUint16(eocd + 10, true);
  let off = dv.getUint32(eocd + 16, true);
  const entries = {};
  for(let n = 0; n < count; n++){
    if(dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const csize  = dv.getUint32(off + 20, true);
    const usize  = dv.getUint32(off + 24, true);
    const nlen   = dv.getUint16(off + 28, true);
    const elen   = dv.getUint16(off + 30, true);
    const clen   = dv.getUint16(off + 32, true);
    const lho    = dv.getUint32(off + 42, true);
    const name   = td.decode(u8.subarray(off + 46, off + 46 + nlen));
    // local header: name/extra lengths may differ from central directory
    const lnlen = dv.getUint16(lho + 26, true);
    const lelen = dv.getUint16(lho + 28, true);
    const dataStart = lho + 30 + lnlen + lelen;
    const data = u8.subarray(dataStart, dataStart + csize);
    entries[name] = { method, data, usize };
    off += 46 + nlen + elen + clen;
  }
  return entries;
}

let _dsPromise = null;
function inflateRaw(bytes){
  if(typeof DecompressionStream === "undefined") return Promise.reject(new Error("Is browser mein DecompressionStream nahi hai (purana browser) — CSV use karein"));
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter();
  w.write(bytes); w.close();
  return new Response(ds.readable).arrayBuffer().then(ab => new Uint8Array(ab));
}
function getText(entries, name){
  const e = entries[name]; if(!e) return Promise.resolve(null);
  const td = new TextDecoder("utf-8");
  if(e.method === 0) return Promise.resolve(td.decode(e.data));
  if(e.method === 8) return inflateRaw(e.data).then(b => td.decode(b));
  return Promise.reject(new Error("Unsupported zip method " + e.method));
}

// ---------------------------------------------------------------------------
// xlsx parsing helpers
// ---------------------------------------------------------------------------
function colToIdx(ref){ // "BC12" -> 54
  const m = /^([A-Z]+)/.exec(ref || ""); if(!m) return 0;
  let n = 0; for(const ch of m[1]) n = n*26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function excelSerialToISO(serial){ // 25569 = 1970-01-01 (1900 date system)
  const ms = Math.round((serial - 25569) * 86400000);
  const d = new Date(ms);
  if(isNaN(d)) return "";
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth()+1).padStart(2,"0") + "-" + String(d.getUTCDate()).padStart(2,"0");
}

async function parseXlsx(arrayBuffer){
  const entries = readZip(arrayBuffer);
  const wbXml = await getText(entries, "xl/workbook.xml");
  if(!wbXml) throw new Error(".xlsx ke andar workbook.xml nahi mila");
  const dom = new DOMParser();
  const wb = dom.parseFromString(wbXml, "application/xml");

  // shared strings
  let shared = [];
  const ssText = await getText(entries, "xl/sharedStrings.xml");
  if(ssText){
    const ss = dom.parseFromString(ssText, "application/xml");
    shared = [...ss.getElementsByTagName("si")].map(si => {
      const ts = si.getElementsByTagName("t"); let s = "";
      for(const t of ts) s += t.textContent;
      return s;
    });
  }

  // workbook relationships (r:id -> target)
  const relXml = await getText(entries, "xl/_rels/workbook.xml.rels");
  const rels = {};
  if(relXml){
    const rd = dom.parseFromString(relXml, "application/xml");
    for(const r of rd.getElementsByTagName("Relationship")){
      rels[r.getAttribute("Id")] = r.getAttribute("Target");
    }
  }

  // date-formatted styles (builtin numFmtId 14-22, 45-47 or custom containing d/m/y)
  let dateStyles = new Set();
  const stText = await getText(entries, "xl/styles.xml");
  if(stText){
    const sd = dom.parseFromString(stText, "application/xml");
    const customDate = new Set();
    for(const nf of sd.getElementsByTagName("numFmt")){
      const code = (nf.getAttribute("formatCode")||"").toLowerCase();
      if(/[ymd]/.test(code.replace(/[^a-z]/g,"")) && !/\[/.test(code)) customDate.add(+nf.getAttribute("numFmtId"));
    }
    const cellXfs = sd.getElementsByTagName("cellXfs")[0];
    if(cellXfs){
      const xfs = [...cellXfs.getElementsByTagName("xf")];
      xfs.forEach((xf, i) => {
        const id = +xf.getAttribute("numFmtId");
        if((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || customDate.has(id)) dateStyles.add(i);
      });
    }
  }

  const sheets = [];
  const sheetEls = [...wb.getElementsByTagName("sheet")];
  for(const sh of sheetEls){
    const name = sh.getAttribute("name") || ("Sheet" + (sheets.length+1));
    const rid = sh.getAttribute("r:id") || sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    let target = rels[rid] || ("worksheets/sheet" + (sheets.length+1) + ".xml");
    if(!target.startsWith("xl/")) target = "xl/" + target.replace(/^\//, "");
    let xml = await getText(entries, target);
    if(!xml){
      // fallback: guess by sheet number
      xml = await getText(entries, "xl/worksheets/sheet" + (sheets.length+1) + ".xml");
    }
    if(!xml){ sheets.push({ name, rows: [] }); continue; }

    const doc = dom.parseFromString(xml, "application/xml");
    const rows = [];
    for(const rowEl of doc.getElementsByTagName("row")){
      const cells = [];
      for(const c of rowEl.getElementsByTagName("c")){
        const ref = c.getAttribute("r") || "";
        const ci = ref ? colToIdx(ref) : cells.length;
        const t = c.getAttribute("t");
        const sIdx = c.getAttribute("s");
        let v = "";
        if(t === "inlineStr"){
          const isEl = c.getElementsByTagName("is")[0];
          v = isEl ? [...isEl.getElementsByTagName("t")].map(x=>x.textContent).join("") : "";
        } else if(t === "s"){
          const vEl = c.getElementsByTagName("v")[0];
          v = vEl ? (shared[+vEl.textContent] ?? "") : "";
        } else if(t === "str"){
          const vEl = c.getElementsByTagName("v")[0]; v = vEl ? vEl.textContent : "";
        } else if(t === "b"){
          const vEl = c.getElementsByTagName("v")[0]; v = vEl && vEl.textContent === "1" ? "TRUE" : "FALSE";
        } else {
          const vEl = c.getElementsByTagName("v")[0];
          if(vEl){
            const raw = vEl.textContent;
            if(sIdx!=null && dateStyles.has(+sIdx) && isFinite(+raw)) v = excelSerialToISO(+raw);
            else v = raw;
          }
        }
        cells[ci] = v;
      }
      for(let i=0;i<cells.length;i++) if(cells[i]==null) cells[i] = "";
      rows.push(cells);
    }
    // trim trailing empty columns
    const width = rows.reduce((m,r)=>Math.max(m, r.length), 0);
    const trimmed = rows.map(r => { const o = r.slice(); while(o.length && (o[o.length-1]==="" || o[o.length-1]==null)) o.pop(); return o; });
    sheets.push({ name, rows: trimmed.filter(r => r.some(x => String(x).trim() !== "")) });
  }
  // drop fully-empty sheets
  const nonEmpty = sheets.filter(s => s.rows.length > 0);
  return nonEmpty.length ? nonEmpty : sheets;
}

// ---------------------------------------------------------------------------
// CSV parsing (delimiter auto-detect)
// ---------------------------------------------------------------------------
function parseCSV(text){
  const firstLine = text.split(/\r?\n/)[0] || "";
  const delim = (firstLine.split(";").length > firstLine.split(",").length) ? ";" : ",";
  const out=[]; let row=[], cur="", q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=ch; }
    else if(ch==='"') q=true;
    else if(ch===delim){ row.push(cur); cur=""; }
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(cur); cur=""; if(row.length>1||row[0]!=="") out.push(row); row=[]; }
    else cur+=ch;
  }
  if(cur!=="" || row.length){ row.push(cur); out.push(row); }
  return out.filter(r => r.some(x => String(x).trim() !== ""));
}

async function parseFile(file){
  const name = (file.name || "").toLowerCase();
  const isCSV = name.endsWith(".csv") || name.endsWith(".txt") || name.endsWith(".tsv");
  if(isCSV){
    const text = await file.text();
    const rows = parseCSV(text);
    return [{ name: "CSV", rows }];
  }
  const buf = await file.arrayBuffer();
  // XLSX is a zip: signature PK\x03\x04; old .xls (BIFF) starts with D0 CF 11 E0
  const sig = new Uint8Array(buf.slice(0,4));
  if(sig[0] === 0xD0 && sig[1] === 0xCF && sig[2] === 0x11 && sig[3] === 0xE0){
    throw new Error("Ye purani .xls (Excel 97-2003) file hai. Excel mein kholein → 'Save As' → 'Excel Workbook (.xlsx)' ya 'CSV (Comma delimited)' mein save karke upload karein.");
  }
  return await parseXlsx(buf);
}

window.SheetReader = { parseFile, parseXlsx, parseCSV };
})();
