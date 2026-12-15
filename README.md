# Stylo Retail HR Assistant — Interactive Prototype

Manager-based HR AI Assistant prototype.
Ye ek **fully offline, browser-only** app hai — koi server, API key ya internet connection nahi chahiye. `index.html` ko double-click / browser me open karein aur chal jayega.

> **Status:** Front-end prototype — demo/synthetic data par chalta hai.
> Live Dynamics AX / ESS / Payroll / Basirat connected nahi. Koi HR action execute nahi hota (apply / approve / change / letter issue — sab par **"kindly contact your HR representative"**).

---

## 1. Kaise chalayein

**Sab se aasan (single file):** `Stylo_HR_Assistant_SingleFile.html` — ek hi HTML file, poora app (CSS + JS + data) andar. Kisi bhi computer par copy karein, double-click karein, browser me chal jayega. Koi folder, internet ya server nahi chahiye. (Ye file `python3 tools/build_single_file.py` se banti hai — `index.html` + `assets/` edit karne ke baad script dobara chalayein.)

Ya **source version:**

1. `index.html` ko browser (Chrome / Edge recommended) me open karein.
2. Demo account se login karein:

| Login ID | Password  | Role | Scope |
|----------|-----------|------|-------|
| `M001`   | `demo1234`| Store Manager | CS High Street Sahiwal (104053) — 8 employees |
| `M002`   | `demo1234`| Store Manager | Emporium Mall Lahore (104078) — 6 employees |
| `M003`   | `demo1234`| Store Manager | Dec se Packages Mall (104091) — Nov me 104115 par tha (transfer demo) |
| `M004`   | `demo1234`| Area Sales Manager | Stores 104102 + 104115 |
| `M005`   | `demo1234`| Cluster Manager | Stores 104126 + 104137 |
| `M006`   | `demo1234`| Store Manager | Naya store 104159 — abhi team 0 |
| `HRADMIN`| `admin1234`| HR Admin | Sab stores / 30 employees |

Login ke baad try karein:

- `mere store mein kis employee ki attendance issue hai?`
- `Abdul Jabbar ki salary kam kyun ayi?`
- `Sana Yousaf ki leave balance batao`
- `Ali Raza ki salary explain karo` → (M001 par access denied — permission demo)
- `PF/CF loan ki eligibility kya hai`
- `old policy kya thi` → (legacy vs current)
- `میری ٹیم میں کون کون ہے؟` · `علی رضا کی تنخواہ کم کیوں آئی؟`
- `early out policy kya hai` → (pending — AI guess nahi karta)
- 📎 attach: `samples/sample_salary_sheet.xlsx` ya `samples/sample_attendance_sheet.xlsx`

Demo clock: **15 December 2026**. Nov 2026 complete + payroll processed; Dec 2026 (1–14) partial/draft.

---

## 1b. Employee Master (real data — 665 employees)

`data/employee_master_extracted.csv` → `assets/js/data/master-data.js` (`tools/build_master_data.py`)

Employee Master sheet (aap ke screenshot se OCR-extracted — 665 employees, 62 locations, 61 Store Managers) prototype me **profile layer** ke tor par shamil hai:

| Field | Detail |
|-------|--------|
| Employees | 665 (code 9-digit, e.g. `000040131`), 62 locations, clusters Bronze 241 / Silver 203 / Gold 107 / Diamond 50 / Platinum 64 |
| Designations | Sales Associate Footwear 189, Non-Footwear 179, Stock Controller 147, Store Manager 61, Retail Coordinator 39, Gallery In-Charge 26, Imam Masjid 23 |
| Status | Permanent 635, Trainee 30 |
| Departments | Stylo Retial 580, Stylo Franchise 50, Stylo AJK Retail 34 |

**Kaise use karein:**
- **Store Manager login** = employee code (9 digits) + `demo1234` — e.g. `000008860` (CS High Street Sahiwal, 13 employees). Har store ka apna Store Manager (M2) login banta hai (61 stores). Login screen par "Real Employee Master logins" section me 4 ready chips hain.
- Login ke baad "meri team dikhao" → us store ke saare employees (code, designation, cluster).
- Kisi bhi employee ka **profile** (designation, store, cluster, department, joining date, service) Employee Master se verify hota hai: `"000040131 ka profile dikhao"` ya naam se (agar unique ho).
- **Important (honest scope):** is prototype me **attendance / payroll / leave / roster / loan records sirf demo teams (M001–M006)** ke liye load hain. Master employees par aisi query aaye to bot *"record system me load nahi — guess nahi karunga, kindly HR se contact karein"* kehta hai (zero fake numbers).
- Naam ambiguous ho (e.g. `Ali Raza` 8 employees, `Abdul Jabbar` 3) to bot disambiguation list deta hai — full name + code + store ke saath; code ke saath poochein to seedha answer.
- Data source file milne par: `data/employee_master_extracted.csv` replace karein (koi OCR issue ho to theek karein) → `python3 tools/build_master_data.py` → single file rebuild `python3 tools/build_single_file.py`.

> Note: OCR se aaya data hai — 4 employees ki joining date source me missing thi (`000029980, 000008750, 000038994, 000035330`), 1 ki designation missing (`000035330`, grade N-A). Bot in fields par guess nahi karta — "HR se confirm karein" kehta hai. Original Excel file se ye fields maslan verify kar lein.

---

## 2. Features (jo is prototype me working hain)

**A. Manager login & permission model**
- Login = Manager Code + Password (employee-level login nahi)
- Manager → assignment → employees (store-scoped)
- Manager transfer: ID permanent, store assignment change (`managerAssignments` history) — M001/M002 Nov vs Dec, M003 Nov 104115 → Dec 104091
- **Current access ≠ historical access** — Nov vs Dec scope alag rehta hai
- HR Admin alias broader access

**B. Natural chat (EN / Roman Urdu / Urdu — language mirror)**
- Offline NLU: language detect → canonicalize (Urdu script + Roman Urdu phrases) → intent classify → entities (dates, numbers, names, store codes)
- ~60 intents; human-like blocks: paragraphs, tables, key-value, formulas, note / ok / warn / HR-escalation
- Follow-up context (`"Abdul Jabbar ki attendance"` → `"aur deduction"` / `"uski leave balance"`)
- Unknown/ambiguous name → list se choose karne ko kehta hai; denied access → clear access-denied reason

**C. Policy knowledge (current confirmed rules)**
- Leave: 12 annual (1/month accrual), 3 paid family, 4 weekly offs, no carry forward, FY-end encashment, leaver → nahi
- Late coming: 120 min/month **OR** 4 occurrences → half-day gross + 5% commission
- Absent: full-day (`Gross ÷ 30 × days`) + 5% commission
- Missing punch: normally manual entry nahi; exceptions = new-hire code delay (max 3 days) / transfer
- Weekly off payment table (SM 1200, RC 1000, SAF/SANF 1000, GIC/SC 800)
- PF/CF loan: 6-month service, once in 6 months, window 11–24, 75% of contribution, 6 fixed installments
- Advance: 20% of basic, window 11–24, 100% recovery current month
- Marriage: self 3 yrs (1 basic / Manager Rs 20,000 + 6 leaves); sister/daughter 1st 8 yrs, 2nd 10 yrs (Rs 50,000 + 6 leaves)
- Benefits: Commission, Ramzan 4,000, Sehri 400, Iftari 400, off-day allowance
- Medical: PESSI (SAF/SANF/GIC/SC) vs Jubilee Card (RC/SM — hospitalization, maternity)
- Hiring: 1–20 window, 2-day unpaid trial, HR interview, code issuance, max 3 days manual entry, matriculation + grooming criteria
- Transfer: ASM → RSM approval → HR, 1st arrival, 17th verification, 20th system transfer, Basirat thumb transfer, new store roster
- Exit: notice SM/RC 30d, other permanent 10d, trainee 1d; shortfall = `Gross ÷ 30 × short days`; F&F PF/CF split (≥1 yr employee+employer, <1 yr employee only); leaver no leave encashment
- Documents: Experience Letter, Service Letter (HR request)
- Deductions: attendance, commission, loan/advance, carton, inventory, EOBI, tax, PESSI
- **Old/Legacy policy** (Nov 2020 manual) sirf poochne par — default me kabhi nahi
- **Pending items** (EOBI/tax/PESSI rates, salary/commission amounts, early out, bonus rule, etc.) par AI **guess nahi karta**

**D. Calculation engine (exact formulas, LLM nahi)**
- Absent deduction, late half-day, 5% commission per event, weekly-off eligibility, leave encashment, PF/CF max + installment, advance, marriage eligibility, notice deduction, commission (sales × %), team summaries
- Har reply ke saath **sources panel**: intent, language, period, normalized query, policy source + status (confirmed / pending / legacy / statutory / demo)

**E. Employee-specific data + team analytics**
- Attendance summary (present, absent, late occurrences/minutes, missing punch, weekly offs availed/worked, manual entries)
- Salary summary / deduction breakdown (Nov 2026 payroll) with policy reasons
- `mere store mein kis ki attendance issue hai` → ranked issue list
- `kis ki 4 se zyada late entries hain` → late-only filter
- `leave balances dikhao` → team leave table
- `November salary list dikhao` → salary table (HR/manager scope)

**F. Document intelligence (offline, browser)**
- 📎 `.xlsx` (minimal ZIP + XML reader via `DecompressionStream`), `.csv`, `.txt`, ya table **paste**
- Salary sheet: Gross = Basic + Housing + Medical · Net = Gross + Commission − Deduction checks (extra deductions PF/CF/loan/tax ko mismatch nahi samajhta)
- Attendance sheet: P/A/L/MP/WO counts, late limit violation, absent/missing punch flags
- Discrepancy milne par → "HR representative se verify/correct karwaein"

**G. Voice (browser)**
- 🎤 Voice input (Web Speech API — Chrome/Edge; Urdu/Roman Urdu/English)
- 🔊 Voice replies toggle (browser TTS; per-message "Suno" button bhi)

**H. UI**
- ChatGPT-style chat: sidebar (session scope, quick actions, team list), chat window, right panel (scope, team snapshot, sources, how-it-works)
- Responsive (mobile sidebar drawer)
- Reset chat, logout, copy reply, quick-action chips, **no external fonts/CDN**

---

## 3. Demo data (synthetic — koi real personal data nahi)

`tools/generate_dummy_data.py` → `assets/js/data/dummy-data.js`
- 6 managers, 9 stores, 30 employees (incl. manager self-records for M001/M002/M003)
- 2 periods: Nov 2026 (complete) + Dec 2026 (1–14 partial)
- Nov payroll (attendance se consistent): absent/late/commission deductions, PF/CF, loan installment, carton/inventory demo, weekly-off payment
- Leave balances (FY 2026-27, as of 15 Dec), Dec roster, loans + marriage history, store sales

**Demo stories (test ke liye khaas):**
- `Abdul Jabbar (E-104053-01)` — 2 absent + 5 late (85 min) → absent ded + half-day + 5% commission (3 events) + PF/CF loan installment
- `Hamza Ali (E-104053-02)` — 4 late / 140 min → minutes limit cross (occurrences 4 hai)
- `Sana Yousaf (E-104053-04)` — 1 absent + 1 missing punch, 54 months service (marriage self eligible)
- `Kashif Mehmood (E-104053-05)` — 1 missing punch
- `Areeba Shah (E-104053-06)` — new hire, 2 manual entries (allowed ≤3)
- `Musa Khan (E-104053-07)` — mid-Nov joining, 3 manual entries, 1 off availed → weekly off payment nahi
- `Ali Raza (E-104078-03)` — 7y+ service, 1st sister marriage history (next: Second)
- `Rabia Sultan (E-104091-04)` — 9y+ service → sister/daughter 1st marriage eligible
- `Naveed Akhtar / Bilal Hussain / etc.` — 0 off availed, 4/4 worked → weekly off payment eligible
- `E-104091-02` Maham Fatima — inventory deduction (Operations-provided)
- `E-104078-03` — carton deduction

> Salary/commission values DEMO placeholders hain — `config.js` me `CONFIRMED: false / demoPlaceholder: true`. Master file aane par sirf `config.js` update karein (dekhein section 5).

---

## 4. Architecture

```
index.html
assets/css/styles.css
assets/js/
  data/
    policy-data.js     # Policy knowledge base (single source of truth, status-tagged)
    config.js          # Master config: salary/commission matrices, allowances, statutory
    dummy-data.js      # AUTO-GENERATED demo dataset (managers, employees, attendance, payroll, leave, roster, loans, sales)
    master-data.js     # AUTO-GENERATED Employee Master (665 real employees, 62 stores, 61 SM logins, profile only)
  engine/
    calc.js            # HRCalc — pure calculation functions
    store.js           # HRStore — data access + authz (manager→assignment→employees)
    nlu.js             # NLU — language detect, canonicalize (Urdu/Roman), intent, entities
    respond.js         # Respond — vocab + block builders
    engine.js          # Engine part 1 — context, handlers (social/policy)
    engine2.js         # Engine part 2 — data/calc handlers + ask() dispatcher
    document-engine.js # DocEngine — xlsx/csv/paste analysis
  ui/app.js            # UI controller (login, chat render, voice, attach, panel)
tools/generate_dummy_data.py
tools/build_master_data.py  # data/employee_master_extracted.csv → master-data.js
data/employee_master_extracted.csv  # Employee Master (OCR-cleaned from screenshot)
tools/build_single_file.py  # index.html + assets/ → one-file HTML bundle
Stylo_HR_Assistant_SingleFile.html  # built bundle (shareable)
samples/               # sample .xlsx files (salary, attendance)
tests/                 # assertions.js, ui_smoke.js, engine_test.js
```

**Request flow**

```
User input → NLU (lang, canon, intent, entities)
           → Context (session → period → authorized employees; name/code/pronoun matching)
           → Permission check (denied? ambiguous? unknown name?)
           → Handler (policy / employee data / calc / doc)
           → HRCalc (exact formulas) + policy status
           → Reply blocks (language mirror) + sources + meta
```

**Policy status model**

| Status | Meaning |
|--------|---------|
| `confirmed` | User-confirmed current policy |
| `legacy` | Nov-2020 manual (only shown on explicit ask) |
| `pending` | Not yet confirmed — AI does not guess |
| `statutory` | Government/rate — configurable, verify before deployment |
| `demo` | Placeholder values in demo data |

---

## 5. Master file update (calendar ka kaam)

Jab salary / commission / allowances ka master data aaye:

1. `assets/js/data/config.js` → `SALARY_STRUCTURE` (basic, housing, medical per cluster × designation group)
2. Same file → `COMMISSION_MATRIX` (cluster × designation → footwear %, nonFootwear %) — `confirmed: true` karein
3. `ALLOWANCES` / `STATUTORY` (EOBI, tax slabs, PESSI)
4. `tools/generate_dummy_data.py` me `DEMO_BASIC`, `DEMO_COMM`, `WEEK_OFF_PAY` wajah update karke `python3 tools/generate_dummy_data.py` dobara chalayein
5. `policy-data.js` → `pending` list se jeeta hua item hataayein aur status `confirmed` karein

Engine code me kuch badalne ki zaroorat nahi.

---

## 6. Tests

```bash
node tests/assertions.js     # 134 assertions — auth, permissions, calcs, intents, Urdu, docs, Employee Master layer
node tests/engine_test.js    # printed transcript (manual review)
node tests/ui_smoke.js       # jsdom UI smoke (needs /tmp/node_modules/jsdom)
python3 tools/generate_dummy_data.py  # data regenerate (deterministic seed)
```

---

## 7. Demo se production tak (roadmap — baad ka kaam)

- [ ] Python backend (FastAPI) + PostgreSQL/Supabase — real data, auth, audit logs
- [ ] LLM + RAG layer (policy kb + reply generation) — is deterministic engine ko fallback/structured layer rakhte hue
- [ ] Real HRMS / ESS / Payroll / Basirat API integration (permission-scoped)
- [ ] Admin panel (policy update, staff verification upload → assignment update)
- [ ] PDF parsing + OCR (salary slip / letters)
- [ ] Notifications / analytics / multi-tenant
