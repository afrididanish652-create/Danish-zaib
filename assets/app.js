/* Danish Zaib HR Command Center — data layer, metrics, charts (no dependencies) */
(function(){
"use strict";

// ---------------------------------------------------------------------------
// 0. tiny helpers
// ---------------------------------------------------------------------------
const $  = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const fmtInt = n => (n==null || isNaN(n)) ? "–" : Math.round(n).toLocaleString("en-US");
const fmt = n => (n==null || isNaN(n)) ? "–" : (Math.round(n*10)/10).toLocaleString("en-US", {maximumFractionDigits:1});
const fmtPct = (n, d=1) => (n==null || isNaN(n)) ? "–" : (Math.round(n*10**d)/10**d).toFixed(d) + "%";
function fmtPKR(n){
  if(n==null || isNaN(n)) return "–";
  const a = Math.abs(n);
  if(a >= 1e9) return "PKR " + fmt(n/1e9) + "B";
  if(a >= 1e7) return "PKR " + fmt(n/1e7) + " Cr";   // 1 crore = 10 million
  if(a >= 1e5) return "PKR " + fmt(n/1e5) + " L";    // 1 lakh = 100k
  return "PKR " + fmtInt(n);
}
const fmtPKRfull = n => "PKR " + fmtInt(n);
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const daysBetween = (a,b) => Math.round((b - a) / 86400000);
const pct = (part, whole) => whole ? (part/whole*100) : 0;

// color scale helpers (green -> amber -> red). v: 0 = good, 1 = bad
function heatBg(v){
  if(v==null || isNaN(v)) return "#f1f4f8";
  const t = Math.max(0, Math.min(1, v));
  let r,g,b;
  if(t < .5){ const k = t/.5; r = 231+(253-231)*k; g = 245+(243-245)*k; b = 238+(227-238)*k; }
  else { const k = (t-.5)/.5; r = 253; g = 243+(232-243)*k; b = 227+(230-227)*k; }
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}
function heatText(v){ return (v!=null && v>.62) ? "#7a2318" : "#12202f"; }

// ---------------------------------------------------------------------------
// 1. DATA LOADING — embedded (file://) or live fetch from /data
// ---------------------------------------------------------------------------
const STORE = { meta:null, events:null, columns:[], rows:[] };

function rowsFromObjects(objs){
  const columns = STORE.columns.length ? STORE.columns : Object.keys(objs[0]||{});
  return objs.map(o => columns.map(c => o[c] ?? ""));
}
function fromEmbed(embed){
  STORE.meta = embed.meta || {};
  STORE.events = embed.events || {};
  STORE.columns = embed.columns || [];
  STORE.rows = embed.rows || [];
}
function fromCSV(text, meta, events){
  // RFC-4180-ish parser (handles quotes, commas, newlines)
  const out=[]; let row=[], cur="", q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){ if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=ch; }
    else if(ch==='"') q=true;
    else if(ch===','){ row.push(cur); cur=""; }
    else if(ch==='\n'||ch==='\r'){ if(ch==='\r'&&text[i+1]==='\n') i++; row.push(cur); cur=""; if(row.length>1||row[0]!=="") out.push(row); row=[]; }
    else cur+=ch;
  }
  if(cur!=="" || row.length){ row.push(cur); out.push(row); }
  const header = out.shift().map(h=>h.replace(/^\uFEFF/,"").trim());
  STORE.columns = header;
  STORE.rows = out.filter(r=>r.length===header.length);
  STORE.meta = meta || STORE.meta || {};
  STORE.events = events || STORE.events || {};
}

async function boot(){
  if(window.HR_EMBED){ fromEmbed(window.HR_EMBED); }
  else {
    try{
      const [csv, meta, events] = await Promise.all([
        fetch("data/employee_master.csv").then(r=>{ if(!r.ok) throw new Error("csv"); return r.text(); }),
        fetch("data/meta.json").then(r=>r.json()).catch(()=>({})),
        fetch("data/hr_events.json").then(r=>r.json()).catch(()=>({})),
      ]);
      fromCSV(csv, meta, events);
    }catch(err){
      document.body.insertAdjacentHTML("afterbegin",
        `<div class="callout bad" style="margin:20px">Data load failed. Serve this folder (e.g. <code>python3 -m http.server</code>) or open the pre-built <code>index.html</code> that has data embedded.</div>`);
      return;
    }
  }
  normalise();
  if(window.initUI) window.initUI();
}

// ---------------------------------------------------------------------------
// 2. RECORD NORMALISATION + FILTERS
// ---------------------------------------------------------------------------
const TODAY = () => new Date((STORE.meta.generated_on || new Date().toISOString().slice(0,10)) + "T00:00:00");
let ROWS = []; // normalised objects (all employees)

const num = v => (v==="" || v==null) ? null : Number(v);
const splitFlags = v => (v||"").split(";").map(s=>s.trim()).filter(Boolean);

function normalise(){
  const idx = Object.fromEntries(STORE.columns.map((c,i)=>[c,i]));
  const get = (r,c) => idx[c]==null ? "" : (r[idx[c]] ?? "");
  ROWS = STORE.rows.map(r => {
    const o = {};
    STORE.columns.forEach((c,i)=> o[c] = (r[i] ?? "").toString().trim());
    o.age = num(o.age); o.tenure_years = num(o.tenure_years);
    o.gross_salary = num(o.gross_salary)||0; o.gross_total = num(o.gross_total)||0;
    o.allowances = num(o.allowances)||0; o.bonus = num(o.bonus)||0; o.overtime = num(o.overtime)||0;
    o.net_salary = num(o.net_salary)||0; o.comp_ratio = num(o.comp_ratio);
    o.performance_score = num(o.performance_score); o.engagement_score = num(o.engagement_score);
    o.attendance_score = num(o.attendance_score); o.leave_balance = num(o.leave_balance);
    o.span_of_control = num(o.span_of_control)||0; o.reporting_depth = num(o.reporting_depth)||0;
    o.compliance_flags = splitFlags(o.compliance_flag);
    o.people_flags = splitFlags(o.people_flag);
    o._index = idx;
    return o;
  });
  // manager names lookup
  const byId = Object.fromEntries(ROWS.map(r=>[r.employee_id, r]));
  ROWS.forEach(r => { r.manager_name = r.manager_id && byId[r.manager_id] ? byId[r.manager_id].name : ""; });
}

let FILTERS = { dept:"", city:"", level:"", status:"", q:"" };
let VIEW = [];       // filtered rows
let YTD = null;      // anchor date

function applyFilters(){
  VIEW = ROWS.filter(r =>
    (FILTERS.dept==="" || r.department===FILTERS.dept) &&
    (FILTERS.city==="" || r.city===FILTERS.city) &&
    (FILTERS.level==="" || r.level===FILTERS.level) &&
    (FILTERS.status==="" || r.status===FILTERS.status) &&
    (!FILTERS.q || (r.name+" "+r.employee_id+" "+r.job_title+" "+r.department).toLowerCase().includes(FILTERS.q.toLowerCase()))
  );
}
const activeOf = rows => rows.filter(r=>r.status==="Active");
// base view for KPIs: ignores the Status filter so attrition always sees leavers
function baseView(){
  return ROWS.filter(r =>
    (FILTERS.dept==="" || r.department===FILTERS.dept) &&
    (FILTERS.city==="" || r.city===FILTERS.city) &&
    (FILTERS.level==="" || r.level===FILTERS.level) &&
    (!FILTERS.q || (r.name+" "+r.employee_id+" "+r.job_title+" "+r.department).toLowerCase().includes(FILTERS.q.toLowerCase()))
  );
}

// ---------------------------------------------------------------------------
// 3. METRICS (all computed from filtered VIEW unless noted)
// ---------------------------------------------------------------------------
function metrics(rows){
  const act = activeOf(rows);
  const today = TODAY();
  const d12 = new Date(today); d12.setFullYear(d12.getFullYear()-1);
  const leavers12 = rows.filter(r => r.status==="Inactive" && r.exit_date && new Date(r.exit_date) >= d12 && new Date(r.exit_date) <= today);
  const avgHead = act.length + leavers12.length/2;
  const voluntary12 = leavers12.filter(r=>r.exit_type==="Voluntary").length;
  const hires12 = rows.filter(r => r.hire_date && new Date(r.hire_date) >= d12 && new Date(r.hire_date) <= today);

  const payrollAnnual = act.reduce((s,r)=> s + r.gross_total*12, 0);
  const revenue = STORE.meta.annual_revenue_pkr || 0;
  const salarySum = act.reduce((s,r)=> s + r.gross_salary, 0);

  const engScores = act.map(r=>r.engagement_score).filter(v=>v!=null);
  const perfScores = act.map(r=>r.performance_score).filter(v=>v!=null);
  const attScores = act.map(r=>r.attendance_score).filter(v=>v!=null);
  const tenures = act.map(r=>r.tenure_years).filter(v=>v!=null);

  const leaving = act.filter(r=>r.exit_date && new Date(r.exit_date) >= d12); // active with a future exit date (if any)
  const hiRisk = act.filter(r=>r.retention_risk==="High");
  const medRisk = act.filter(r=>r.retention_risk==="Medium");

  const expiring = act.filter(r=>r.contract_expiry && r.contract_expiry >= isoDate(today) && r.contract_expiry <= isoDate(addDays(today,90)));
  const expired = act.filter(r=>r.contract_expiry && r.contract_expiry < isoDate(today));

  return {
    headcount: act.length,
    total: rows.length,
    leavers12: leavers12.length,
    voluntary12,
    hires12: hires12.length,
    attritionPct: avgHead ? leavers12.length/avgHead*100 : 0,
    voluntaryPct: avgHead ? voluntary12/avgHead*100 : 0,
    avgTenure: tenures.length ? tenures.reduce((a,b)=>a+b,0)/tenures.length : null,
    avgEng: engScores.length ? engScores.reduce((a,b)=>a+b,0)/engScores.length : null,
    avgPerf: perfScores.length ? perfScores.reduce((a,b)=>a+b,0)/perfScores.length : null,
    avgAtt: attScores.length ? attScores.reduce((a,b)=>a+b,0)/attScores.length : null,
    payrollAnnual, avgPayrollMonthly: act.length ? payrollAnnual/12/act.length : 0,
    avgGross: act.length ? salarySum/act.length : 0,
    payrollToRevenue: revenue ? payrollAnnual/revenue*100 : null,
    revPerEmp: act.length && revenue ? revenue/act.length : null,
    revenue,
    highRisk: hiRisk.length, medRisk: medRisk.length,
    hipo: act.filter(r=>r.is_high_potential==="Yes").length,
    expiring: expiring.length, expired: expired.length,
    flagCount: act.filter(r=>r.compliance_flags.length||r.people_flags.length).length,
    leaveTotal: act.reduce((s,r)=> s + (r.leave_balance||0), 0),
  };
}

// ---------------------------------------------------------------------------
// 4. date utils
// ---------------------------------------------------------------------------
function isoDate(d){ return d.toISOString().slice(0,10); }
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function monthKey(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); }
function monthLabel(key){ const [y,m]=key.split("-"); return MONTHS[+m-1]+" "+String(y).slice(2); }

// last N months (YYYY-MM) ending at anchor date's month
function lastMonths(anchor, n){
  const out=[]; const d=new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  for(let i=n-1;i>=0;i--){ const x=new Date(d.getFullYear(), d.getMonth()-i, 1); out.push(monthKey(x)); }
  return out;
}

// ---------------------------------------------------------------------------
// 5. SVG chart helpers (viewBox-based, responsive text via measure trick)
// ---------------------------------------------------------------------------
let chartSeq = 0;
const CHART_W = { single: 560, wide: 1100, tall: 260 };

function svgOpen(w, h, cls="chart"){
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">`;
}
function niceMax(v){
  if(!v || v<=0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v/p;
  const m = n<=1?1:n<=1.2?1.2:n<=1.5?1.5:n<=2?2:n<=2.5?2.5:n<=3?3:n<=4?4:n<=5?5:n<=6?6:n<=8?8:10;
  return m*p;
}
function svgText(x,y,str,opts={}){
  const {anchor="start", size=11, fill="#5f7085", weight=400, rot=0, cls=""} = opts;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${fill}" font-weight="${weight}"${rot?` transform="rotate(${rot} ${x} ${y})"`:""}${cls?` class="${cls}"`:""}>${esc(str)}</text>`;
}

/** horizontal bar list: items [{label, value, color?, note?, sub?}] */
function hbars(items, opts={}){
  if(!items.length) return `<div class="empty">No data for current filter</div>`;
  const {w=560, rowH=30, labelW=opts.labelW||170, max=Math.max(...items.map(i=>i.value), 1),
         color="#1b8a6b", valueFmt=fmtInt, sorted=true} = opts;
  let list = [...items];
  if(sorted) list.sort((a,b)=>b.value-a.value);
  const h = list.length*rowH + 10;
  const plotW = w - labelW - 78;
  let s = svgOpen(w, h);
  list.forEach((it,i)=>{
    const y = i*rowH + 6;
    const bw = Math.max(2, (it.value/max)*plotW);
    const c = typeof color==="function" ? color(it) : (it.color || color);
    s += svgText(labelW-8, y+rowH/2+4, it.label, {anchor:"end", size:11.5, fill:"#26374a", weight:600});
    s += `<rect x="${labelW}" y="${y+5}" width="${plotW}" height="${rowH-13}" rx="4" fill="#eef2f6"/>`;
    s += `<rect x="${labelW}" y="${y+5}" width="${bw}" height="${rowH-13}" rx="4" fill="${c}"/>`;
    s += svgText(labelW + plotW + 6, y+rowH/2+4, valueFmt(it.value), {size:11.5, fill:"#12202f", weight:700});
  });
  return s + "</svg>";
}

/** vertical columns: items [{label, value, color?}], optional line series `line:[{label,value}]` */
function columns(items, opts={}){
  if(!items.length) return `<div class="empty">No data for current filter</div>`;
  const {w=560, h=240, color="#1b8a6b", valueFmt=fmtInt, yMax=null, showValues=true, rotateLabels=false,
         line=null, lineColor="#c98a1b", lineFmt=fmt, yTitle=""} = opts;
  const padL=46, padR=14, padT=22, padB=rotateLabels?52:32;
  const iw = w-padL-padR, ih = h-padT-padB;
  const maxV = yMax || niceMax(Math.max(...items.map(i=>i.value), ...(line||[]).map(l=>l.value), 1));
  const y = v => padT + ih - (v/maxV)*ih;
  const step = iw/items.length;
  const bw = Math.min(38, Math.max(6, step*0.58));
  let s = svgOpen(w,h);
  // grid + y ticks
  const ticks = 4;
  for(let t=0;t<=ticks;t++){
    const v = maxV*t/ticks, yy = y(v);
    s += `<line x1="${padL}" y1="${yy}" x2="${w-padR}" y2="${yy}" stroke="#e8edf2" stroke-width="1"/>`;
    s += svgText(padL-6, yy+3.5, valueFmt(v), {anchor:"end", size:10, fill:"#8a97a8"});
  }
  if(yTitle) s += svgText(padL, 12, yTitle, {size:10, fill:"#8a97a8"});
  items.forEach((it,i)=>{
    const cx = padL + step*i + step/2;
    const bh = Math.max(0, (it.value/maxV)*ih);
    const c = it.color || color;
    s += `<rect x="${cx-bw/2}" y="${y(it.value)}" width="${bw}" height="${bh}" rx="3" fill="${c}" opacity=".92"/>`;
    if(showValues && items.length<=16) s += svgText(cx, y(it.value)-5, valueFmt(it.value), {anchor:"middle", size:10, fill:"#26374a", weight:700});
    if(rotateLabels) s += svgText(cx+2, padT+ih+12, it.label, {anchor:"end", size:10, fill:"#5f7085", rot:-32});
    else s += svgText(cx, padT+ih+16, it.label, {anchor:"middle", size:10.5, fill:"#5f7085"});
  });
  if(line && line.length){
    const pts = line.map((l,i)=>{
      const cx = padL + step*i + step/2;
      return [cx, y(l.value)];
    });
    s += `<polyline fill="none" stroke="${lineColor}" stroke-width="2" stroke-linejoin="round" points="${pts.map(p=>p.join(",")).join(" ")}"/>`;
    pts.forEach((p,i)=>{
      s += `<circle cx="${p[0]}" cy="${p[1]}" r="3.2" fill="#fff" stroke="${lineColor}" stroke-width="2"/>`;
    });
    if(items.length<=14) pts.forEach((p,i)=> s += svgText(p[0], p[1]-8, lineFmt(line[i].value), {anchor:"middle", size:9.5, fill:lineColor, weight:700}));
  }
  return s + "</svg>";
}

/** grouped columns: groups [{label, values:[v1,v2..]}], series [{name,color}] */
function groupedColumns(groups, series, opts={}){
  if(!groups.length) return `<div class="empty">No data for current filter</div>`;
  const {w=560, h=240, valueFmt=fmtInt, rotateLabels=false, showLegend=true} = opts;
  const padL=46,padR=14,padT=16,padB=rotateLabels?54:34;
  const iw=w-padL-padR, ih=h-padT-padB;
  const maxV = niceMax(Math.max(...groups.flatMap(g=>g.values),1));
  const y = v => padT+ih-(v/maxV)*ih;
  const step = iw/groups.length;
  const k = series.length;
  const bw = Math.min(26, Math.max(4, (step*0.72)/k));
  let s = svgOpen(w,h);
  for(let t=0;t<=4;t++){
    const v=maxV*t/4, yy=y(v);
    s += `<line x1="${padL}" y1="${yy}" x2="${w-padR}" y2="${yy}" stroke="#e8edf2"/>`;
    s += svgText(padL-6, yy+3.5, valueFmt(v), {anchor:"end", size:10, fill:"#8a97a8"});
  }
  groups.forEach((g,i)=>{
    const cx = padL + step*i + step/2;
    g.values.forEach((v,j)=>{
      const x = cx - (k*bw)/2 + j*bw;
      const bh = Math.max(0,(v/maxV)*ih);
      s += `<rect x="${x}" y="${y(v)}" width="${bw-1}" height="${bh}" rx="2" fill="${series[j].color}" opacity=".92"/>`;
    });
    if(rotateLabels) s += svgText(cx+2, padT+ih+12, g.label, {anchor:"end", size:10, fill:"#5f7085", rot:-32});
    else s += svgText(cx, padT+ih+16, g.label, {anchor:"middle", size:10.5, fill:"#5f7085"});
  });
  s += "</svg>";
  if(showLegend) s += legend(series.map(x=>({label:x.name,color:x.color})));
  return s;
}

/** 100% stacked single bar: segments [{label,value,color}] */
function stackedBar(segments, opts={}){
  const {w=560, h=64, showLegend=true, valueFmt=fmtInt} = opts;
  const total = segments.reduce((s,x)=>s+x.value,0) || 1;
  let x = 0; let s = svgOpen(w,h);
  s += `<rect x="0" y="8" width="${w}" height="26" rx="7" fill="#eef2f6"/>`;
  segments.forEach(seg=>{
    const sw = (seg.value/total)*w;
    if(sw>0){
      s += `<rect x="${x}" y="8" width="${Math.max(0,sw-1.5)}" height="26" rx="5" fill="${seg.color}"><title>${esc(seg.label)}: ${valueFmt(seg.value)} (${fmtPct(seg.value/total*100)})</title></rect>`;
      if(sw > 44) s += svgText(x+sw/2, 25, fmtPct(seg.value/total*100,0), {anchor:"middle", size:10.5, fill:"#fff", weight:700});
      x += sw;
    }
  });
  s += "</svg>";
  if(showLegend) s += legend(segments.map(x=>({label:`${x.label} · ${valueFmt(x.value)}`, color:x.color})));
  return s;
}

/** scatter: points [{x,y,label,color?,r?}] */
function scatter(points, opts={}){
  if(!points.length) return `<div class="empty">No data for current filter</div>`;
  const {w=560, h=260, xLabel="", yLabel="", color="#1b8a6b", colorFn=null, xFmt=fmt, yFmt=fmt} = opts;
  const padL=50,padR=18,padT=26,padB=38;
  const iw=w-padL-padR, ih=h-padT-padB;
  const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
  let dMinX=Math.min(...xs), dMaxX=Math.max(...xs), dMinY=Math.min(...ys), dMaxY=Math.max(...ys);
  if(dMinX===dMaxX){ dMinX-=1; dMaxX+=1; } if(dMinY===dMaxY){ dMinY-=1; dMaxY+=1; }
  dMinX=opts.xMin ?? (dMinX-(dMaxX-dMinX)*0.06); dMaxX=opts.xMax ?? (dMaxX+(dMaxX-dMinX)*0.06);
  dMinY=opts.yMin ?? (dMinY-(dMaxY-dMinY)*0.08); dMaxY=opts.yMax ?? (dMaxY+(dMaxY-dMinY)*0.10);
  const px = v => padL + ((v-dMinX)/(dMaxX-dMinX))*iw;
  const py = v => padT + ih - ((v-dMinY)/(dMaxY-dMinY))*ih;
  let s = svgOpen(w,h);
  for(let t=0;t<=4;t++){
    const yy = padT+ih-(t/4)*ih;
    s += `<line x1="${padL}" y1="${yy}" x2="${w-padR}" y2="${yy}" stroke="#e8edf2"/>`;
    s += svgText(padL-6, yy+3.5, yFmt(dMinY+(dMaxY-dMinY)*t/4), {anchor:"end", size:10, fill:"#8a97a8"});
    const xx = padL+(t/4)*iw;
    s += svgText(xx, padT+ih+14, xFmt(dMinX+(dMaxX-dMinX)*t/4), {anchor:"middle", size:10, fill:"#8a97a8"});
  }
  if(xLabel) s += svgText(w-padR, h-8, xLabel, {anchor:"end", size:10, fill:"#8a97a8"});
  if(yLabel) s += svgText(padL, 14, yLabel, {size:10, fill:"#8a97a8"});
  points.forEach(p=>{
    const c = colorFn ? colorFn(p) : (p.color || color);
    s += `<circle cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="${p.r||5}" fill="${c}" opacity=".78" stroke="#fff" stroke-width=".8"><title>${esc(p.label)}</title></circle>`;
  });
  return s + "</svg>";
}

/** histogram: values[], opts {bins, labels:[..]} -> columns */
function histogram(values, opts={}){
  const {bins=[[0,1],[1,2],[2,3],[3,4],[4,5]], labels=null, ...rest} = opts;
  const items = bins.map((b,i)=>({
    label: labels ? labels[i] : `${b[0]}–${b[1]}`,
    value: values.filter(v=>v!=null && v>=b[0] && (i===bins.length-1 ? v<=b[1] : v<b[1])).length,
    color: opts.colors ? opts.colors[i] : undefined,
  }));
  return columns(items, {...rest, showValues:true});
}

/** simple line chart: series [{name,color,values:[..]}], labels[] */
function lineChart(labels, series, opts={}){
  const {w=560,h=230,valueFmt=fmt, yMax=null, yMin=null} = opts;
  const padL=44,padR=14,padT=16,padB=32;
  const iw=w-padL-padR, ih=h-padT-padB;
  const all = series.flatMap(s=>s.values).filter(v=>v!=null);
  if(!all.length) return `<div class="empty">No data for current filter</div>`;
  const maxV = yMax ?? niceMax(Math.max(...all,1));
  const minV = yMin ?? Math.min(0, Math.min(...all));
  const x = i => labels.length>1 ? padL + (i/(labels.length-1))*iw : padL+iw/2;
  const y = v => padT + ih - ((v-minV)/(maxV-minV))*ih;
  let s = svgOpen(w,h);
  for(let t=0;t<=4;t++){
    const v = minV+(maxV-minV)*t/4, yy=y(v);
    s += `<line x1="${padL}" y1="${yy}" x2="${w-padR}" y2="${yy}" stroke="#e8edf2"/>`;
    s += svgText(padL-6, yy+3.5, valueFmt(v), {anchor:"end", size:10, fill:"#8a97a8"});
  }
  const every = Math.ceil(labels.length/9);
  labels.forEach((lb,i)=>{ if(i%every===0||i===labels.length-1) s += svgText(x(i), h-10, lb, {anchor:"middle", size:10, fill:"#5f7085"}); });
  series.forEach(se=>{
    const pts = se.values.map((v,i)=> v==null?null:[x(i),y(v)]).filter(Boolean);
    if(!pts.length) return;
    s += `<polyline fill="none" stroke="${se.color}" stroke-width="2.2" stroke-linejoin="round" points="${pts.map(p=>p.join(",")).join(" ")}"${se.dash?` stroke-dasharray="5 4"`:""}/>`;
    pts.forEach(p=> s += `<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="#fff" stroke="${se.color}" stroke-width="1.8"/>`);
  });
  s += "</svg>";
  if(series.length>1) s += legend(series.map(x=>({label:x.name,color:x.color})));
  return s;
}

function donut(segments, opts={}){
  const {size=170, thickness=26, centerLabel="", centerSub="", showLegend=true} = opts;
  const total = segments.reduce((s,x)=>s+x.value,0)||1;
  const r = size/2, ir = r-thickness, cx=r, cy=r;
  let a0 = -Math.PI/2, paths="";
  segments.forEach(seg=>{
    const frac = seg.value/total; const a1 = a0 + frac*Math.PI*2;
    const large = frac>0.5?1:0;
    if(frac>0.0001){
      const x0=cx+r*Math.cos(a0), y0=cy+r*Math.sin(a0), x1=cx+r*Math.cos(a1), y1=cy+r*Math.sin(a1);
      const xi0=cx+ir*Math.cos(a1), yi0=cy+ir*Math.sin(a1), xi1=cx+ir*Math.cos(a0), yi1=cy+ir*Math.sin(a0);
      paths += `<path d="M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${xi0},${yi0} A${ir},${ir} 0 ${large} 0 ${xi1},${yi1} Z" fill="${seg.color}"><title>${esc(seg.label)}: ${fmtInt(seg.value)} (${fmtPct(frac*100)})</title></path>`;
    }
    a0=a1;
  });
  let s = `<svg class="chart" viewBox="0 0 ${size} ${size}" style="max-width:${size}px;width:100%">${paths}`;
  if(centerLabel) s += svgText(cx, cy+ (centerSub?0:4), centerLabel, {anchor:"middle", size:20, fill:"#12202f", weight:800});
  if(centerSub) s += svgText(cx, cy+16, centerSub, {anchor:"middle", size:10, fill:"#5f7085"});
  s += "</svg>";
  if(showLegend) s += legend(segments.map(x=>({label:`${x.label} · ${fmtInt(x.value)}`, color:x.color})));
  return s;
}

function legend(items){
  return `<div class="legend">${items.map(i=>`<span><i style="background:${i.color}"></i>${esc(i.label)}</span>`).join("")}</div>`;
}

// ---------------------------------------------------------------------------
// 6. small UI helpers
// ---------------------------------------------------------------------------
function scoreBar(v, max=100, color="#1b8a6b"){
  const w = Math.max(0, Math.min(100, v/max*100));
  return `<div style="background:#eef2f6;border-radius:999px;height:6px;min-width:60px"><div style="width:${w}%;height:6px;border-radius:999px;background:${color}"></div></div>`;
}
function riskChip(r){
  if(r==="High") return `<span class="chip red">High</span>`;
  if(r==="Medium") return `<span class="chip amber">Medium</span>`;
  if(r==="Low") return `<span class="chip green">Low</span>`;
  return `<span class="chip">–</span>`;
}
function critFoot(text){
  return `<details class="card-foot"><summary>Critically dekhein — kya galat ho sakta hai?</summary><div class="crit">${text}</div></details>`;
}
function statBox(label, value, sub=""){
  return `<div><div style="font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:700">${esc(label)}</div><div style="font-size:17px;font-weight:800;margin-top:1px">${value}</div><div style="font-size:11px;color:var(--muted)">${sub}</div></div>`;
}

// simple sorting for tables
function sortRows(rows, key, dir){
  return [...rows].sort((a,b)=>{
    let va=a[key], vb=b[key];
    if(va===""||va==null) va = dir==="asc"? Infinity : -Infinity;
    if(vb===""||vb==null) vb = dir==="asc"? Infinity : -Infinity;
    if(typeof va==="number" && typeof vb==="number") return dir==="asc"?va-vb:vb-va;
    return dir==="asc" ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
  });
}

// expose
window.HR = { $, $$, esc, fmtInt, fmt, fmtPct, fmtPKR, fmtPKRfull, MONTHS, daysBetween, pct, heatBg, heatText,
  STORE, ROWS:()=>ROWS, VIEW:()=>VIEW, FILTERS:()=>FILTERS, applyFilters:()=>applyFilters(), activeOf, baseView, metrics,
  TODAY, isoDate, addDays, monthKey, monthLabel, lastMonths, svgOpen, niceMax, svgText, hbars, columns,
  groupedColumns, stackedBar, scatter, histogram, lineChart, donut, legend, scoreBar, riskChip, critFoot,
  statBox, sortRows, normalise, boot, setFilters:(f)=>{ Object.assign(FILTERS,f); } };

document.addEventListener("DOMContentLoaded", boot);
})();
