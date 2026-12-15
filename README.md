# Danish Zaib — HR Command Center

Employee Master Data se bana ek **HR dashboard** (single-page, no backend, no external libraries):
headcount, attrition, payroll, org health, aur data quality — sab ek jagah.

![tab](https://img.shields.io/badge/tabs-7-0f5c4b) ![deps](https://img.shields.io/badge/dependencies-0-c98a1b) ![data](https://img.shields.io/badge/data-synthetic%20demo-7b8a9c)

## Kholne ka tareeqa

**Sab se aasan — ek hi file:** `hr-dashboard-single.html` double-click karein.
CSS + data + JS sab isi file ke andar hain (238 KB) — kisi folder, server, ya internet ki zaroorat nahi.
WhatsApp/email se bhej dein, kisi bhi laptop par chal jayegi.

```bash
# ya multi-file version (index.html + assets/ + data/) local server se
python3 -m http.server 8000   # http://localhost:8000
```

## Kya kya hai

| File | Kaam |
|---|---|
| **`hr-dashboard-single.html`** | **Ek hi self-contained HTML file — sirf yehi share karein** |
| `index.html` | Dashboard shell (7 tabs, filters, print view) |
| `assets/app.js` | Data loading, filters, metrics, SVG chart helpers |
| `assets/views.js` | Tabs ke renderers + critical notes |
| `assets/styles.css` | Design system |
| `scripts/generate_data.py` | **Demo** synthetic employee data generator (282 records, 46 cols) |
| `scripts/build_embed.py` | CSV → `data/embed.js` (taake file:// par chale) |
| `scripts/build_single_html.py` | Sab kuch ek `hr-dashboard-single.html` mein inline karta hai |
| `scripts/apply_data.py` | Apni CSV ko dashboard mein daalne wala one-command script |
| `data/column-mapping.csv` | Har column ka required/optional status + missing par kya hota hai |
| `data/sample_minimal.csv` | Example CSV (different headers/date formats ke saath) |
| `data/employee_master.csv` | Employee master file (synthetic demo data) |
| `data/meta.json` | Company profile, revenue, generated date |
| `data/hr_events.json` | Requisitions, headcount plan, training |
| `docs/design-note.md` | **Critically dekhein:** design rationale, dashboard types (A–F), data kamzoriyan, action plan |

## Apna real data lagana

```bash
# 1) apni HRIS export ko data/employee_master.csv se replace karein (same columns)
# 2) data/meta.json mein company/revenue/generated_on update karein
# 3) rebuild (dono files update ho jayengi)
python3 scripts/build_embed.py
python3 scripts/build_single_html.py   # -> hr-dashboard-single.html (share karne wali single file)
```



## Excel / CSV upload — browser se seedha

Dashboard ke top bar mein **"⬆ Excel / CSV upload"** button hai. `.xlsx` ya `.csv` choose karein:

1. Sheet select karein (multi-sheet Excel chalega), header row chunein (default auto-detect)
2. Column mapping dikhti hai — auto-detect ho jati hai, koi column manually bhi map kar sakte hain
3. Preview dekh kar **Apply** dabayein — data is browser mein save (localStorage) ho jata hai

**Koi server par data nahi jata** — sab kuch browser mein process hota hai.
Purani `.xls` (Excel 97-2003) file support nahi — Excel mein *Save As → .xlsx / CSV* karein (ya `scripts/apply_data.py` use karein).

### CLI se bhi (XLSX ya CSV)

```bash
python3 scripts/apply_data.py apni_file.xlsx --company "Danish Zaib" --revenue 3120000000
python3 scripts/build_embed.py && python3 scripts/build_single_html.py
```
(`apply_data.py` ke liye XLSX par `pip install openpyxl` chahiye; CSV par kuch nahi.)

**Upload ki hui file 100% local hai** — agar aap mujhe data dena chahein to CSV/XLSX chat mein attach karein, ya column names + 2-3 sample rows paste kar dein, main dashboard aapke data par rebuild kar dunga.

## Apna data kaise daalein (2 tareeqe)

### Tareeqa 1 — Sirf 5–6 columns wali simple Excel/CSV (sab se aasan)

`data/employee_master.csv` ki jagah apni CSV `data/` mein daal kar:

```bash
python3 scripts/apply_data.py apni_file.csv --company "Danish Zaib Logistics" --revenue 3120000000
python3 scripts/build_embed.py && python3 scripts/build_single_html.py
```

`apply_data.py` khud header pehchanta hai — `Employee Code`, `Emp ID`, `Designation`, `DOJ`, `LWD`,
`Gross Salary`, `Working/Resigned`, `DD/MM/YYYY` dates — sab auto map ho jata hai (aliases script ke andar hain).

**Zaroori (must-have) columns:**

| Column | Example | Kyun |
|---|---|---|
| `name` ya `employee_id` | Ayesha Khan / EMP-001 | pehchan |
| `department` | Finance | sab charts ka base |
| `status` | Active / Inactive (ya Working / Resigned / Left) | headcount + attrition |
| `gross_salary` | 65000 | payroll |

**Recommended (in ke bina dashboard adhura):** `hire_date` (tenure), `exit_date` (attrition),
`manager_id` (org chart/span), `level` (L1–L5), `city`, `gender`, `engagement_score`, `performance_score`,
`contract_expiry`, `qualification`, `dob`.

**Auto-derive ho jate hain (aapko dene ki zaroorat nahi):** age (dob se), tenure (hire_date se),
gross_total, net_salary, compa flags, span_of_control, reporting_depth, retention_risk, performance_band, high_potential, flags.

### Tareeqa 2 — Full 46-column format

`data/employee_master.csv` ka format copy karein (ya `data/sample_minimal.csv` se shuru karein).
Har column ka detail + missing hone par kya hota hai: **`data/column-mapping.csv`**.

### Excel dates ka dhyan
`DD/MM/YYYY` (Pakistan default) aur `YYYY-MM-DD` dono chalte hain. Excel serial numbers bhi.
Agar aapki sheet `MM/DD/YYYY` US format mein hai to 12 se kam din ambiguous ho sakte hain — CSV save karte waqt date format check karein.

## 7 tabs

1. **Executive Summary** — 8 KPIs, hires vs exits, department scorecard, auto alerts
2. **People & Org** — mix, 9-box (engagement × performance), HIPO, retention watchlist, span of control
3. **Attrition** — trend, reasons, dept/level/shift hotspots, early exits, replacement cost
4. **Payroll & Cost** — cost structure, compa-ratio, gender pay gap, salary ranges
5. **Master Data** — searchable/sortable table, employee detail card, CSV/JSON export
6. **Data Quality** — 22 automated checks, Trust Score, remediation plan
7. **Critical Review & Plan** — dashboard types (A–F), kamzoriyan, 30-din action plan

> **Note:** Ye demo data synthetic hai (koi real employee nahi). Har KPI par ⚠ critical note hai —
> management ko dikhane se pehle padh lein. Poori tafseel: [`docs/design-note.md`](docs/design-note.md).
