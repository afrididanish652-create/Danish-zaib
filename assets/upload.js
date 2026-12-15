/* Danish Zaib — Excel / CSV uploader (browser-side, no backend) */
(function(){
"use strict";
const H = window.HR;
const { $, esc, fmtInt } = H;

const LS_KEY = "dz_upload_v1";
let state = { sheets: [], sheetIdx: 0, headerRow: 1, mapping: {}, fileName: "", meta: {} };

// canonical fields we care about (same list as scripts/apply_data.py)
const CANON = {
  employee_id: "Employee ID", name: "Name", gender: "Gender", dob: "Date of birth", age: "Age",
  city: "City", department: "Department", job_title: "Job title", level: "Level / Grade",
  manager_id: "Manager (ID or name)", hire_date: "Hire / Joining date", tenure_years: "Tenure (years)",
  status: "Status", exit_date: "Exit / Leaving date", exit_type: "Exit type", exit_reason: "Exit reason",
  gross_salary: "Gross salary", allowances: "Allowances", bonus: "Bonus", overtime: "Overtime",
  deductions: "Deductions", net_salary: "Net salary", gross_total: "Gross total", comp_ratio: "Compa-ratio",
  work_mode: "Work mode", qualification: "Qualification", source_of_hire: "Source of hire", shift: "Shift",
  performance_score: "Performance score", engagement_score: "Engagement score", attendance_score: "Attendance %",
  last_review_date: "Last review date", leave_balance: "Leave balance", is_high_potential: "High potential",
  retention_risk: "Retention risk", span_of_control: "Span of control", reporting_depth: "Reporting depth",
  contract_expiry: "Contract expiry", email: "Email", phone: "Phone", compliance_flag: "Compliance flag", people_flag: "People flag"
};
const REQUIRED = ["name", "department", "status", "gross_salary"];
const RECOMMENDED = ["employee_id", "hire_date", "exit_date", "manager_id", "level", "city", "gender", "engagement_score", "performance_score", "contract_expiry", "dob", "qualification"];
const DATE_HINTS = /(date|dob|joining|hire|exit|leav|expir|review|birth|lwd|doj)/i;

function headerRowValues(sheet, headerRow){
  return (sheet.rows[headerRow-1] || []).map(h => String(h ?? "").trim());
}
function autoMap(sheet, headerRow){
  const headers = headerRowValues(sheet, headerRow);
  const map = {};
  const usedIdx = new Set();
  headers.forEach((h, i) => {
    const c = H.canonHeader(h);
    if(c && map[c]==null && !usedIdx.has(i)){ map[c] = i; usedIdx.add(i); }
  });
  // heuristic fallback: detect a couple of common ones if alias missed
  headers.forEach((h, i) => {
    if(usedIdx.has(i)) return;
    const l = h.toLowerCase();
    if(map.manager_id==null && /(manager|reporting|reports to|supervisor)/.test(l)){ map.manager_id = i; usedIdx.add(i); }
    else if(map.department==null && /(department|dept|division|unit|function)/.test(l)){ map.department = i; usedIdx.add(i); }
    else if(map.name==null && /(name)/.test(l)){ map.name = i; usedIdx.add(i); }
    else if(map.gross_salary==null && /(salary|gross|pay)/.test(l)){ map.gross_salary = i; usedIdx.add(i); }
  });
  return map;
}
function buildDataset(sheet, headerRow, map){
  const headers = headerRowValues(sheet, headerRow);
  const cols = Object.keys(map).filter(c => map[c]!=null).map(c => c);
  const unmapped = headers.map((h,i)=>({h,i})).filter(x => !Object.values(map).includes(x.i) && x.h);
  const rows = [];
  for(let r = headerRow; r < sheet.rows.length; r++){
    const src = sheet.rows[r];
    if(!src || !src.some(x => String(x ?? "").trim() !== "")) continue;
    const row = cols.map(c => String(src[map[c]] ?? "").trim());
    rows.push(row);
  }
  return { cols, rows, unmapped };
}

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
function ensureModal(){
  let m = $("#upload-modal");
  if(m) return m;
  m = document.createElement("div");
  m.id = "upload-modal";
  m.innerHTML = `
    <div id="up-backdrop" style="position:fixed;inset:0;background:rgba(8,22,18,.55);z-index:60;display:none;place-items:center;padding:16px;overflow:auto">
      <div style="background:#fff;border-radius:16px;max-width:980px;width:100%;max-height:92vh;overflow:auto;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.35)">
        <div class="card-head">
          <div><h3 style="font-size:18px">Apna Excel / CSV upload karein</h3>
          <div class="sub" style="margin:2px 0 0">Data browser mein hi process hota hai — koi server par nahi jata. .xlsx, .csv supported.</div></div>
          <button class="btn sec" id="up-close">Close</button>
        </div>
        <div id="up-body" style="margin-top:14px"></div>
      </div>
    </div>`;
  document.body.appendChild(m);
  $("#up-close").onclick = closeModal;
  $("#up-backdrop").onclick = e => { if(e.target.id === "up-backdrop") closeModal(); };
  return m;
}
function openModal(){
  ensureModal();
  $("#up-backdrop").style.display = "grid";
  renderStep1();
}
function closeModal(){ const b = $("#up-backdrop"); if(b) b.style.display = "none"; }

function renderStep1(err){
  const body = $("#up-body");
  body.innerHTML = `
    ${err ? `<div class="callout bad" style="margin-bottom:12px"><b>Problem:</b> ${esc(err)}</div>` : ""}
    <div style="border:2px dashed #c9d6e2;border-radius:14px;padding:22px;text-align:center;background:#f8fafc">
      <div style="font-size:13.5px;color:#3d4f63;margin-bottom:10px">Excel file yahan drag karein ya button dabayein</div>
      <input type="file" id="up-file" accept=".xlsx,.csv,.txt" style="display:none">
      <button class="btn" id="up-pick">Excel / CSV file choose karein</button>
      <div style="font-size:11.5px;color:var(--muted);margin-top:10px">Purani .xls (97-2003) file Excel mein <b>Save As → .xlsx</b> karke upload karein. Pehli row headers hone chahiye.</div>
    </div>
    <div class="callout info" style="margin-top:12px">
      <b>Zaroori columns:</b> Name, Department, Status (Active/Inactive ya Working/Resigned), Gross Salary.
      <b>Recommended:</b> Joining/Hire Date, Leaving/Exit Date, Manager, Level/Grade, City, Gender, Performance, Engagement, Contract Expiry, DOB.
      Baqi cheezein (age, tenure, flags, span) dashboard khud calculate karega. Column names alag bhi ho to auto-detect ho jate hain.
    </div>
    <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn sec" id="up-csvtip">CSV banane ka tareeqa</button>
    </div>
    <div id="up-tip" class="callout warn" style="margin-top:10px;display:none">
      Excel mein: <b>File → Save As → CSV (Comma delimited)</b> — ya humse .xlsx hi upload karein. <br>
      Dates <b>DD/MM/YYYY</b> ya <b>YYYY-MM-DD</b> dono chalte hain. Status mein Working/Resigned/Left jaise words bhi chalte hain.
    </div>`;
  const fileInput = $("#up-file");
  $("#up-pick").onclick = () => fileInput.click();
  $("#up-csvtip").onclick = () => { const t = $("#up-tip"); t.style.display = t.style.display === "none" ? "block" : "none"; };
  fileInput.onchange = () => { if(fileInput.files[0]) handleFile(fileInput.files[0]); };
  const drop = $(".callout.info")?.parentElement;
  const zone = body.querySelector("div[style*='dashed']");
  ["dragover","dragenter"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.background = "#eef6f3"; }));
  ["dragleave","drop"].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.style.background = "#f8fafc"; }));
  zone.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if(f) handleFile(f); });
}

async function handleFile(file){
  if(!window.SheetReader){ renderStep1("Sheet reader load nahi hua"); return; }
  state.fileName = file.name;
  try{
    const sheets = await window.SheetReader.parseFile(file);
    if(!sheets.length || !sheets[0].rows.length){ renderStep1("File khali hai ya koi readable rows nahi mili"); return; }
    state.sheets = sheets; state.sheetIdx = 0;
    const first = sheets[0];
    state.headerRow = detectHeaderRow(first.rows);
    state.mapping = autoMap(first, state.headerRow);
    renderStep2();
  }catch(err){
    renderStep1(err.message || String(err));
  }
}
function detectHeaderRow(rows){
  // find first row with >= 2 non-empty text cells, capped at first 5 rows
  for(let i = 0; i < Math.min(rows.length, 5); i++){
    const r = rows[i] || [];
    const filled = r.filter(x => String(x ?? "").trim() !== "");
    if(filled.length >= 3) return i + 1;
  }
  return 1;
}

function renderStep2(){
  const sheet = state.sheets[state.sheetIdx];
  const headers = headerRowValues(sheet, state.headerRow);
  const previewRows = sheet.rows.slice(state.headerRow, state.headerRow + 4);
  const ds = buildDataset(sheet, state.headerRow, state.mapping);
  const mappedCanon = new Set(Object.keys(state.mapping).filter(c => state.mapping[c]!=null));
  const missingReq = REQUIRED.filter(c => !mappedCanon.has(c));
  const missingRec = RECOMMENDED.filter(c => !mappedCanon.has(c));

  $("#up-body").innerHTML = `
    <div class="grid g3" style="margin-bottom:12px">
      <div class="field"><label>File</label><div style="font-weight:700;font-size:13px">${esc(state.fileName)}</div></div>
      <div class="field"><label>Sheet</label>
        <select id="up-sheet">${state.sheets.map((s,i)=>`<option value="${i}"${i===state.sheetIdx?" selected":""}>${esc(s.name)} (${s.rows.length} rows)</option>`).join("")}</select></div>
      <div class="field"><label>Header row (headers kis row mein hain?)</label>
        <select id="up-header">${[1,2,3,4,5].filter(n=>n<=sheet.rows.length).map(n=>`<option value="${n}"${n===state.headerRow?" selected":""}>Row ${n}${n===1?" (default)":""}</option>`).join("")}</select></div>
    </div>

    <div class="card" style="box-shadow:none;background:#fbfcfe">
      <h3 style="font-size:13px;margin-bottom:8px">Column mapping <span class="tag">${ds.cols.length} matched · ${ds.unmapped.length} ignored</span></h3>
      <div class="table-wrap" style="max-height:230px">
      <table><thead><tr><th>Your column</th><th>Sample value</th><th>Dashboard field</th></tr></thead><tbody>
        ${headers.map((h,i)=>{
          if(!String(h).trim()) return "";
          const canon = Object.keys(state.mapping).find(c => state.mapping[c] === i);
          const sample = previewRows[0] ? previewRows[0][i] : "";
          return `<tr>
            <td><b>${esc(h)}</b></td>
            <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis">${esc(sample ?? "")}</td>
            <td><select data-map-idx="${i}" style="border:1px solid var(--line);border-radius:7px;padding:3px 6px;max-width:190px">
              <option value="">— ignore —</option>
              ${Object.entries(CANON).map(([k,label])=>`<option value="${k}"${canon===k?" selected":""}>${esc(label)}${REQUIRED.includes(k)?" *":""}</option>`).join("")}
            </select></td></tr>`;
        }).join("")}
      </tbody></table></div>
    </div>

    <div style="margin-top:12px">${missingReq.length
      ? `<div class="callout bad"><b>Ye zaroori fields map nahi hue:</b> ${missingReq.map(k=>esc(CANON[k])).join(", ")} — inke bina dashboard adhura rahega. Upar mapping dropdown se select karein.</div>`
      : `<div class="callout info"><b>Zaroori fields sab map ho gaye.</b> ${missingRec.length ? "Optional: " + missingRec.map(k=>esc(CANON[k])).join(", ") + " map nahi hue — theek hai, dashboard auto-derive karega (ya wo section off rahega)." : "Saare recommended fields bhi mapped hain."}</div>`}
    </div>

    <div class="card" style="box-shadow:none;margin-top:12px">
      <h3 style="font-size:13px;margin-bottom:8px">Preview <span class="tag">first ${previewRows.length} rows · ${ds.rows.length} total</span></h3>
      <div class="table-wrap" style="max-height:220px">
        <table><thead><tr>${ds.cols.map(c=>`<th>${esc(CANON[c]||c)}</th>`).join("")}</tr></thead>
        <tbody>${previewRows.map(r=>`<tr>${ds.cols.map(c=>`<td>${esc(r[state.mapping[c]] ?? "")}</td>`).join("")}</tr>`).join("")}</tbody></table>
      </div>
    </div>

    <div class="grid g3" style="margin-top:14px">
      <div class="field"><label>Company name (header mein dikhega)</label><input id="up-company" placeholder="Danish Zaib Logistics" value="${esc(state.meta.company || (H.STORE.meta && H.STORE.meta.company) || "")}" style="min-width:0;width:100%"></div>
      <div class="field"><label>Annual revenue PKR (optional — payroll/revenue KPI)</label><input id="up-revenue" type="number" placeholder="3120000000" value="${esc(state.meta.annual_revenue_pkr || "")}" style="min-width:0;width:100%"></div>
      <div class="field"><label>Data as-of date</label><input id="up-date" type="date" value="${esc(state.meta.generated_on || (new Date()).toISOString().slice(0,10))}" style="min-width:0;width:100%"></div>
    </div>

    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;align-items:center">
      <button class="btn" id="up-apply" ${missingReq.length?"disabled style='opacity:.5;cursor:not-allowed'":""}>Dashboard par apply karein</button>
      <button class="btn sec" id="up-back">← Doosri file</button>
      ${H.getStore && H.getStore().rows && H.getStore().rows.length ? `<button class="btn sec" id="up-clear">Demo data wapas laayein</button>` : ""}
      <span style="font-size:11.5px;color:var(--muted)">Apply ke baad data is browser mein save ho jata hai (localStorage) — refresh par bhi rehta hai.</span>
    </div>`;

  $("#up-sheet").onchange = e => { state.sheetIdx = +e.target.value; const s = state.sheets[state.sheetIdx]; state.headerRow = detectHeaderRow(s.rows); state.mapping = autoMap(s, state.headerRow); renderStep2(); };
  $("#up-header").onchange = e => { state.headerRow = +e.target.value; state.mapping = autoMap(sheet, state.headerRow); renderStep2(); };
  document.querySelectorAll("#up-body select[data-map-idx]").forEach(sel => {
    sel.onchange = () => {
      const idx = +sel.dataset.mapIdx, val = sel.value;
      // remove any existing mapping to this idx or canonical
      Object.keys(state.mapping).forEach(c => { if(state.mapping[c] === idx || (val && c === val)) delete state.mapping[c]; });
      if(val) state.mapping[val] = idx;
      renderStep2();
    };
  });
  $("#up-back").onclick = () => { renderStep1(); };
  $("#up-clear").onclick = () => { try{ localStorage.removeItem(LS_KEY); }catch(e){} location.reload(); };
  $("#up-apply").onclick = () => {
    state.meta = {
      company: ($("#up-company").value || "").trim() || "My Company",
      annual_revenue_pkr: Number($("#up-revenue").value) || 0,
      generated_on: $("#up-date").value || (new Date()).toISOString().slice(0,10),
      currency: "PKR", sector: "", country: "Pakistan",
      note: "Uploaded from " + state.fileName
    };
    const dataset = buildDataset(sheet, state.headerRow, state.mapping);
    H.setData(dataset.cols, dataset.rows, state.meta);
    try{ localStorage.setItem(LS_KEY, JSON.stringify({ columns: dataset.cols, rows: dataset.rows, meta: state.meta })); }catch(e){ /* quota / file:// */ }
    if(window.HR_UI) window.HR_UI.refreshAll();
    closeModal();
    // success toast
    const toast = document.createElement("div");
    toast.className = "callout info";
    toast.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:70;box-shadow:0 8px 30px rgba(0,0,0,.2);max-width:340px";
    toast.innerHTML = `<b>Data apply ho gaya</b> — ${fmtInt(dataset.rows.length)} rows load hui. ${dataset.unmapped.length ? dataset.unmapped.length + " columns ignore kiye gaye." : ""}`;
    document.body.appendChild(toast);
    setTimeout(()=>toast.remove(), 5000);
  };
}

// ---------------------------------------------------------------------------
// header button + boot hook
// ---------------------------------------------------------------------------
function attachHeaderButton(){
  const meta = document.querySelector(".top-meta");
  if(!meta || $("#upload-open")) return;
  const btn = document.createElement("button");
  btn.className = "btn-ghost";
  btn.id = "upload-open";
  btn.textContent = "⬆ Excel / CSV upload";
  btn.onclick = openModal;
  meta.insertBefore(btn, meta.firstChild);
}
window.Upload = {
  afterBoot: function(){ attachHeaderButton(); },
  open: openModal,
  _handleFile: handleFile
};
document.addEventListener("DOMContentLoaded", attachHeaderButton);
})();
