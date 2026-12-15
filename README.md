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
