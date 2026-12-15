# Danish Zaib — HR Command Center · Design Note & Critical Review

> Ye document batata hai ke dashboard **kya** hai, **kyun** aise banaya gaya hai, aapke employee master
> data ki **kya kamzoriyan** hain, aur agla step **kya** hona chahiye.

---

## 1. Ek line mein

**Employee Master Data se bana HR Command Center** (single-page, no backend, no dependencies) jo
headcount → attrition → payroll → org health → data quality — sab ek jagah live compute karta hai.
Har KPI ke neeche ek **⚠ critical note** hai: "ye number kya NAHI bata raha".

## 2. Kholne ka tareeqa

```bash
# Option A — seedha double-click
open index.html            # file:// par chalta hai (data embedded hai)

# Option B — local server (agar aap data/ se live fetch karna chahein)
python3 -m http.server 8000
# phir browser mein: http://localhost:8000/
```

Agar aap `data/embed.js` delete kar dein to dashboard `data/employee_master.csv` se live fetch karega
(local server ke saath). Warna embedded data use hota hai — is liye double-click kaam karta hai.

### Apna real data plug karna (3 commands)

```bash
# 1) apni HRIS/Excel export ko is format mein rakhein: data/employee_master.csv (same columns)
# 2) data/meta.json mein company/revenue update karein
# 3) rebuild + refresh
python3 scripts/build_embed.py
```

Column names badalna ho to `scripts/build_embed.py` ke columns CSV header se hi aa jaate hain —
dashboard dynamic columns read karta hai (46 hardcoded nahi).

## 3. Dashboard ke 7 tabs — kis liye

| Tab | Kya dikhata hai | Kab kholna hai |
|---|---|---|
| **Executive Summary** | 8 KPIs, hires-vs-exits trend, department scorecard, auto alerts | Har Monday (2 min) |
| **People & Org** | Gender/mode/tenure/age mix, 9-box (engagement × performance), HIPO list, retention watchlist, span of control, reporting lines | Monthly HRBP review |
| **Attrition** | 12m exit trend, reasons, dept/level/shift attrition, early-exit (<6m) analysis, recent leavers, replacement cost estimate | Monthly attrition review |
| **Payroll & Cost** | Cost structure (gross/allowance/bonus/OT), compa-ratio distribution, dept cost, gender pay gap, level salary ranges, outliers | Monthly closing ke baad |
| **Master Data** | 282 records ka searchable/sortable table, employee detail card (manager chain, directs, flags), CSV/JSON export | Daily — koi bhi employee dhoondhna |
| **Data Quality** | 22 automated checks, Trust Score, missing-values chart, remediation plan | Har hafte — Trust Score 90+ target |
| **Critical Review & Plan** | Dashboard types (A–F) ka comparison, master data ki kamzoriyan, 30-din action plan, disclaimers | Ek baar poora padhein |

Filters (Department / City / Level / Status) **sab tabs par** lagte hain — aur KPI hamesha
**status filter ignore** karta hai taake attrition theek dikhe ("Active" filter par bhi leavers count ho).

## 4. Master file ki 6 zaroori blocks (46 columns)

| Block | Columns | Dashboard mein kahan use hota hai |
|---|---|---|
| Identity | employee_id, name, gender, dob, age, city, email, phone | People tab, Master Data, Duplicate check |
| Job & Org | department, job_title, level, manager_id, hire_date, hire_fy, tenure_years, work_mode, shift, qualification, source_of_hire, probation | Org charts, span, tenure mix, 9-box |
| Pay & Cost | gross_salary, allowances, bonus, overtime, deductions, net_salary, gross_total, comp_ratio | Payroll tab, compa-ratio, flags |
| Leaving | status, exit_date, exit_fy, exit_type, exit_reason | Attrition tab (attrition = leavers ÷ avg headcount) |
| Performance & Growth | performance_score, performance_band, engagement_score, attendance_score, last_review_date, leave_balance, is_high_potential, retention_risk | 9-box, HIPO, watchlist |
| Contracts & Compliance | contract_expiry, compliance_flag, people_flag, span_of_control, reporting_depth | Data Quality, alerts |

**Derived columns** (compa_ratio, performance_band, is_high_potential, retention_risk,
span_of_control, reporting_depth, flags, age, tenure_years, hire_fy, exit_fy) ko master file mein
manually edit na karein — inko source se recompute karein, warna mismatch aayega.

## 5. Kis type ka dashboard ban sakta hai? (critical comparison)

Aapka jawab: **HR Command Center (Type A) + Master Data Explorer (Type B) ek hi file mein** —
yehi build kiya gaya hai, kyunki 282 employees / 46 columns ke liye yeh sab se zyada value deta hai.

| Type | Kya hai | Verdict |
|---|---|---|
| **A — HR Command Center** | Sab kuch ek jagah (ye dashboard) | ✅ **Banao** — roz ka tool |
| **B — Master Data Explorer** | Table + filters + detail card + export | ✅ **Banao** — Tab 5, sab se zyada use hoga |
| **C — Attrition War Room** | Trend, reasons, hotspots, watchlist | ✅ Monthly review ke liye — Tab 3 |
| **D — Payroll & Cost Control** | Cost mix, compa-ratio, band breaches, gap | ✅ Finance ke saath — Tab 4 |
| **E — Org Health & Succession** | 9-box, org chart, span, HIPO, vacancy ageing | 🟡 Baad mein — jab manager_id 100% clean ho |
| **F — Predictive Attrition AI** | ML "kaun chhodega" | ❌ **Abhi skip** — 282 records par overfit, false confidence |

**Jo ye dashboard NAHI kar sakta (scope se bahar):**
- Customer satisfaction / revenue per employee / sales performance → CRM/Finance data chahiye (sirf revenue aggregate meta.json se aata hai).
- "Kaun chhodega" prediction → ye current signals dikhata hai, prediction nahi.
- Tax/EOBI/CNIC compliance certify karna → ye master data hygiene hai, legal verification alag system se.
- Attrition ke *causes* → patterns dikhte hain, causes exit interviews se aate hain.

## 6. Is demo dataset ki critical kamzoriyan (sach mein)

Ye synthetic (demo) data hai — 282 employees, 15 Dec 2026 snapshot. Real data par ye numbers alag honge.
Lekin isme kuch aisi cheezein hain jo **real HR export mein bhi milti hain**, aur dashboard unhe pakadta hai:

- **Missing manager (3 active records):** `manager_id` blank hai → org chart/span under-report karta hai.
- **Expired contracts (17–18) + 90-day expiring (31):** renewal legal risk.
- **Status "Inactive" bina exit_date:** attrition count se gayab ho jata hai — master data mein exit_date 100% bharna zaroori.
- **Engagement/performance scores:** demo mein generated hain. Real company mein ye survey/rating cycle se aane chahiye, warna 9-box bekaar hai.
- **Salary band assumption:** compa-ratio ka "band" = level midpoint ±15% assume kiya gaya hai. Real approved band structure ke bina band-breach flags approximate hain.
- **Attrition method:** simple average-headcount, rolling 12m, seasonality adjust nahi. Chhote departments (6–10 log) ka % noise hai — counts dekhein.
- **Payroll definition:** gross + allowances + bonus + overtime. Employer EOBI share, gratuity, benefits, leave encashment shamil nahi.
- **Tenure at exit** hire-date se calculate hota hai — rehire ho to purani date se inflated.
- **Missing DOB (4) / qualification (6):** age/compliance aur training reporting adhuri.

## 7. Recommendations (priority order)

1. **Week 1 — Data fix:** manager missing, expired contracts, exit_date missing — Trust Score 90+ target.
2. **Week 2 — Real CSV:** export same columns mein + `meta.json` update + `python3 scripts/build_embed.py`.
3. **Week 2–3 — Salary bands:** har department × level ka approved min/mid/max define karein (tab hi compa-ratio sach bolega).
4. **Week 4+ — Ritual:** monthly attrition review, weekly Trust Score check, structured exit-interview codes (8 fixed reasons).
5. **Data privacy:** real data par salary/DOB/performance sensitive hai — export se PII columns hata dein, access control lagayein.
