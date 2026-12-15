/* Danish Zaib HR Command Center — views & renderers (uses window.HR helpers from app.js) */
(function(){
"use strict";
const H = window.HR;
const { $, $$, esc, fmtInt, fmt, fmtPct, fmtPKR, fmtPKRfull, MONTHS, heatBg, heatText, scoreBar, riskChip, critFoot, statBox } = H;

const C = { green:"#1b8a6b", teal:"#0f5c4b", gold:"#c98a1b", red:"#c0392b", blue:"#3b6fb6",
  purple:"#7a5ea8", slate:"#7b8a9c", pink:"#c2608a", gray:"#aab6c4", light:"#dfe6ee" };

let TAB = "exec";
let sortState = { key:"employee_id", dir:"asc" };
let page = 1; const PAGE_SIZE = 50;

// ---------------------------------------------------------------------------
// shared derivations
// ---------------------------------------------------------------------------
const active = rows => rows.filter(r=>r.status==="Active");
const leaverRows = (rows, months=12) => {
  const today = H.TODAY(); const from = new Date(today); from.setMonth(from.getMonth()-months);
  return rows.filter(r=>r.status==="Inactive" && r.exit_date && new Date(r.exit_date)>=from && new Date(r.exit_date)<=today);
};

function groupBy(rows, fn){ const m=new Map(); rows.forEach(r=>{const k=fn(r); if(!m.has(k)) m.set(k,[]); m.get(k).push(r);}); return m; }
function sum(arr, fn){ return arr.reduce((s,x)=>s+fn(x),0); }
function avg(arr, fn){ const v=arr.map(fn).filter(x=>x!=null&&!isNaN(x)); return v.length? v.reduce((a,b)=>a+b,0)/v.length : null; }

// dept scorecard rows (used in many tabs)
function deptStats(base){
  const today = H.TODAY();
  const d12 = new Date(today); d12.setFullYear(d12.getFullYear()-1);
  const out = [];
  const byDept = groupBy(base, r=>r.department);
  byDept.forEach((rows, dept)=>{
    const act = active(rows);
    const lv = leaverRows(rows, 12);
    const avgHead = act.length + lv.length/2;
    const payroll = sum(act, r=>r.gross_total*12);
    const exp90 = act.filter(r=>r.contract_expiry && r.contract_expiry <= H.isoDate(H.addDays(today,90))).length;
    out.push({
      dept, active: act.length, total: rows.length,
      avgPay: avg(act, r=>r.gross_total),
      payrollAnnual: payroll,
      payrollPct: sum(act, r=>r.gross_total*12) / (H.STORE.meta.annual_revenue_pkr||1) * 100,
      avgTenure: avg(act, r=>r.tenure_years),
      attrition12: avgHead ? lv.length/avgHead*100 : 0,
      leavers12: lv.length,
      avgEng: avg(act, r=>r.engagement_score),
      avgPerf: avg(act, r=>r.performance_score),
      avgAtt: avg(act, r=>r.attendance_score),
      hiRisk: act.filter(r=>r.retention_risk==="High").length,
      hipo: act.filter(r=>r.is_high_potential==="Yes").length,
      openFlags: act.filter(r=>r.compliance_flags.length||r.people_flags.length).length,
      expiring90: exp90,
      spanWide: act.filter(r=>r.people_flags.some(f=>f.startsWith("Span too wide"))).length,
      missingMgr: act.filter(r=>r.people_flags.includes("No manager assigned")).length,
    });
  });
  return out.sort((a,b)=>b.active-a.active);
}

// ============================================================================
// TAB 1 — EXECUTIVE SUMMARY
// ============================================================================
function renderExec(){
  const el = $("#page-exec"); if(!el) return;
  const base = H.baseView(), m = H.metrics(base);
  const meta = H.STORE.meta;
  const today = H.TODAY();

  const kpi = (cls, label, value, sub, crit) =>
    `<div class="card kpi ${cls}"><span class="bar"></span>${crit?`<span class="crit-dot" title="${esc(crit)}">⚠</span>`:""}
      <div class="label">${esc(label)}</div><div class="value">${value}</div><div class="delta">${sub}</div></div>`;

  // --- KPI row 1
  const kpis = [
    kpi("", "Active Headcount", fmtInt(m.headcount), `of ${fmtInt(m.total)} total records · ${m.hires12} hires in last 12m`, "Headcount = Active status only. Contractor / daily-wage staff shamil nahi."),
    kpi(m.attritionPct>18?"bad":m.attritionPct>12?"warn":"", "Attrition Rate (12m)", fmtPct(m.attritionPct), `${m.leavers12} leavers · ${fmtPct(m.voluntaryPct)} voluntary`, "Simple average-headcount method: leavers ÷ avg headcount. Seasonality adjust nahi ki gayi."),
    kpi("gold", "Annual Payroll", fmtPKR(m.payrollAnnual), `${fmtPKR(m.avgPayrollMonthly)} / employee / month`, "Gross + allowances + bonus + overtime ka 12x. Benefits, EOBI employer share, gratuity shamil nahi."),
    kpi("", "Payroll → Revenue", m.payrollToRevenue==null?"–":fmtPct(m.payrollToRevenue), `Revenue per employee ${fmtPKR(m.revPerEmp)}`, "Revenue figure management-provided hai (meta.json). Verify karein — warna ratio misleading hai."),
    kpi(m.avgEng==null?"":(m.avgEng<55?"bad":m.avgEng<68?"warn":""), "Avg Engagement", m.avgEng==null?"–":fmt(m.avgEng,1)+`<small>/100</small>`, `${m.highRisk} high-risk · ${m.medRisk} medium-risk`, "Survey response rate critical hai — agar <60% response to ye number biased hai."),
    kpi("", "Avg Tenure", m.avgTenure==null?"–":fmt(m.avgTenure,1)+`<small> yrs</small>`, `High-potentials: ${m.hipo}`, "Tenure = hire date se aaj tak, active employees only."),
    kpi(m.flagCount?"warn":"", "Data / Compliance Flags", fmtInt(m.flagCount), `Employees with ≥1 flag · ${m.expired} contracts expired`, "Flags = salary band breaches + org issues + missing fields."),
    kpi("", "Contracts Expiring ≤90d", fmtInt(m.expiring), `Expired already: ${fmtInt(m.expired)}`, "Contract expiry field se; dates sheet se verify karein."),
  ].join("");

  // --- attrition trend last 12 months
  const months = H.lastMonths(today, 12);
  const leaversAll = base.filter(r=>r.status==="Inactive" && r.exit_date);
  const hiresAll = base.filter(r=>r.hire_date);
  const exitsByM = months.map(mk => leaversAll.filter(r=>H.monthKey(new Date(r.exit_date))===mk).length);
  const hiresByM = months.map(mk => hiresAll.filter(r=>H.monthKey(new Date(r.hire_date))===mk).length);
  let running = m.headcount + leaversAll.filter(r=>H.monthKey(new Date(r.exit_date))>=months[0]).length - hiresAll.filter(r=>H.monthKey(new Date(r.hire_date))>=months[0]).length;
  const hcLine = [];
  // estimate headcount at each month end by walking hires/exits from current backwards is complex; use approximate:
  let hcNow = m.headcount;
  const hcByM = [];
  for(let i=months.length-1;i>=0;i--){
    hcByM[i] = hcNow;
    hcNow = hcNow - hiresByM[i] + exitsByM[i]; // reverse: remove additions, add back exits
  }

  const trendLabels = months.map(H.monthLabel);
  const trend = H.lineChart(trendLabels, [
    { name:"Hires", color:C.green, values:hiresByM },
    { name:"Exits", color:C.red, values:exitsByM },
  ], { w:560, h:230, valueFmt:fmtInt });

  const hcTrend = H.lineChart(trendLabels, [
    { name:"Headcount (est.)", color:C.teal, values:hcByM }
  ], { w:560, h:200, valueFmt:fmtInt });

  // --- latest month snapshot table
  const lastM = months[months.length-1];
  const openReqs = (H.STORE.events && H.STORE.events.requisitions) || [];
  const reqOpen = openReqs.filter(r=>r.status!=="Filled" && r.status!=="Cancelled");

  const deptRows = deptStats(base);
  const deptTable = `
    <div class="table-wrap" style="max-height:330px">
    <table><thead><tr><th>Department</th><th class="num">Active</th><th class="num">Avg Pay/mo</th><th class="num">Payroll/yr</th>
      <th class="num">Attrition 12m</th><th class="num">Avg Tenure</th><th class="num">Engagement</th><th class="num">Flags</th></tr></thead><tbody>
      ${deptRows.map(d=>`<tr>
        <td><b>${esc(d.dept)}</b></td><td class="num">${d.active}</td><td class="num">${fmtPKR(d.avgPay)}</td>
        <td class="num">${fmtPKR(d.payrollAnnual)}</td>
        <td class="num" style="background:${heatBg(Math.min(1, d.attrition12/35))};color:${heatText(Math.min(1,d.attrition12/35))}">${fmtPct(d.attrition12)}</td>
        <td class="num">${d.avgTenure==null?"–":fmt(d.avgTenure,1)+"y"}</td>
        <td class="num">${d.avgEng==null?"–":fmt(d.avgEng,1)}</td>
        <td class="num">${d.openFlags}</td></tr>`).join("")}
    </tbody></table></div>`;

  // --- alerts (derived, not hardcoded)
  const alerts = [];
  // ignore tiny teams (<15 active) for the headline attrition alert — 1 exit in a 6-person dept = 30% noise
  const bigDepts = deptRows.filter(d=>d.active >= 15);
  const worstAtt = [...bigDepts].sort((a,b)=>b.attrition12-a.attrition12)[0];
  if(worstAtt && worstAtt.attrition12>15) alerts.push(`<b>${esc(worstAtt.dept)}</b> mein attrition ${fmtPct(worstAtt.attrition12)} (${worstAtt.leavers12} leavers, ${worstAtt.active} active) — company average ${fmtPct(m.attritionPct)} se zyada. Exit interviews aur pay benchmark check karein.`);
  const smallHot = [...deptRows].filter(d=>d.active>0 && d.active<15 && d.attrition12>30).sort((a,b)=>b.attrition12-a.attrition12)[0];
  if(smallHot) alerts.push(`<b>${esc(smallHot.dept)}</b> jaisi chhoti team (${smallHot.active} active) mein ${smallHot.leavers12} exit se ${fmtPct(smallHot.attrition12)} dikh raha hai — chhote sample ka % noise hai, isse trend na samjhein.`);
  if(m.expired>0) alerts.push(`<b>${m.expired} active employees</b> ke contracts already expired hain aur <b>${m.expiring}</b> agle 90 din mein expire ho rahe hain — legal/renewal risk.`);
  if(m.flagCount>0) alerts.push(`<b>${m.flagCount} employees</b> par data/compliance flags hain (salary band, missing manager, missing fields) — Data Quality tab dekhein.`);
  if(m.highRisk>0) alerts.push(`<b>${m.highRisk} high-risk</b> aur ${m.medRisk} medium-risk employees engagement score se identified — retention conversation schedule karein.`);
  if(reqOpen.length) alerts.push(`<b>${reqOpen.length} open requisitions</b> hain; average age ${Math.round(avg(reqOpen, r=>r.age_days)||0)} din. Longest: ${esc([...reqOpen].sort((a,b)=>b.age_days-a.age_days)[0]?.title||"")}.`);
  if(m.avgEng!=null && m.avgEng<68) alerts.push(`Avg engagement <b>${fmt(m.avgEng,1)}/100</b> — industry benchmark se neeche; survey response rate verify karein.`);

  el.innerHTML = `
    <div class="grid g4">${kpis}</div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Hires vs Exits <span class="tag">last 12 months</span></h3></div>
        <p class="sub">Monthly joiners vs leavers — net headcount direction ka sab se saaf signal.</p>
        ${trend}
        ${critFoot(`<b>Kya galat ho sakta hai:</b> "Last 12 months" rolling window hai — seasonal business (e.g. peak season hiring) mein isko seasonality ke bina na dekhein. Rehires aur internal transfers double-count ho sakte hain agar source system clean nahi.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Headcount Trend <span class="tag">back-calculated</span></h3></div>
        <p class="sub">Aaj ke headcount se peeche hires/exits adjust karke estimate kiya gaya.</p>
        ${hcTrend}
        ${critFoot(`<b>Critical:</b> Ye <i>derived</i> series hai (current active + historical hires/exits). Agar master data mein terminated records delete ho gaye ya incomplete hain to trend galat aayega. Asli trend ke liye monthly headcount snapshot table chahiye.`)}
      </div>
    </div>

    <div class="grid g21" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Department Scorecard <span class="tag">active + 12m attrition</span></h3></div>
        <p class="sub">Har department ka ek nazar mein view — kaunsi team invest karne layak hai, kaunsi attention maang rahi hai.</p>
        ${deptTable}
      </div>
      <div class="card">
        <div class="card-head"><h3>Action Alerts <span class="tag">auto-generated</span></h3></div>
        <p class="sub">Rules-based flags — sirf data se derive kiye gaye.</p>
        <div class="callout warn">
          <ul>${alerts.map(a=>`<li>${a}</li>`).join("") || "<li>Koi urgent alert nahi.</li>"}</ul>
        </div>
        <div class="callout info" style="margin-top:10px">
          <b>Company snapshot:</b> ${esc(meta.company||"")} · ${esc(meta.sector||"")} · ${esc(meta.fiscal_year||"")}<br>
          Master data: <b>${fmtInt(m.total)}</b> records · <b>${fmtInt(m.headcount)}</b> active · <b>${fmtInt(m.leavers12)}</b> leavers (12m) · <b>${fmtInt(reqOpen.length)}</b> open roles.
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// TAB 2 — PEOPLE & ORG
// ============================================================================
function renderPeople(){
  const el = $("#page-people"); if(!el) return;
  const base = H.baseView();
  const act = active(base);

  // --- workforce composition
  const genders = groupBy(act, r=>r.gender||"Unspecified");
  const genderSegs = [...genders.entries()].map(([k,v],i)=>({label:k==="M"?"Male":k==="F"?"Female":k, value:v.length, color:[C.blue, C.pink, C.gray][i%3]}));
  const modes = groupBy(act, r=>r.work_mode||"Unknown");
  const modeSegs = [...modes.entries()].map(([k,v],i)=>({label:k, value:v.length, color:[C.green, C.gold, C.blue, C.gray][i%4]}));

  // --- tenure bands
  const tenureBands = [[0,1,"<1 yr"],[1,2,"1–2 yrs"],[2,4,"2–4 yrs"],[4,7,"4–7 yrs"],[7,100,"7+ yrs"]];
  const byTenure = tenureBands.map(([a,b,lb])=>({label:lb, value:act.filter(r=>r.tenure_years>=a && r.tenure_years<b).length}));

  // --- generation / age bands
  const ageBands = [[18,26,"18–25"],[26,35,"26–34"],[35,45,"35–44"],[45,56,"45–55"],[56,100,"55+"]];
  const byAge = ageBands.map(([a,b,lb])=>({label:lb, value:act.filter(r=>r.age!=null && r.age>=a && r.age<b).length}));

  // --- level distribution
  const levels = ["L1","L2","L3","L4","L5"];
  const levelItems = levels.map(l=>({label:l + " · " + (l==="L5"?"Head":l==="L4"?"Manager":l==="L3"?"Supervisor":l==="L2"?"Officer":"Associate"), value:act.filter(r=>r.level===l).length}));
  const levelPay = levels.map(l=>{
    const rs = act.filter(r=>r.level===l);
    return { label:l, value:Math.round(avg(rs, r=>r.gross_salary)||0) };
  });

  // --- pipeline: engagement vs performance
  const scatterPts = act.filter(r=>r.engagement_score!=null && r.performance_score!=null).map(r=>({
    x:r.engagement_score, y:r.performance_score, label:`${r.name} · ${r.department} · Eng ${r.engagement_score} · Perf ${r.performance_score}`,
    color: r.retention_risk==="High" ? C.red : (r.is_high_potential==="Yes" ? C.gold : C.green)
  }));

  // --- performance bands
  const bands = ["Exceptional","Exceeds","Meets","Needs improvement"];
  const bandItems = bands.map(b=>({label:b, value:act.filter(r=>r.performance_band===b).length, color: b==="Exceptional"?C.gold:b==="Exceeds"?C.green:b==="Meets"?C.blue:C.red}));

  // --- HIPO list
  const hipos = act.filter(r=>r.is_high_potential==="Yes").sort((a,b)=>(b.performance_score||0)-(a.performance_score||0));

  // --- retention risk list
  const risky = act.filter(r=>r.retention_risk==="High").sort((a,b)=>(a.engagement_score||0)-(b.engagement_score||0));

  // --- managers with wide span
  const managers = active(base).filter(r=>r.span_of_control>0);

  // --- org tree flat path (reporting line)
  const byId = Object.fromEntries(act.map(r=>[r.employee_id, r]));
  const pathOf = r => { const p=[]; let c=r, d=0; while(c && c.manager_id && byId[c.manager_id] && d<6){ p.unshift(byId[c.manager_id].name); c=byId[c.manager_id]; d++; } return p.join(" → ") || "—"; };
  const samplePath = act.filter(r=>r.level==="L1" && r.reporting_depth>=3).slice(0,8);

  // --- city / location
  const cities = groupBy(act, r=>r.city||"Unspecified");
  const cityItems = [...cities.entries()].map(([k,v])=>({label:k, value:v.length}));

  el.innerHTML = `
    <div class="grid g3">
      <div class="card">
        <div class="card-head"><h3>Gender Split <span class="tag">active</span></h3></div>
        ${H.donut(genderSegs, {centerLabel: fmtInt(act.length), centerSub:"active"})}
        ${critFoot(`<b>Critical:</b> "Gender" master data mein self-declared/optional hona chahiye. Isse sirf aggregate diversity reporting karein — individual-level decisions ke liye use na karein (legal/ethical risk). Female share ${fmtPct(genderSegs.find(s=>s.label==="Female")?.value/act.length*100||0)} — agar ye company target se kam hai to batao, lekin numbers verify karein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Work Mode <span class="tag">active</span></h3></div>
        ${H.stackedBar(modeSegs, {w:520, h:56})}
        <p class="sub" style="margin-top:10px">Hybrid/Remote share ${fmtPct((act.filter(r=>r.work_mode==="Remote"||r.work_mode==="Hybrid").length/act.length)*100)} — office space aur IT budget planning ke liye.</p>
        ${H.columns(byAge, {w:520, h:200, color:C.blue, valueFmt:fmtInt})}
        <p class="sub" style="margin-top:2px">Age distribution (active)</p>
        ${critFoot(`<b>Critical:</b> Remote/hybrid share operations-heavy business mein misleading ho sakta hai — field staff field mein hi hota hai. Age data ${fmtInt(act.filter(r=>r.age==null).length)} active records mein missing hai; missing ko "0" na samjhein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Tenure & Level Mix <span class="tag">active</span></h3></div>
        ${H.columns(byTenure, {w:520, h:200, color:C.teal, valueFmt:fmtInt})}
        <p class="sub" style="margin-top:2px">Tenure bands — 1 saal se kam wale ${fmtInt(byTenure[0].value)} (${fmtPct(byTenure[0].value/act.length*100)}) onboarding load hai.</p>
        ${H.stackedBar(levelItems.map((l,i)=>({label:l.label.split(" · ")[0], value:l.value, color:[C.gray,C.light,C.blue,C.green,C.gold][i]})), {w:520, h:52})}
        ${critFoot(`<b>Critical:</b> Level structure company-specific hai — L1..L5 mapping HR policy se verify karein. Tenure "years" se banaya gaya hai, is liye exact rehire/break in service capture nahi hota.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>9-Box: Engagement × Performance <span class="tag">talent pipeline</span></h3></div>
        <p class="sub">Har dot ek employee. <span style="color:${C.gold}">Gold</span> = high-potential, <span style="color:${C.red}">Red</span> = retention risk.</p>
        ${H.scatter(scatterPts, {w:560, h:300, xLabel:"Engagement (0–100)", yLabel:"Performance (1–5)", yFmt:v=>fmt(v,1), xFmt:v=>Math.round(v)})}
        ${H.legend([{label:"High potential",color:C.gold},{label:"Retention risk",color:C.red},{label:"Normal",color:C.green}])}
        ${critFoot(`<b>Kya galat ho sakta hai:</b> Engagement survey ka response rate aur timing matter karta hai — purane survey ka score aaj ki reality nahi. Performance rating manager-bias se affected hoti hai; ek hi manager ke neeche sab "Exceeds" ho sakte hain. Is box ko <b>single source of truth</b> na banayein — sirf conversation starter.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Performance Bands <span class="tag">active</span></h3></div>
        ${H.columns(bandItems, {w:560, h:220, valueFmt:fmtInt})}
        <p class="sub" style="margin-top:6px">${fmtInt(bandItems[0].value)} exceptional · ${fmtInt(bandItems[3].value)} needs improvement. "Needs improvement" wale ${fmtInt(bandItems[3].value)} mein se ${act.filter(r=>r.performance_band==="Needs improvement" && r.tenure_years<1).length} naye hires (&lt;1 yr) hain — probation effect.</p>
        ${critFoot(`<b>Critical:</b> Agar sab managers apne logon ko "Exceeds/Exceptional" dete hain to distribution inflated hai — forced distribution policy ya calibration session ke bina ye numbers reliable nahi. "Needs improvement" ko PIP pipeline se cross-check karein.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>High-Potential Talent <span class="tag">${hipos.length} identified</span></h3></div>
        <p class="sub">Rule: perf ≥ 4.2, engagement ≥ 75, tenure ≥ 1.5 yrs. Ye rule HR ke saath calibrate karein.</p>
        <div class="list">
          ${hipos.slice(0,10).map(r=>`<div class="li"><div class="grow"><div class="who">${esc(r.name)}</div>
            <div class="meta">${esc(r.job_title)} · ${esc(r.department)} · ${esc(r.level)}</div></div>
            <div style="width:90px">${scoreBar(r.performance_score, 5, C.gold)}</div>
            <div class="score">${fmt(r.performance_score,1)}</div>
            <span class="chip amber">Eng ${fmt(r.engagement_score,0)}</span></div>`).join("") || `<div class="empty">Koi high-potential nahi mila is filter mein</div>`}
        </div>
        ${critFoot(`<b>Critical:</b> "High potential" ek derived label hai, HR decision nahi. Agar is list par promotion/salary action liya bina calibration ke to manager bias copy ho jayega. Aur: HIPO identification ka rule openly document karein taake employees ko pata ho.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Retention Risk Watchlist <span class="tag">${risky.length} high risk</span></h3></div>
        <p class="sub">Engagement &lt; 45 = high risk. Ye employees pehle chale jaate hain — exit interview se pehle.</p>
        <div class="list">
          ${risky.slice(0,10).map(r=>`<div class="li"><div class="grow"><div class="who">${esc(r.name)}</div>
            <div class="meta">${esc(r.job_title)} · ${esc(r.department)} · ${esc(r.city)} · ${fmt(r.tenure_years,1)} yrs</div></div>
            <div style="width:90px">${scoreBar(r.engagement_score, 100, C.red)}</div>
            <div class="score">${fmt(r.engagement_score,0)}</div>${riskChip(r.retention_risk)}</div>`).join("") || `<div class="empty">Koi high-risk employee nahi</div>`}
        </div>
        ${critFoot(`<b>Kya galat ho sakta hai:</b> Engagement score ek single survey question ka bhi ho sakta hai — is se kisi ko label karna risky hai. Manager ko direct share karne se pehle privacy review karein; "watchlist" leak hone se trust tootta hai.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Span of Control <span class="tag">managers &amp; supervisors</span></h3></div>
        <p class="sub">Healthy range ~3–10 direct reports. &gt;12 = overloaded manager; &lt;2 = layer waste.</p>
        ${H.columns(
          [{label:"1–2", value:managers.filter(r=>r.span_of_control<=2).length},
           {label:"3–5", value:managers.filter(r=>r.span_of_control>=3&&r.span_of_control<=5).length},
           {label:"6–10", value:managers.filter(r=>r.span_of_control>=6&&r.span_of_control<=10).length},
           {label:"11–12", value:managers.filter(r=>r.span_of_control>=11&&r.span_of_control<=12).length},
           {label:">12", value:managers.filter(r=>r.span_of_control>12).length}],
          {w:560, h:190, color:C.green, valueFmt:fmtInt})}
        <div class="callout info" style="margin-top:8px">${fmtInt(managers.length)} managers mein se ${fmtInt(managers.filter(r=>r.span_of_control>12).length)} ka span 12+ hai, ${fmtInt(managers.filter(r=>r.span_of_control<=2).length)} ke paas 2 ya kam log hain (layer consolidation opportunity).</div>
        ${critFoot(`<b>Critical:</b> Span of control sirf active employees ke manager_id se nikala hai. Matrix reporting, dotted-line managers, aur vacant positions shamil nahi. Manager_id missing hone se (${fmtInt(act.filter(r=>r.level!=="L5" && !r.manager_id).length)} active non-L5) counts under-report ho sakte hain.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Reporting Lines <span class="tag">depth sample</span></h3></div>
        <p class="sub">Deep nesting (5+ levels) slow decision-making ka signal hai.</p>
        ${H.columns([1,2,3,4,5,6].map(d=>({label:d+" level"+(d>1?"s":""), value:act.filter(r=>r.reporting_depth===d).length})), {w:560, h:190, color:C.blue, valueFmt:fmtInt})}
        <div class="list" style="margin-top:8px">
          ${samplePath.slice(0,5).map(r=>`<div class="li"><div class="grow"><div class="who">${esc(r.name)}</div><div class="meta">${esc(pathOf(r))}</div></div><span class="chip">${r.reporting_depth} hops</span></div>`).join("")}
        </div>
        ${critFoot(`<b>Critical:</b> Reporting line = manager_id chain. Agar matrix org hai to ye chain real authority reflect nahi karti. 6+ deep lines ko restructure ka input banayein, par pehle HR business partner se validate karein.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>City / Location <span class="tag">active</span></h3></div>
        ${H.hbars(cityItems, {w:560, rowH:32, labelW:130, color:C.teal})}
        ${critFoot(`<b>Critical:</b> City field joining location hai — current remote worker ka location nahi. Remote employees ka city mismatch ho sakta hai (e.g. Lahore office par hire, Karachi se kaam).`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Avg Gross by Level <span class="tag">salary ladder</span></h3></div>
        ${H.columns(levelPay, {w:560, h:200, color:C.gold, valueFmt:v=>fmtPKR(v), showValues:true})}
        ${critFoot(`<b>Critical:</b> Level average dept mix se affected hota hai (L3 IT ka gross L3 Warehouse se zyada). Company-wide dept mix shifts se "ladder" badal jata dikhega — level × dept se dekhein.`)}
      </div>
    </div>
  `;
}

// ============================================================================
// TAB 3 — ATTRITION
// ============================================================================
function renderAttrition(){
  const el = $("#page-attrition"); if(!el) return;
  const base = H.baseView(), m = H.metrics(base);
  const today = H.TODAY();

  const leavers12 = leaverRows(base, 12);
  const leavers24 = leaverRows(base, 24);

  // trend 12 months with attrition %
  const months = H.lastMonths(today, 12);
  const allLeavers = base.filter(r=>r.status==="Inactive" && r.exit_date);
  const exitsByM = months.map(mk=>allLeavers.filter(r=>H.monthKey(new Date(r.exit_date))===mk).length);
  const hiresByM = months.map(mk=>base.filter(r=>H.monthKey(new Date(r.hire_date))===mk).length);
  const volByM = months.map(mk=>allLeavers.filter(r=>H.monthKey(new Date(r.exit_date))===mk && r.exit_type==="Voluntary").length);
  const labels = months.map(H.monthLabel);

  // reasons
  const reasonMap = groupBy(leavers12, r=>r.exit_reason||"Not recorded");
  const reasonItems = [...reasonMap.entries()].map(([k,v])=>({label:k, value:v.length})).sort((a,b)=>b.value-a.value);

  // dept attrition
  const deptAtt = deptStats(base).map(d=>({label:d.dept, value:+d.attrition12.toFixed(1)})).sort((a,b)=>b.value-a.value);

  // tenure at exit for leavers12
  const exitTenureBands = [[0,0.5,"<6 mo"],[0.5,1,"6–12 mo"],[1,2,"1–2 yrs"],[2,4,"2–4 yrs"],[4,100,"4+ yrs"]];
  const exitTenureItems = exitTenureBands.map(([a,b,lb])=>{
    const n = leavers12.filter(r=>{
      if(!r.exit_date) return false;
      const t = (new Date(r.exit_date)-new Date(r.hire_date))/86400000/365.25;
      return t>=a && t<b;
    }).length;
    return {label:lb, value:n};
  });

  // level attrition
  const levels = ["L1","L2","L3","L4","L5"];
  const levelAtt = levels.map(lvl=>{
    const lv = leavers12.filter(r=>r.level===lvl).length;
    const cur = active(base).filter(r=>r.level===lvl).length;
    const avgHead = cur + lv/2;
    return {label:lvl, value: avgHead ? +(lv/avgHead*100).toFixed(1) : 0, lv, cur};
  }).filter(x=>x.cur+x.lv>0);

  // shift attrition
  const shifts = ["Day","Evening","Night"];
  const shiftAtt = shifts.map(s=>{
    const lv = leavers12.filter(r=>r.shift===s).length;
    const cur = active(base).filter(r=>r.shift===s).length;
    return {label:s, value: (cur+lv/2)? +(lv/(cur+lv/2)*100).toFixed(1):0};
  });

  // dept × gender attrition heat (simple)
  const genderExit = ["M","F"].map(g=>{
    const lv = leavers12.filter(r=>r.gender===g).length;
    const cur = active(base).filter(r=>r.gender===g).length;
    return {label:g==="M"?"Male":"Female", value:(cur+lv/2)? +(lv/(cur+lv/2)*100).toFixed(1):0, lv, cur};
  });

  // leaver table
  const recentLeavers = [...leavers24].sort((a,b)=> (b.exit_date||"").localeCompare(a.exit_date||"")).slice(0,40);

  // share of leavers in top-2 attrition departments (by count)
  const leaverDeptCounts = {}; leavers12.forEach(r=>{ leaverDeptCounts[r.department]=(leaverDeptCounts[r.department]||0)+1; });
  const top2Depts = Object.entries(leaverDeptCounts).sort((a,b)=>b[1]-a[1]).slice(0,2);
  const pctOfLeaversTop2 = leavers12.length ? top2Depts.reduce((s,x)=>s+x[1],0)/leavers12.length*100 : 0;

  // cost of attrition estimate
  const costPerHire = H.STORE.meta.cost_per_hire_pkr || 0;
  const replacementCost = leavers12.length * costPerHire;
  const lostProductivity = leavers12.length * 3 * (m.avgPayrollMonthly || 0); // 3 months ramp-up assumption

  el.innerHTML = `
    <div class="grid g4">
      <div class="card kpi"><span class="bar"></span><div class="label">Attrition Rate (12m)</div><div class="value">${fmtPct(m.attritionPct)}</div>
        <div class="delta">${m.leavers12} leavers · ${fmtPct(m.voluntaryPct)} voluntary</div></div>
      <div class="card kpi gold"><span class="bar"></span><div class="label">Hires (12m)</div><div class="value">${fmtInt(m.hires12)}</div>
        <div class="delta">Net change: ${m.hires12 - m.leavers12 >= 0 ? "+" : ""}${fmtInt(m.hires12 - m.leavers12)}</div></div>
      <div class="card kpi warn"><span class="bar"></span><div class="label">Estimated Replacement Cost</div><div class="value">${fmtPKR(replacementCost)}</div>
        <div class="delta">@ ${fmtPKRfull(costPerHire)} cost-per-hire × ${m.leavers12} leavers</div></div>
      <div class="card kpi bad"><span class="bar"></span><div class="label">Lost Productivity (est.)</div><div class="value">${fmtPKR(lostProductivity)}</div>
        <div class="delta">3-month ramp-up assumption per leaver</div></div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Exit Trend <span class="tag">last 12 months</span></h3></div>
        <p class="sub">Total exits vs voluntary exits — involuntary (terminations) alag se dikh rahe hain.</p>
        ${H.columns(labels.map((lb,i)=>({label:lb, value:exitsByM[i], color:C.red})),
          {w:560, h:250, valueFmt:fmtInt, rotateLabels:true,
           line:labels.map((lb,i)=>({label:lb, value:volByM[i]})), lineColor:C.gold, lineFmt:fmtInt})}
        ${H.legend([{label:"All exits (bars)",color:C.red},{label:"Voluntary (line)",color:C.gold}])}
        ${critFoot(`<b>Kya galat ho sakta hai:</b> Month-wise exits "effective date" par based hain, exit interview date par nahi. Agar exit_date blank ho to wo leaver count hi nahi hota — master data mein exit_date 100% bharna zaroori hai. Rolling 12-month window se peak season ka distortion aayega; YoY (same month last year) ke saath compare karein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Top Exit Reasons <span class="tag">last 12 months</span></h3></div>
        <p class="sub">${fmtPct((reasonItems[0]?.value||0)/Math.max(1,leavers12.length)*100)} exits ka #1 reason "${esc(reasonItems[0]?.label||"—")}" hai.</p>
        ${H.hbars(reasonItems, {w:560, rowH:32, labelW:150, color:C.gold})}
        ${critFoot(`<b>Critical:</b> Exit reason self-reported hai — log "better opportunity" likhte hain jabki asli wajah manager ya pay ho. Exit interviews ka structured coding (e.g. 8 fixed reasons) ke bina ye data actionable nahi. "Not recorded" ko visible rakhna accha hai — chhupana nahi.`)}
      </div>
    </div>

    <div class="grid g3" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Attrition by Department <span class="tag">12m %</span></h3></div>
        ${H.hbars(deptAtt, {w:520, rowH:30, labelW:130, color:it=>it.value>25?C.red:it.value>15?C.gold:C.green, valueFmt:v=>fmtPct(v)})}
        ${critFoot(`<b>Critical:</b> Chhote departments (e.g. 6 log) mein 1 exit = 30%+ attrition. 10 se kam headcount wale departments ka % noise hai — counts dekhein, % nahi.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Tenure at Exit <span class="tag">last 12 months</span></h3></div>
        ${H.columns(exitTenureItems, {w:520, h:210, color:C.red, valueFmt:fmtInt})}
        <p class="sub" style="margin-top:4px">${fmtInt(exitTenureItems[0].value)} leavers ne 6 mahine ke andar chhoda — hiring/onboarding problem hai.</p>
        ${critFoot(`<b>Critical:</b> "Tenure at exit" hire-date se exit-date tak, lekin agar employee rehire hua to purani date use hoti hai — tenure inflated dikhega. Early attrition (<6m) ka sabse bada cause onboarding ya job-fit hota hai, salary nahi — exit interview se reason code dekhein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Attrition by Level &amp; Shift <span class="tag">12m %</span></h3></div>
        ${H.columns(levelAtt.map(l=>({label:l.label, value:l.value})), {w:520, h:170, color:C.blue, valueFmt:v=>fmtPct(v)})}
        <p class="sub" style="margin-top:2px">Level-wise (L1 mein highest churn typical hai)</p>
        ${H.hbars(shiftAtt, {w:520, rowH:28, labelW:80, color:C.purple, valueFmt:v=>fmtPct(v)})}
        ${critFoot(`<b>Critical:</b> Shift-level attrition: Night shift ka sample chhota ho sakta hai. Overtime + night shift allowance data ke saath cross-check karein — pattern pay ya working conditions se related ho sakta hai.`)}
      </div>
    </div>

    <div class="grid g21" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Recent Leavers <span class="tag">last 24 months · top 40</span></h3></div>
        <p class="sub">Exit date, tenure at exit, reason aur department ek jagah.</p>
        <div class="table-wrap" style="max-height:420px">
        <table><thead><tr><th>Employee</th><th>Department</th><th>Level</th><th>Exit date</th><th class="num">Tenure</th><th>Type</th><th>Reason</th></tr></thead><tbody>
        ${recentLeavers.map(r=>{
          const t = r.hire_date && r.exit_date ? ((new Date(r.exit_date)-new Date(r.hire_date))/86400000/365.25) : null;
          return `<tr><td><b>${esc(r.name)}</b><br><span style="color:var(--muted);font-size:11px">${esc(r.employee_id)}</span></td>
            <td>${esc(r.department)}</td><td>${esc(r.level)}</td><td>${esc(r.exit_date)}</td>
            <td class="num">${t==null?"–":fmt(t,1)+"y"}</td>
            <td><span class="chip ${r.exit_type==="Voluntary"?"amber":"red"}">${esc(r.exit_type||"–")}</span></td>
            <td>${esc(r.exit_reason||"–")}</td></tr>`;
        }).join("") || `<tr><td colspan="7" class="empty">Koi leaver record nahi</td></tr>`}
        </tbody></table></div>
        ${critFoot(`<b>Critical:</b> Ye table sirf wo leavers dikhata hai jinke paas exit_date hai. "Inactive" status un logon ke liye bhi ho sakta hai jo long-leave par hain — status definitions HR system se align karein. Names sensitive data hain: export/share karte waqt access control lagayein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Attrition Hotspots <span class="tag">read this</span></h3></div>
        <div class="callout warn">
          <ul>
            <li><b>Concentration:</b> top 2 departments (${esc(top2Depts[0]?.[0]||"–")} ${top2Depts[0]?.[1]||0} leavers, ${esc(top2Depts[1]?.[0]||"–")} ${top2Depts[1]?.[1]||0}) mein total leavers ka <b>${fmtPct(pctOfLeaversTop2, 0)}</b> hai — root-cause session wahan pehle karein. (Chhote departments ka % noise hai — is liye counts use kiye.)</li>
            <li><b>Early exits:</b> ${fmtInt(exitTenureItems[0].value)} log 6 mahine se pehle nikle — onboarding/pre-hire expectation mismatch.</li>
            <li><b>Voluntary share:</b> ${fmtPct((leavers12.filter(r=>r.exit_type==="Voluntary").length/Math.max(1,leavers12.length))*100, 0)} — involuntary (performance exits) ko alag se manage karein.</li>
            <li><b>Gender:</b> Male ${fmtPct(genderExit[0].value)} vs Female ${fmtPct(genderExit[1].value)} attrition — agar gap zyada hai to deeper analysis zaroori, par sample size chhota ho sakta hai.</li>
          </ul>
        </div>
        <div class="callout info" style="margin-top:10px">
          <b>Benchmark context:</b> Pakistan mein logistics/warehouse roles ka attrition 20–30% normal hai; corporate roles 8–15%. Apne sector benchmark ke saath compare karein, naive "10% target" se nahi.
        </div>
        ${critFoot(`<b>Critical:</b> Attrition ko <i>har</i> number ke peeche na dekhein — har department, har month, har level par pattern dhoondhna apne aap mein over-analysis hai. Pehle exit interviews ke 20-30 structured records padhein. Aur yaad rakhein: low attrition hamesha acchi cheez nahi — stagnant teams bhi low attrition dikhati hain.`)}
      </div>
    </div>
  `;
}

// ============================================================================
// TAB 4 — PAYROLL & COST
// ============================================================================
function renderPayroll(){
  const el = $("#page-payroll"); if(!el) return;
  const base = H.baseView(), m = H.metrics(base);
  const act = active(base);
  const meta = H.STORE.meta;

  // pay components
  const totalGross = sum(act, r=>r.gross_salary);
  const totalAllow = sum(act, r=>r.allowances);
  const totalBonus = sum(act, r=>r.bonus);
  const totalOT = sum(act, r=>r.overtime);
  const totalDed = sum(act, r=>r.deductions);
  const monthly = totalGross + totalAllow + totalBonus + totalOT;
  const compSegs = [
    {label:"Gross salary", value:totalGross, color:C.teal},
    {label:"Allowances", value:totalAllow, color:C.green},
    {label:"Bonus", value:totalBonus, color:C.gold},
    {label:"Overtime", value:totalOT, color:C.blue},
  ];

  // dept payroll
  const dstats = deptStats(base).sort((a,b)=>b.payrollAnnual-a.payrollAnnual);
  const deptPayItems = dstats.map(d=>({label:d.dept, value:Math.round(d.payrollAnnual)}));
  const avgPayByDept = dstats.map(d=>({label:d.dept, value:Math.round(d.avgPay||0)}));

  // compa ratio distribution
  const crBands = [[0,0.85,"<0.85 (below floor)"],[0.85,0.95,"0.85–0.95"],[0.95,1.05,"0.95–1.05 (at mid)"],[1.05,1.15,"1.05–1.15"],[1.15,9,">1.15 (above ceiling)"]];
  const crItems = crBands.map(([a,b,lb])=>({label:lb, value:act.filter(r=>r.comp_ratio!=null && r.comp_ratio>=a && r.comp_ratio<b).length,
    color: a>=1.15 ? C.red : a<0.85 ? C.gold : C.green}));

  // gender pay gap (mean) — with caveat
  const payGap = ["M","F"].map(g=>avg(act.filter(r=>r.gender===g), r=>r.gross_salary)||0);
  const gapPct = payGap[0] ? ((payGap[0]-payGap[1])/payGap[0]*100) : 0;

  // overtime concentration
  const otPeople = act.filter(r=>r.overtime>0);

  // salary outliers: highest & lowest
  const sorted = [...act].sort((a,b)=>b.gross_total-a.gross_total);
  const lowPaid = [...act].sort((a,b)=>a.gross_total-b.gross_total).slice(0,10);

  // salary bands table
  const levelPay = ["L1","L2","L3","L4","L5"].map(l=>{
    const rs = act.filter(r=>r.level===l);
    return {l, n:rs.length, avg:avg(rs,r=>r.gross_salary), min:rs.length?Math.min(...rs.map(r=>r.gross_salary)):0,
      max:rs.length?Math.max(...rs.map(r=>r.gross_salary)):0};
  });

  el.innerHTML = `
    <div class="grid g4">
      <div class="card kpi"><span class="bar"></span><div class="label">Monthly Payroll Cost</div><div class="value">${fmtPKR(monthly)}</div><div class="delta">${fmtPKR(monthly*12)} annualised · ${fmtInt(act.length)} active</div></div>
      <div class="card kpi gold"><span class="bar"></span><div class="label">Avg Cost / Employee</div><div class="value">${fmtPKR(m.avgPayrollMonthly)}</div><div class="delta">avg gross ${fmtPKR(m.avgGross)} + allowances/bonus/OT</div></div>
      <div class="card kpi ${m.payrollToRevenue>12?"bad":"warn"}"><span class="bar"></span><div class="label">Payroll → Revenue</div><div class="value">${m.payrollToRevenue==null?"–":fmtPct(m.payrollToRevenue)}</div><div class="delta">Revenue per employee ${fmtPKR(m.revPerEmp)}</div></div>
      <div class="card kpi"><span class="bar"></span><div class="label">Gender Pay Gap <span class="tag">mean gross</span></div><div class="value">${fmtPct(gapPct)}</div><div class="delta">Male ${fmtPKR(payGap[0])} · Female ${fmtPKR(payGap[1])} — level mix ka effect</div></div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Payroll Cost Structure <span class="tag">monthly · active</span></h3></div>
        <p class="sub">Gross ke upar allowances, bonus aur overtime — "hidden" cost yahi hai.</p>
        ${H.stackedBar(compSegs, {w:560, h:70, valueFmt:fmtPKR})}
        <div class="grid g3" style="margin-top:14px">
          ${statBox("Overtime cost / month", fmtPKR(totalOT), `${fmtInt(otPeople.length)} employees ko milta hai`)}
          ${statBox("Bonus liability / month", fmtPKR(totalBonus), "annualised: " + fmtPKR(totalBonus*12))}
          ${statBox("Deductions / month", fmtPKR(totalDed), "tax + EOBI + PF (approx)")}
        </div>
        ${critFoot(`<b>Kya galat ho sakta hai:</b> Overtime ek hi month ka ho sakta hai — annualised OT liability estimate karna misleading hai (peak season). Bonus monthly figure quarterly/annual payout ka /12 hai to cash-flow plan ke liye galat signal dega. Deductions mein employer EOBI contribution shamil nahi — real cost thoda zyada hai.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Compa-Ratio Distribution <span class="tag">salary vs band midpoint</span></h3></div>
        <p class="sub">1.00 = band ka exact middle. &lt;0.85 below floor, &gt;1.15 above ceiling — dono exception reports hain.</p>
        ${H.columns(crItems, {w:560, h:230, valueFmt:fmtInt, rotateLabels:true})}
        <div class="callout warn" style="margin-top:6px">
          ${fmtInt(act.filter(r=>r.compliance_flags.some(f=>f.includes("above band ceiling"))).length)} employees band ceiling se upar hain aur ${fmtInt(act.filter(r=>r.compliance_flags.some(f=>f.includes("below band floor"))).length)} floor se neeche. Ceiling wale legacy hires ho sakte hain — red-circle list banayein.
        </div>
        ${critFoot(`<b>Critical:</b> Compa-ratio ka matlab tabhi hai jab har department/level ka <b>salary band define ho</b>. Demo/mock data mein band = level midpoint ±15% assume kiya gaya hai — real company mein HR ke approved salary structures se replace karein, warna "out of band" flags galat aayenge.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Payroll by Department <span class="tag">annualised</span></h3></div>
        ${H.hbars(deptPayItems, {w:560, rowH:30, labelW:140, color:C.teal, valueFmt:fmtPKR})}
        ${critFoot(`<b>Critical:</b> Warehouse & Fleet ka headcount sab se zyada hai lekin per-person cost kam — is liye headcount se cost compare karna galat conclusion dega. Per-employee cost dekhne ke liye neeche wala chart dekhein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Avg Monthly Cost per Employee <span class="tag">by department</span></h3></div>
        ${H.hbars(avgPayByDept, {w:560, rowH:30, labelW:140, color:C.gold, valueFmt:fmtPKR})}
        ${critFoot(`<b>Critical:</b> Department avg cost level mix se bigadta hai — IT mein zyada senior log hain to avg zyada. Same-level comparison ke bina "IT mehnga hai" jaise conclusions na nikalein.`)}
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Salary Range by Level <span class="tag">min – avg – max</span></h3></div>
        <div class="table-wrap" style="max-height:300px">
        <table><thead><tr><th>Level</th><th class="num">Employees</th><th class="num">Min gross</th><th class="num">Avg gross</th><th class="num">Max gross</th></tr></thead><tbody>
          ${levelPay.map(l=>`<tr><td><b>${l.l}</b></td><td class="num">${l.n}</td><td class="num">${fmtPKR(l.min)}</td>
            <td class="num"><b>${fmtPKR(l.avg)}</b></td><td class="num">${fmtPKR(l.max)}</td></tr>`).join("")}
        </tbody></table></div>
        ${critFoot(`<b>Critical:</b> Min/Max ek band nahi, actual range hai. Agar L2 ka max L3 ke min se zyada hai to promotion ke waqt salary jump chhota lag sakta hai — "salary inversion" ka classic case. Ye table HR compensation team ke band structure se cross-check karein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>Top &amp; Bottom Earners <span class="tag">outlier check</span></h3></div>
        <div class="list">
          ${sorted.slice(0,5).map(r=>`<div class="li"><div class="grow"><div class="who">${esc(r.name)}</div><div class="meta">${esc(r.job_title)} · ${esc(r.department)}</div></div><span class="score">${fmtPKR(r.gross_total)}</span></div>`).join("")}
          <div style="margin:6px 0 2px;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700">Lowest paid</div>
          ${lowPaid.slice(0,5).map(r=>`<div class="li"><div class="grow"><div class="who">${esc(r.name)}</div><div class="meta">${esc(r.job_title)} · ${esc(r.department)}</div></div><span class="score">${fmtPKR(r.gross_total)}</span></div>`).join("")}
        </div>
        ${critFoot(`<b>Critical:</b> Lowest paid list mein wahi log aate hain jo entry-level ya part-time hain — "underpaid" label lagane se pehle minimum wage (PKR 37,000–40,000 province-wise) aur working hours check karein. Individual salaries sirf authorized logon ko dikhayein; ye data confidential hai.`)}
      </div>
    </div>
  `;
}

// ============================================================================
// TAB 5 — MASTER DATA TABLE
// ============================================================================
const COLS_TABLE = [
  ["employee_id","ID"],["name","Name"],["department","Department"],["job_title","Title"],["level","Lvl"],
  ["city","City"],["hire_date","Hire date"],["tenure_years","Tenure"],["status","Status"],
  ["gross_salary","Gross/mo"],["comp_ratio","Compa"],["performance_score","Perf"],["engagement_score","Eng"],
  ["retention_risk","Risk"],["span_of_control","Span"],["compliance_flag","Flags"]
];
const NUM_COLS = new Set(["tenure_years","gross_salary","comp_ratio","performance_score","engagement_score","span_of_control"]);

function renderTable(){
  const el = $("#page-table"); if(!el) return;
  const rows = H.VIEW();
  const key = sortState.key, dir = sortState.dir;
  const sorted = H.sortRows(rows, key, dir);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  if(page > pages) page = pages;
  const slice = sorted.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);

  el.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <input id="tbl-search" type="search" placeholder="Search name, ID, title, department…" value="${esc(H.FILTERS().q)}" style="border:1px solid var(--line);border-radius:9px;padding:7px 10px;min-width:260px">
        <span class="count">${fmtInt(rows.length)} employees · page ${page} / ${pages} · sorted by ${esc(key)} (${dir})</span>
        <button class="btn sec" id="btn-export-csv">Export CSV</button>
        <button class="btn sec" id="btn-export-json">Export JSON</button>
      </div>
      <p class="sub">Master data ka raw view — filters upar wale bar se lagte hain. Column header par click karke sort karein. Employee ID par click karne se detail card khulta hai.</p>
      <div class="table-wrap" style="max-height:620px">
        <table>
          <thead><tr>${COLS_TABLE.map(([k,label])=>`<th data-sort="${k}" class="num" style="cursor:pointer;text-align:${NUM_COLS.has(k)?"right":"left"}">${label}${key===k?(dir==="asc"?" ▲":" ▼"):""}</th>`).join("")}</tr></thead>
          <tbody>
            ${slice.map(r=>`<tr>
              <td><a href="#" data-emp="${esc(r.employee_id)}" style="color:var(--brand);font-weight:700;text-decoration:none">${esc(r.employee_id)}</a></td>
              <td><b>${esc(r.name)}</b></td>
              <td>${esc(r.department)}</td>
              <td>${esc(r.job_title)}</td>
              <td>${esc(r.level)}</td>
              <td>${esc(r.city)}</td>
              <td>${esc(r.hire_date)}</td>
              <td class="num">${r.tenure_years==null?"–":fmt(r.tenure_years,1)}</td>
              <td><span class="chip ${r.status==="Active"?"green":"red"}">${esc(r.status)}</span></td>
              <td class="num">${fmtPKRfull(r.gross_salary)}</td>
              <td class="num">${r.comp_ratio==null?"–":fmt(r.comp_ratio,2)}</td>
              <td class="num">${r.performance_score==null?"–":fmt(r.performance_score,1)}</td>
              <td class="num">${r.engagement_score==null?"–":fmt(r.engagement_score,0)}</td>
              <td>${r.status==="Active"?riskChip(r.retention_risk):`<span class="chip">–</span>`}</td>
              <td class="num">${r.span_of_control||0}</td>
              <td>${(r.compliance_flags.length||r.people_flags.length)
                  ? `<span class="chip red" title="${esc([...r.compliance_flags,...r.people_flags].join("; "))}">${r.compliance_flags.length+r.people_flags.length} flag</span>`
                  : `<span class="chip green">OK</span>`}</td>
            </tr>`).join("") || `<tr><td colspan="16" class="empty">Koi record match nahi hua</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="toolbar" style="margin-top:10px">
        <button class="btn sec" id="pg-prev" ${page<=1?"disabled":""}>← Prev</button>
        <span class="count" style="margin:0">Page ${page} of ${pages}</span>
        <button class="btn sec" id="pg-next" ${page>=pages?"disabled":""}>Next →</button>
      </div>
      ${critFoot(`<b>Critical:</b> Ye master data hai — employee ka name, salary, performance, DOB sab ek jagah. Access control aur audit log zaroori hai. Export button real data par HR head ke approval se hi visible hona chahiye (demo mein enabled hai). Aur: ${H.STORE.columns.length} columns mein se kuch derived hain (compa_ratio, performance_band, retention_risk, span_of_control, reporting_depth, flags) — inko master file mein manually edit na karein, warna source se recompute karne par mismatch aayega.`)}
    </div>
    <div id="emp-modal"></div>
  `;

  // events
  const search = $("#tbl-search");
  let t;
  search.addEventListener("input", ()=>{
    const val = search.value;
    clearTimeout(t);
    t = setTimeout(()=>{
      H.setFilters({q: val}); refresh();
      const s2 = $("#tbl-search");
      if(s2){ s2.focus(); s2.setSelectionRange(val.length, val.length); }
    }, 250);
  });
  $$("#page-table th[data-sort]").forEach(th=> th.addEventListener("click", ()=>{
    const k = th.dataset.sort;
    sortState = { key:k, dir: sortState.key===k && sortState.dir==="asc" ? "desc" : "asc" };
    page = 1; renderTable();
  }));
  $("#pg-prev")?.addEventListener("click", ()=>{ page=Math.max(1,page-1); renderTable(); });
  $("#pg-next")?.addEventListener("click", ()=>{ page=Math.min(pages,page+1); renderTable(); });
  $$("#page-table a[data-emp]").forEach(a=> a.addEventListener("click", e=>{
    e.preventDefault();
    const r = H.ROWS().find(x=>x.employee_id===a.dataset.emp);
    if(r) openEmployee(r);
  }));
  $("#btn-export-csv")?.addEventListener("click", ()=> exportData("csv"));
  $("#btn-export-json")?.addEventListener("click", ()=> exportData("json"));
}

function openEmployee(r){
  const box = $("#emp-modal"); if(!box) return;
  const byId = Object.fromEntries(H.ROWS().map(x=>[x.employee_id, x]));
  const chain = []; let cur = r, guard = 0;
  while(cur && cur.manager_id && byId[cur.manager_id] && guard < 8){ chain.push(byId[cur.manager_id]); cur = byId[cur.manager_id]; guard++; }
  const directs = H.ROWS().filter(x=>x.manager_id===r.employee_id && x.status==="Active");
  const kv = (k,v)=>`<dt>${esc(k)}</dt><dd>${v}</dd>`;
  box.innerHTML = `
    <div style="position:fixed;inset:0;background:rgba(8,22,18,.45);z-index:50;display:grid;place-items:center;padding:20px" id="emp-backdrop">
      <div style="background:#fff;border-radius:16px;max-width:720px;width:100%;max-height:88vh;overflow:auto;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.3)">
        <div class="card-head">
          <div>
            <h3 style="font-size:18px">${esc(r.name)} <span class="chip ${r.status==="Active"?"green":"red"}">${esc(r.status)}</span></h3>
            <div class="sub" style="margin:2px 0 0">${esc(r.job_title)} · ${esc(r.department)} · ${esc(r.level)} · ${esc(r.employee_id)}</div>
          </div>
          <button class="btn sec" id="emp-close">Close</button>
        </div>
        <div class="grid g2" style="margin-top:14px">
          <dl class="kv">
            ${kv("Hire date", esc(r.hire_date))}
            ${kv("Tenure", fmt(r.tenure_years,1)+" yrs")}
            ${kv("Manager", r.manager_name ? esc(r.manager_name) : "—")}
            ${kv("City", esc(r.city))}
            ${kv("Work mode / shift", esc(r.work_mode)+" · "+esc(r.shift))}
            ${kv("Qualification", esc(r.qualification)||'<span style="color:var(--warn)">missing</span>')}
            ${kv("Age / DOB", r.age!=null ? r.age+" yrs ("+esc(r.dob)+")" : '<span style="color:var(--warn)">missing</span>')}
            ${kv("Source of hire", esc(r.source_of_hire))}
          </dl>
          <dl class="kv">
            ${kv("Gross / month", fmtPKRfull(r.gross_salary))}
            ${kv("Allowances", fmtPKRfull(r.allowances))}
            ${kv("Bonus", fmtPKRfull(r.bonus))}
            ${kv("Overtime", fmtPKRfull(r.overtime))}
            ${kv("Net salary", fmtPKRfull(r.net_salary))}
            ${kv("Compa-ratio", r.comp_ratio==null?"–":fmt(r.comp_ratio,2))}
            ${kv("Performance", r.performance_score==null?"–":fmt(r.performance_score,1)+" / 5 ("+esc(r.performance_band)+")")}
            ${kv("Engagement", r.engagement_score==null?"–":fmt(r.engagement_score,0)+" / 100")}
          </dl>
        </div>
        <div class="grid g3" style="margin-top:12px">
          ${statBox("Span of control", r.span_of_control||0, "direct reports")}
          ${statBox("Reporting depth", r.reporting_depth, "levels to CEO")}
          ${statBox("Contract expiry", esc(r.contract_expiry)||"–", r.contract_expiry && r.contract_expiry < H.isoDate(H.TODAY()) ? "⚠ expired" : "")}
        </div>
        ${chain.length ? `<div style="margin-top:12px"><div class="sub" style="margin-bottom:4px">Reporting line</div><div class="meta" style="font-size:12px">${chain.map(c=>esc(c.name)+" ("+esc(c.job_title)+")").reverse().join(" → ")} → <b>${esc(r.name)}</b></div></div>` : ""}
        ${directs.length ? `<div style="margin-top:10px"><div class="sub" style="margin-bottom:4px">Direct reports (${directs.length})</div><div>${directs.slice(0,12).map(d=>`<span class="chip">${esc(d.name)}</span>`).join(" ")}${directs.length>12?`<span class="chip">+${directs.length-12} more</span>`:""}</div></div>` : ""}
        ${(r.compliance_flags.length||r.people_flags.length) ? `<div class="callout warn" style="margin-top:12px"><b>Flags:</b> ${esc([...r.compliance_flags,...r.people_flags].join("; "))}</div>` : ""}
      </div>
    </div>`;
  const close = ()=> box.innerHTML="";
  $("#emp-close").onclick = close;
  $("#emp-backdrop").onclick = e=>{ if(e.target.id==="emp-backdrop") close(); };
}

const DATE_COLS = new Set(["hire_date","exit_date","dob","last_review_date","contract_expiry"]);
const STATUS_COLS = new Set(["status","exit_type"]);
function exportData(kind){
  const rows = H.VIEW().map(r=>{
    const o = {};
    H.STORE.columns.forEach(c=>{
      let v = r[c];
      if(v==null) v = "";
      if(DATE_COLS.has(c) && typeof v==="string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) v = H.toISO(v); // keep as-is (ISO)
      o[c] = v;
    });
    return o;
  });
  let blob, name;
  if(kind==="csv"){
    const cols = H.STORE.columns;
    const q = v => `"${String(v ?? "").replace(/"/g,'""')}"`;
    const csv = [cols.map(q).join(",")].concat(rows.map(r=>cols.map(c=>q(r[c])).join(","))).join("\n");
    blob = new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8"});
    name = "danish_zaib_employees_filtered.csv";
  } else {
    blob = new Blob([JSON.stringify(rows, null, 2)], {type:"application/json"});
    name = "danish_zaib_employees_filtered.json";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}

// ============================================================================
// TAB 6 — DATA QUALITY
// ============================================================================
function renderQuality(){
  const el = $("#page-quality"); if(!el) return;
  const base = H.baseView();
  const rows = base;
  const act = active(base);
  const today = H.TODAY();
  const todayIso = H.isoDate(today);

  const checks = [];
  const addCheck = (name, count, denom, level, note) => checks.push({name, count, denom, level, note});

  const fields = [
    ["employee_id","Employee ID"],["name","Name"],["department","Department"],["job_title","Job title"],
    ["hire_date","Hire date"],["manager_id","Manager"],["dob","Date of birth"],["qualification","Qualification"],
    ["email","Email"],["gross_salary","Gross salary"],["contract_expiry","Contract expiry"],
  ];
  const missingSummary = fields.map(([c,label])=>({label, missing: rows.filter(r=>!String(r[c]??"").trim()).length}));
  const missingTotal = missingSummary.reduce((s,x)=>s+x.missing,0);

  addCheck("Duplicate employee IDs", rows.length - new Set(rows.map(r=>r.employee_id)).size, rows.length, "high", "ID unique hona chahiye");
  addCheck("Duplicate names + DOB", rows.length - new Set(rows.map(r=>r.name+"|"+r.dob)).size, rows.length, "medium", "Same name+DOB = possible duplicate person");
  addCheck("Active employees without manager (non-L5)", act.filter(r=>r.level!=="L5" && !r.manager_id).length, act.length, "high", "Reporting line missing");
  addCheck("Manager ID not found in master", rows.filter(r=>r.manager_id && !rows.some(x=>x.employee_id===r.manager_id)).length, rows.length, "high", "Broken hierarchy link");
  addCheck("Missing DOB", rows.filter(r=>!r.dob).length, rows.length, "medium", "Age/compliance calculations affected");
  addCheck("Missing qualification", rows.filter(r=>!r.qualification).length, rows.length, "low", "Training/role fit reporting limited");
  addCheck("Missing email", rows.filter(r=>!r.email).length, rows.length, "low", "Communication risk");
  addCheck("Hire date in future", rows.filter(r=>r.hire_date && r.hire_date > todayIso).length, rows.length, "high", "Invalid date");
  addCheck("Exit date before hire date", rows.filter(r=>r.exit_date && r.hire_date && r.exit_date < r.hire_date).length, rows.length, "high", "Data logic error");
  addCheck("Inactive without exit date", rows.filter(r=>r.status!=="Active" && !r.exit_date).length, Math.max(1, rows.filter(r=>r.status!=="Active").length), "high", "Attrition under-counted");
  addCheck("Active without hire date", act.filter(r=>!r.hire_date).length, act.length, "high", "Tenure wrong");
  addCheck("Salary missing or zero", act.filter(r=>!r.gross_salary).length, act.length, "high", "Payroll understated");
  addCheck("Salary above band ceiling", act.filter(r=>r.compliance_flags.some(f=>f.includes("above band ceiling"))).length, act.length, "medium", "Compa-ratio > 1.15");
  addCheck("Salary below band floor", act.filter(r=>r.compliance_flags.some(f=>f.includes("below band floor"))).length, act.length, "medium", "Compa-ratio < 0.85");
  addCheck("Below minimum wage (<PKR 37,000)", act.filter(r=>r.gross_salary>0 && r.gross_salary<37000).length, act.length, "high", "Statutory compliance risk");
  addCheck("Contracts already expired (active)", act.filter(r=>r.contract_expiry && r.contract_expiry < todayIso).length, act.length, "high", "Renewal missed");
  addCheck("Contracts expiring in 90 days", act.filter(r=>r.contract_expiry && r.contract_expiry>=todayIso && r.contract_expiry<=H.isoDate(H.addDays(today,90))).length, act.length, "medium", "Renewal pipeline");
  addCheck("Age below 18 or above 60", rows.filter(r=>r.age!=null && (r.age<18 || r.age>60)).length, rows.length, "medium", "Check DOB accuracy / retirement policy");
  addCheck("Engagement score missing (active)", act.filter(r=>r.engagement_score==null).length, act.length, "medium", "Risk scoring incomplete");
  addCheck("Performance score missing (active)", act.filter(r=>r.performance_score==null).length, act.length, "low", "Review cycle gap");
  addCheck("Review older than 12 months", act.filter(r=>r.last_review_date && r.last_review_date < H.isoDate(H.addDays(today,-365))).length, act.length, "medium", "Overdue reviews");
  addCheck("Probation status always 'No'", rows.filter(r=>r.probation==="No").length===rows.length ? rows.length : 0, rows.length, "low", "Probation field unused — verify process exists");

  const failed = checks.filter(c=>c.count>0);
  const sevClass = l => l==="high"?"red":l==="medium"?"amber":"blue";

  el.innerHTML = `
    <div class="grid g4">
      <div class="card kpi ${failed.filter(c=>c.level==="high").length?"bad":""}"><span class="bar"></span>
        <div class="label">Trust Score <span class="tag">data hygiene</span></div>
        <div class="value">${Math.max(0, 100 - Math.round(failed.reduce((s,c)=>s + (c.level==="high"?8:c.level==="medium"?4:1), 0)))}<small>/100</small></div>
        <div class="delta">${failed.length} checks failed out of ${checks.length}</div></div>
      <div class="card kpi ${failed.filter(c=>c.level==="high").length?"bad":"warn"}"><span class="bar"></span>
        <div class="label">High-severity Issues</div><div class="value">${fmtInt(failed.filter(c=>c.level==="high").length)}</div>
        <div class="delta">Regulatory / reporting risk</div></div>
      <div class="card kpi warn"><span class="bar"></span>
        <div class="label">Missing Fields (all checks)</div><div class="value">${fmtInt(missingTotal)}</div>
        <div class="delta">across ${fmtInt(rows.length)} records</div></div>
      <div class="card kpi gold"><span class="bar"></span>
        <div class="label">Compliance-driven Flags</div><div class="value">${fmtInt(act.filter(r=>r.compliance_flags.length).length)}</div>
        <div class="delta">salary band + manager + contract</div></div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>Data Quality Checks <span class="tag">master file</span></h3></div>
        <p class="sub">HR master data ki sab se aam bimariyan — jo check pass ho gaya wo count 0 ke saath dikh raha hai.</p>
        <div class="table-wrap" style="max-height:460px">
        <table><thead><tr><th>Check</th><th class="num">Issues</th><th>%</th><th>Severity</th><th>Why it matters</th></tr></thead><tbody>
          ${checks.map(c=>`<tr>
            <td><b>${esc(c.name)}</b></td>
            <td class="num" style="font-weight:700;color:${c.count? "var(--danger)":"var(--ok)"}">${fmtInt(c.count)}</td>
            <td class="num">${c.denom?fmtPct(c.count/c.denom*100):"–"}</td>
            <td><span class="chip ${sevClass(c.level)}">${c.level}</span></td>
            <td style="white-space:normal;min-width:180px">${esc(c.note)}</td></tr>`).join("")}
        </tbody></table></div>
        ${critFoot(`<b>Critical:</b> Ye checks <b>rules</b> hain, guarantee nahi. Duplicate detection sirf name+DOB se hai — same naam wale do log bhi ho sakte hain, is liye manual review ke bina delete na karein. Aur: "0 issues" ka matlab ye nahi ke data sahi hai — sirf ye ke <i>ye</i> checks pass hue hain.`)}
      </div>
      <div>
        <div class="card">
          <div class="card-head"><h3>Missing Values by Field <span class="tag">all records in filter</span></h3></div>
          ${H.hbars(missingSummary.map(f=>({label:f.label, value:f.missing})), {w:560, rowH:28, labelW:130, color:it=>it.value>0?C.gold:C.green, valueFmt:fmtInt})}
          ${critFoot(`<b>Critical:</b> Missing DOB (${missingSummary.find(f=>f.label==="Date of birth")?.missing||0}) age-based analysis (retirement, compliance) ko affect karta hai. Missing qualification (${missingSummary.find(f=>f.label==="Qualification")?.missing||0}) training-gap report ko adhura karega. Missing manager ${fmtInt(act.filter(r=>r.level!=="L5" && !r.manager_id).length)} active records mein hai — ye isi data se nikla hai, source HRIS mein debug karein.`)}
        </div>
        <div class="card" style="margin-top:14px">
          <div class="card-head"><h3>Data Hygiene Remediation Plan <span class="tag">priority order</span></h3></div>
          <div class="callout info">
            <b>Week 1 (high severity):</b>
            <ul>
              <li>${fmtInt(act.filter(r=>r.level!=="L5" && !r.manager_id).length)} active records ka manager assign karein — reporting line fix.</li>
              <li>${fmtInt(act.filter(r=>r.contract_expiry && r.contract_expiry < todayIso).length)} expired contracts turant review — legal risk.</li>
              <li>Exit date missing wale inactive records clean karein (attrition under-count ho raha hai).</li>
            </ul>
          </div>
          <div class="callout warn" style="margin-top:8px">
            <b>Week 2–4 (medium):</b> DOB & qualification missing fields bharein; salary band exceptions (ceiling/floor) compensation committee ko referral karein; 90-day expiring contracts ka renewal calendar banayein.
          </div>
          <div class="callout info" style="margin-top:8px">
            <b>Prevention (root cause):</b> HRIS/Excel mein <b>mandatory fields</b> enforce karein, weekly duplicate-check run karein, aur monthly "master data health review" ko HR ops ka SLA banayein.
          </div>
          ${critFoot(`<b>Critical:</b> Data clean karna ek baar ka kaam nahi — agar source system (Excel HRIS) mein validation nahi lagayi to 3 mahine mein wahi ganda data wapas aa jayega. Fix the process, not just the file. Aur: "Trust Score" ek heuristik hai — isko management KPI na banayein warna log sirf score ke liye data theek karenge, actually nahi.`)}
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// TAB 7 — CRITICAL REVIEW & PLAN
// ============================================================================
function renderPlan(){
  const el = $("#page-plan"); if(!el) return;
  const base = H.baseView(), m = H.metrics(base);
  const _act = active(base);
  const planStats = {
    missingMgr: _act.filter(r=>r.level!=="L5" && !r.manager_id).length,
    expired: _act.filter(r=>r.contract_expiry && r.contract_expiry < H.isoDate(H.TODAY())).length,
    expiring: _act.filter(r=>r.contract_expiry && r.contract_expiry >= H.isoDate(H.TODAY()) && r.contract_expiry <= H.isoDate(H.addDays(H.TODAY(),90))).length,
    missingDob: _act.filter(r=>!r.dob).length,
    missingQual: _act.filter(r=>!r.qualification).length,
  };

  el.innerHTML = `
    <div class="callout info" style="margin-bottom:14px">
      <b>Seedhi baat:</b> Ye dashboard ek <b>HR Command Center</b> hai jo aapke employee master data se live banta hai. Neeche critically dekha gaya hai ke ye data kya bata sakta hai, kya nahi, aur ek HR ko isse <b>kaam kaise nikalna</b> hai. Customer-facing analytics (revenue, sales, etc.) is dashboard ka scope nahi hai — wo CRM/finance system se aayega.
    </div>

    <div class="grid g2">
      <div class="card">
        <div class="card-head"><h3>1. Jo numbers abhi mil rahe hain <span class="tag">is dataset se</span></h3></div>
        <div class="grid g2" style="margin-top:6px">
          ${statBox("Active headcount", fmtInt(m.headcount), "status = Active")}
          ${statBox("Attrition (12m)", fmtPct(m.attritionPct), m.leavers12 + " leavers")}
          ${statBox("Annual payroll", fmtPKR(m.payrollAnnual), fmtPct(m.payrollToRevenue) + " of revenue")}
          ${statBox("Avg tenure", m.avgTenure==null?"–":fmt(m.avgTenure,1)+" yrs", "active employees")}
          ${statBox("Avg engagement", m.avgEng==null?"–":fmt(m.avgEng,1)+"/100", "self-reported survey")}
          ${statBox("High-risk employees", fmtInt(m.highRisk), "engagement < 45")}
        </div>
        ${critFoot(`<b>Critically dekhein:</b> Ye sab metrics <i>master data</i> par based hain. Agar hire dates, exits, ya engagement survey missing/adhura hai to har number shift ho jayega. Pehle Data Quality tab ka Trust Score dekhein — uske bina in numbers par 100% bharosa na karein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>2. Dashboard ke liye zaroori data <span class="tag">master file columns</span></h3></div>
        <p class="sub">Aapke employee master mein ye 6 blocks hone chahiye — warna dashboard adhura rahega:</p>
        <div class="list">
          ${[
            ["Identity", "employee_id, name, CNIC (masked), DOB, gender, city"],
            ["Job & Org", "department, job_title, level/grade, manager_id, hire_date, employment_type, shift"],
            ["Pay & Cost", "gross_salary, allowances, bonus, overtime, deductions, net, salary band/comp_ratio"],
            ["Leaving", "status, exit_date, exit_type, exit_reason, last_working_day"],
            ["Performance & Growth", "performance rating, last_review_date, training completed, promotion history, engagement score"],
            ["Contracts & Compliance", "contract_type, contract_expiry, probation end, leave balance, EOBI/statutory flags"],
          ].map(([t,d])=>`<div class="li"><div class="grow"><div class="who">${esc(t)}</div><div class="meta">${esc(d)}</div></div></div>`).join("")}
        </div>
        <p class="sub" style="margin-top:10px">Hamari demo file mein ${H.STORE.columns.length} columns hain — <code>data/employee_master.csv</code> column dictionary ke liye <code>docs/design-note.md</code> dekhein.</p>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="card-head"><h3>3. Kis type ka dashboard ban sakta hai? <span class="tag">options & recommendation</span></h3></div>
      <p class="sub">Employee master data se 6 tarah ke dashboards ban sakte hain. Har ek ka trade-off neeche:</p>
      <div class="grid g3">
        ${[
          ["must", "Type A — HR Command Center (ye wala)", "Sab kuch ek jagah: headcount, attrition, payroll, org health, data quality. Executive + HR ops dono ke liye. <b>Recommend: yahi banao.</b>", "Har roz ka tool — ek hi file, koi setup nahi. Limit: master data se aage kuch nahi bata sakta."],
          ["must", "Type B — Master Data Explorer", "Table + filters + employee detail card + export. HR operations ka daily driver — data entry errors pakadne ke liye. <b>Is dashboard ka Tab 5.</b>", "Sab se zyada use hone wala view. Limit: insights nahi deta, sirf data dikhata hai."],
          ["should", "Type C — Attrition & Retention War Room", "Exit trend, reasons, hotspots, early-exit analysis, retention risk watchlist. Monthly HR review ke liye.", "Sirf tab kaam karta hai jab exit_reason aur exit interviews structured hon."],
          ["should", "Type D — Payroll & Cost Control", "Payroll mix, compa-ratio, band breaches, dept cost, gender pay gap. Finance ke saath joint review ke liye.", "Monthly closing ke baad run karein; real salary bands ke bina compa-ratio adhura."],
          ["later", "Type E — Org Health & Succession", "9-box, org chart, span of control, reporting depth, high-potential pipeline, vacancy ageing. HRBP + leadership ke liye.", "Abhi banao jab manager_id 100% clean ho. Warna org chart galat aayega."],
          ["skip", "Type F — 'Predictive' Attrition AI", "ML model jo bataye kaun chhodega. <b>Abhi skip karein.</b>", `${m.total} records, ${m.leavers12} exit events — model overfit hoga aur false confidence dega. 1-2 saal clean data ke baad.`],
        ].map(([lv,title,desc,verdict])=>`
          <div class="card type-card" style="box-shadow:none;background:#fbfcfe">
            <span class="badge ${lv}">${lv==="must"?"Must build":lv==="should"?"Should build":lv==="later"?"Later":"Skip"}</span>
            <h3 style="font-size:13.5px">${esc(title)}</h3>
            <div style="font-size:12.5px;color:#3d4f63">${desc}</div>
            <div class="verdict">${verdict}</div>
          </div>`).join("")}
      </div>
      ${critFoot(`<b>Critical — ye dashboard kya NAHI kar sakta:</b> (1) Customer satisfaction, revenue per employee, ya sales performance nahi bata sakta — wo CRM/finance data chahiye. (2) "Kaun chhodega" predict nahi kar sakta — ye sirf current signals (engagement, tenure) dikhata hai. (3) Legal compliance certify nahi karta — CNIC, tax, EOBI verification alag system se. (4) Attrition ke causes nahi batata, sirf patterns; causes ke liye exit interviews padhna padega.`)}
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>4. Aapke master data ki critical kamzoriyan <span class="tag">is dataset par</span></h3></div>
        <div class="callout warn">
          <ul>
            <li><b>Missing manager on ${fmtInt(planStats.missingMgr)} active records:</b> reporting line incomplete — org chart/span analysis under-report karega.</li>
            <li><b>${fmtInt(planStats.expired)} contracts expired, ${fmtInt(planStats.expiring)} expiring in 90 days:</b> legal aur renewal risk — master data mein contract_expiry se pakda gaya.</li>
            <li><b>Exit date sirf leavers ke liye:</b> agar koi "Inactive" hai bina exit_date ke, attrition count se gayab.</li>
            <li><b>Engagement/performance derived scores hain:</b> ye demo mein generated hain — real company mein survey/rating cycle se aayenge, warna 9-box bekaar hai.</li>
            <li><b>DOB ${fmtInt(planStats.missingDob)} aur qualification ${fmtInt(planStats.missingQual)} active records mein missing:</b> compliance aur training reporting adhuri.</li>
            <li><b>Salary band assumption:</b> compa-ratio band = level midpoint ±15% assume kiya; real bands ke bina flags approximate hain.</li>
          </ul>
        </div>
        ${critFoot(`<b>Critical soch:</b> Sab se bada risk ye nahi ke data ganda hai — ye ke dashboard <i>confident</i> dikhta hai gande data ke saath bhi. Is liye har KPI card par ⚠ critical note hai, aur Data Quality ka Trust Score upar rakha gaya hai. Numbers ko board meeting mein le jaane se pehle Trust Score ≥ 90 karein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>5. 30-din ka action plan <span class="tag">HR head ke liye</span></h3></div>
        <div class="steps" style="grid-template-columns:1fr">
          <div class="step"><div class="n">1</div><h4>Data fix karein (Week 1)</h4><p>Manager missing ${fmtInt(planStats.missingMgr)} records, expired contracts ${fmtInt(planStats.expired)}, exit_date missing — teen high-severity issues pehle. Trust Score 90+ target.</p></div>
          <div class="step"><div class="n">2</div><h4>Real CSV plug karein (Week 2)</h4><p><code>data/employee_master.csv</code> ko apne HRIS export se replace karein (same columns), phir <code>python3 scripts/build_embed.py</code> chalayein — dashboard live ho jayega.</p></div>
          <div class="step"><div class="n">3</div><h4>Salary bands define karein (Week 2–3)</h4><p>Har department × level ka approved band (min/mid/max) — compa-ratio aur band flags tab hi sach bolenge.</p></div>
          <div class="step"><div class="n">4</div><h4>Monthly review ritual (Week 4+)</h4><p>Attrition War Room meeting: top 2 hotspot departments, early exits (<6m), retention watchlist — har month same 5 metrics track karein.</p></div>
          <div class="step"><div class="n">5</div><h4>Exit interview template (ongoing)</h4><p>8 fixed reason codes + 3 open questions. 3 mahine mein actionable exit data milega.</p></div>
        </div>
      </div>
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-head"><h3>6. Ye dashboard kaise use karein <span class="tag">daily / weekly</span></h3></div>
        <dl class="kv" style="margin-top:6px">
          <dt>Executive tab</dt><dd>Har Monday subah — 8 KPIs + department scorecard + alerts. 2 minute.</dd>
          <dt>People & Org</dt><dd>Monthly — 9-box, high-potentials, span of control, retention watchlist.</dd>
          <dt>Attrition</dt><dd>Monthly HR review — trend, reasons, hotspots, recent leavers.</dd>
          <dt>Payroll</dt><dd>Monthly closing ke baad — cost structure, compa-ratio exceptions, gender gap.</dd>
          <dt>Master Data</dt><dd>Daily — koi bhi employee dhoondhna, export karna, detail card dekhna.</dd>
          <dt>Data Quality</dt><dd>Har hafte — Trust Score aur failing checks ko zero karne ka target.</dd>
        </dl>
        ${critFoot(`<b>Critical:</b> Dashboard ek habit hai, ek project nahi. Agar hafte mein ek baar nahi khola jayega to data entry log bhi dhile pad jayenge. Isko HR ops meeting ka fixed agenda item banayein.`)}
      </div>
      <div class="card">
        <div class="card-head"><h3>7. Scope & disclaimers <span class="tag">padhna zaroori hai</span></h3></div>
        <div class="callout warn">
          <ul>
            <li><b>Demo data:</b> is file mein ${fmtInt(m.total)} synthetic employees hain (naam/email/phone placeholder). Ye kisi real person ka data nahi.</li>
            <li><b>Fake patterns:</b> demo mein kuch patterns deliberately inject kiye gaye hain (retention risk, flags) taake widgets meaningful lagein — real data par ye numbers alag honge.</li>
            <li><b>Attrition formula:</b> simple average-headcount method. Annualised, rolling 12-month window; seasonality adjust nahi.</li>
            <li><b>Payroll:</b> gross + allowances + bonus + overtime; employer benefits, EOBI share, gratuity, leave encashment shamil nahi.</li>
            <li><b>Privacy:</b> real data par ye dashboard sirf authorized HR logon ke liye ho; salary/DOB/performance sab sensitive hai. Share karte waqt export se PII columns hata dein.</li>
          </ul>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// SHELL — filters, tabs, render dispatch
// ============================================================================
function renderActive(){
  if(TAB==="exec") renderExec();
  else if(TAB==="people") renderPeople();
  else if(TAB==="attrition") renderAttrition();
  else if(TAB==="payroll") renderPayroll();
  else if(TAB==="table") renderTable();
  else if(TAB==="quality") renderQuality();
  else if(TAB==="plan") renderPlan();
}

function refresh(){
  H.applyFilters();
  // update hint + tab counts
  const m = H.metrics(H.baseView());
  const hint = $("#filter-hint");
  const v = H.VIEW().length;
  if(hint) hint.innerHTML = `<b>${fmtInt(m.headcount)}</b> active employees · <b>${fmtInt(m.total)}</b> total records · ${fmtInt(m.leavers12)} leavers (12m) · <b>${fmtInt(v)}</b> rows match current filters (table view). Har number master data se live compute hota hai.`;
  renderActive();
}

function refillFilters(){
  const F = H.FILTERS();
  const depts = [...new Set(H.ROWS().map(r=>r.department).filter(Boolean))].sort();
  const cities = [...new Set(H.ROWS().map(r=>r.city).filter(Boolean))].sort();
  const levels = [...new Set(H.ROWS().map(r=>r.level).filter(Boolean))].sort();
  const fill = (id, values, label, cur) => {
    const sel = $(id); if(!sel) return;
    sel.innerHTML = `<option value="">All ${esc(label)}</option>` + values.map(v=>`<option value="${esc(v)}"${cur===v?" selected":""}>${esc(v)}</option>`).join("");
  };
  fill("#f-dept", depts, "departments", F.dept); fill("#f-city", cities, "cities", F.city); fill("#f-level", levels, "levels", F.level);
  if($("#f-status")) $("#f-status").innerHTML = `<option value="">All statuses</option><option value="Active"${F.status==="Active"?" selected":""}>Active</option><option value="Inactive"${F.status==="Inactive"?" selected":""}>Inactive / leavers</option>`;
}

function initShell(){
  const meta = H.STORE.meta || {};
  const [y, mo, d] = (meta.generated_on || "").split("-");
  const genLabel = y ? `${d} ${MONTHS[+mo-1]} ${y}` : "";
  if($("#gen-date")) $("#gen-date").textContent = genLabel;
  if($("#company-name")) $("#company-name").textContent = meta.company || "HR Command Center";

  refillFilters();

  $("#f-dept")?.addEventListener("change", e=>{ H.setFilters({dept:e.target.value}); page=1; refresh(); });
  $("#f-city")?.addEventListener("change", e=>{ H.setFilters({city:e.target.value}); page=1; refresh(); });
  $("#f-level")?.addEventListener("change", e=>{ H.setFilters({level:e.target.value}); page=1; refresh(); });
  $("#f-status")?.addEventListener("change", e=>{ H.setFilters({status:e.target.value}); page=1; refresh(); });
  $("#f-reset")?.addEventListener("click", ()=>{
    H.setFilters({dept:"", city:"", level:"", status:"", q:""});
    ["#f-dept","#f-city","#f-level","#f-status"].forEach(id=>{ if($(id)) $(id).value=""; });
    page=1; refresh();
  });

  // tabs
  const tabs = $$(".tab");
  const showTab = name => {
    TAB = name;
    tabs.forEach(t=>t.classList.toggle("active", t.dataset.tab===name));
    $$(".page").forEach(p=>p.classList.toggle("active", p.id==="page-"+name));
  };
  tabs.forEach(t=> t.addEventListener("click", ()=>{ showTab(t.dataset.tab); renderActive(); window.scrollTo({top:0,behavior:"smooth"}); }));
  showTab(TAB);
  refresh();
}

// exposed for the uploader (assets/upload.js) — rebuild everything after new data is loaded
window.HR_UI = {
  refreshAll: function(){
    const meta = H.STORE.meta || {};
    if($("#company-name")) $("#company-name").textContent = meta.company || "HR Command Center";
    const [y, mo, d] = (meta.generated_on || "").split("-");
    if($("#gen-date")) $("#gen-date").textContent = y ? `${d} ${MONTHS[+mo-1]} ${y}` : "";
    refillFilters(); page = 1; refresh();
  }
};

// called from app.js after normalise()
window.initUI = function(){
  try{
    initShell();
  }catch(err){
    console.error("UI init error", err);
    document.body.insertAdjacentHTML("afterbegin", `<div class="callout bad" style="margin:16px">Dashboard render error: ${esc(err.message)}</div>`);
  }
};
})();
