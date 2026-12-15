#!/usr/bin/env python3
"""
Danish Zaib — HR Analytics DEMO Data Generator
================================================
Creates a realistic *synthetic* employee master file + derived datasets used by
the dashboard. No real personal data — names/emails/phones are placeholders.

Run:  python3 scripts/generate_data.py
Out:  data/employee_master.csv   (main file — the dashboard reads this)
      data/meta.json             (company profile + generated date)
      data/hr_events.json        (requisitions, headcount plan, training — what a real HRIS stores separately)
"""
import csv, json, random, datetime as dt
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
DATA.mkdir(exist_ok=True)

TODAY = dt.date(2026, 12, 15)  # fixed reference date so the demo is stable
random.seed(20261215)

# ----------------------------------------------------------------------------
# Company profile — edit this block to regenerate for a different company
# ----------------------------------------------------------------------------
COMPANY = {
    "name": "Danish Zaib Logistics (Pvt) Ltd",
    "sector": "Logistics & Supply Chain",
    "country": "Pakistan",
    "city_hubs": {"Lahore": 52, "Karachi": 22, "Islamabad": 10, "Faisalabad": 9, "Multan": 7},
    "monthly_revenue_pkr": 260_000_000,  # used for revenue-per-employee & payroll-to-revenue
    "currency": "PKR",
}
COST_PER_HIRE = 45_000

DEPARTMENTS = {
    # name: (positions, avg gross PKR/month, span-of-control target, monthly revenue share %)
    "Operations":        (58, 72_000, 9),
    "Sales":             (42, 95_000, 7),
    "Warehouse & Fleet": (86, 54_000, 12),
    "Finance":           (16, 130_000, 6),
    "Human Resources":   (10, 115_000, 5),
    "IT":                (14, 175_000, 5),
    "Customer Support":  (26, 65_000, 8),
    "Administration":    (12, 58_000, 6),
    "Procurement":       (10, 120_000, 5),
    "Compliance & HSE":  (8, 110_000, 4),
}

# (gross multiplier vs dept avg, band low, band high)
LEVELS = {"L1": (0.78, 0.65, 1.00), "L2": (1.00, 0.85, 1.25), "L3": (1.28, 1.10, 1.55),
          "L4": (1.62, 1.40, 1.90), "L5": (2.05, 1.75, 2.35)}
LEVEL_TITLES = {
    "Operations":        ["Operations Associate", "Operations Officer", "Operations Supervisor", "Operations Manager", "Head of Operations"],
    "Sales":             ["Sales Associate", "Sales Executive", "Key Account Executive", "Sales Manager", "Head of Sales"],
    "Warehouse & Fleet": ["Warehouse Helper", "Warehouse Operator", "Fleet Supervisor", "Warehouse Manager", "Head of Fleet & Warehouse"],
    "Finance":           ["Finance Associate", "Accounts Officer", "Senior Accountant", "Finance Manager", "Head of Finance"],
    "Human Resources":   ["HR Associate", "HR Officer", "HR Business Partner", "HR Manager", "Head of People"],
    "IT":                ["IT Support Engineer", "Software Engineer", "Senior Software Engineer", "Engineering Manager", "Head of IT"],
    "Customer Support":  ["Support Agent", "Support Officer", "Senior Support Agent", "Support Team Lead", "Head of Customer Support"],
    "Administration":    ["Admin Assistant", "Admin Officer", "Office Supervisor", "Admin Manager", "Head of Administration"],
    "Procurement":       ["Procurement Associate", "Procurement Officer", "Category Specialist", "Procurement Manager", "Head of Procurement"],
    "Compliance & HSE":  ["HSE Assistant", "HSE Officer", "Compliance Specialist", "Compliance Manager", "Head of Compliance & HSE"],
}

MALE_NAMES = ["Bilal","Hamza","Usman","Ali","Umar","Ahmed","Saad","Faizan","Tariq","Imran","Kashif","Waqas",
              "Shahid","Junaid","Rehan","Danish","Farhan","Adnan","Nabeel","Asad","Talha","Zubair","Sohail","Haris"]
FEMALE_NAMES = ["Ayesha","Fatima","Zainab","Maryam","Sana","Hira","Noor","Iqra","Areeba","Mehwish","Rabia",
                "Aiman","Zoya","Nimra","Laiba","Anum","Komal","Sadia","Tehreem","Rimsha","Mahnoor","Sehar","Kinza","Arooj"]
LAST_NAMES = ["Khan","Ahmed","Malik","Butt","Chaudhry","Raza","Sheikh","Qureshi","Abbasi","Mirza","Baig","Javed",
              "Siddiqui","Rana","Tariq","Iqbal","Hussain","Shah","Farooq","Aslam","Nawaz","Saleem","Rehman","Yousaf"]

WORK_MODES = [("On-site", 0.62), ("Hybrid", 0.18), ("Remote", 0.20)]
GENDERS = [("M", 0.68), ("F", 0.32)]
HIRE_SOURCES = [("Direct applicant", 0.42), ("Referral", 0.25), ("Agency", 0.18), ("Walk-in / Campus", 0.15)]
QUALIFICATIONS = [("Matric", 0.10), ("Intermediate", 0.18), ("Bachelor's", 0.48), ("Master's", 0.20), ("Certification", 0.04)]
SHIFTS = [("Day", 0.62), ("Evening", 0.23), ("Night", 0.15)]
# probability of having left the company, by level (L5 stays; workforce churns)
LEAVER_P = {"L1": 0.34, "L2": 0.26, "L3": 0.14, "L4": 0.05, "L5": 0.0}


def pick(weighted):
    r, acc = random.random(), 0.0
    for value, w in weighted:
        acc += w
        if r <= acc:
            return value
    return weighted[-1][0]


def rand_date(start, end):
    return start + dt.timedelta(days=random.randint(0, (end - start).days))


def age_on(dob, on=TODAY):
    return on.year - dob.year - ((on.month, on.day) < (dob.month, dob.day))


def fiscal_year(d):
    """Pakistani fiscal year: Jul–Jun. Returns 'FY2025-26' style label."""
    y = d.year if d.month >= 7 else d.year - 1
    return f"FY{y}-{str(y + 1)[-2:]}"


# ----------------------------------------------------------------------------
# Step 1 — positions: who is active, who left (status decided BEFORE hierarchy)
# ----------------------------------------------------------------------------
positions = []
seq = 1
for dept, (hc, avg_pay, span_target) in DEPARTMENTS.items():
    n5 = 1
    n4 = max(1, round(hc / span_target))
    n3 = max(2, round(hc * 0.10))
    n2 = round(hc * 0.34)
    n1 = hc - n5 - n4 - n3 - n2
    if n1 < 0:
        n2 += n1; n1 = 0
    if n2 < 0:
        n3 += n2; n2 = 0
    for lvl, count in [("L5", n5), ("L4", n4), ("L3", n3), ("L2", n2), ("L1", n1)]:
        for _ in range(count):
            in_hc_last_12 = False
            status = "Inactive" if random.random() < LEAVER_P[lvl] else "Active"
            positions.append({"employee_id": f"DZ-{seq:04d}", "department": dept, "level": lvl,
                              "status": status, "job_title": LEVEL_TITLES[dept][int(lvl[1]) - 1]})
            seq += 1

# ----------------------------------------------------------------------------
# Step 2 — hierarchy among ACTIVE employees (balanced spans)
# ----------------------------------------------------------------------------
active_by_dept = {}
for p in positions:
    if p["status"] == "Active":
        active_by_dept.setdefault(p["department"], {}).setdefault(p["level"], []).append(p)

for dept, lv in active_by_dept.items():
    l5, l4, l3 = lv.get("L5", []), lv.get("L4", []), lv.get("L3", [])
    head = l5[0]["employee_id"] if l5 else ""
    for p in l5:
        p["manager_id"] = ""
    for i, p in enumerate(l4):
        p["manager_id"] = head
    # L3 -> L4 round-robin ; if no L4 exists they go to head
    for i, p in enumerate(l3):
        p["manager_id"] = l4[i % len(l4)]["employee_id"] if l4 else head
    workers = lv.get("L1", []) + lv.get("L2", [])
    # workers report to L3 supervisors and L4 managers (round-robin -> balanced spans)
    pool = l3 + l4 if (l3 or l4) else l5
    for i, p in enumerate(workers):
        p["manager_id"] = pool[i % len(pool)]["employee_id"] if pool else ""
# inactive employees: attach to an active manager in their dept (historical record)
for p in positions:
    if p["status"] == "Inactive":
        lv = active_by_dept.get(p["department"], {})
        if p["level"] == "L5":
            p["manager_id"] = ""
        elif p["level"] == "L4":
            p["manager_id"] = lv.get("L5", [{}])[0].get("employee_id", "") if lv.get("L5") else ""
        elif p["level"] == "L3":
            m = lv.get("L4") or lv.get("L5") or []
            p["manager_id"] = m[0]["employee_id"] if m else ""
        else:
            m = lv.get("L3") or lv.get("L4") or lv.get("L5") or []
            p["manager_id"] = m[0]["employee_id"] if m else ""

# ----------------------------------------------------------------------------
# Step 3 — enrich each record
# ----------------------------------------------------------------------------
used_names = set()
for p in positions:
    dept, lvl, active = p["department"], p["level"], p["status"] == "Active"
    lvl_num = int(lvl[1])
    avg_pay = DEPARTMENTS[dept][1]
    mult, lo, hi = LEVELS[lvl]

    # --- pay: band = level midpoint +/- 15%, with a few outliers ---
    midpoint = avg_pay * mult
    r_out = random.random()
    if r_out < 0.055:        # above ceiling
        gross = int(midpoint * random.uniform(1.16, 1.30) / 1000) * 1000
    elif r_out < 0.10:       # below floor
        gross = int(midpoint * random.uniform(0.70, 0.83) / 1000) * 1000
    else:
        gross = int(midpoint * random.uniform(0.87, 1.13) / 1000) * 1000
    allowance = int(gross * random.uniform(0.10, 0.18) / 500) * 500
    bonus = int(gross * random.uniform(0, 0.22) * (0.4 if lvl_num <= 2 else 1.0) / 1000) * 1000
    ot_ok = lvl_num <= 2 and dept in ("Operations", "Warehouse & Fleet", "Customer Support")
    overtime = int(gross * random.uniform(0.02, 0.12) / 500) * 500 if ot_ok else 0
    tax_rate = 0.0 if gross < 60_000 else (0.05 if gross < 100_000 else (0.10 if gross < 200_000 else 0.15))
    tax = int(max(0, gross - 50_000) * tax_rate * random.uniform(0.85, 1.15) / 100) * 100
    eobi = 0 if gross > 180_000 else 370
    pf = int(gross * 0.01 / 100) * 100
    deductions = tax + eobi + pf
    special = 12_000 if lvl_num >= 4 else (6_000 if lvl_num == 3 else 0)
    if dept == "Sales" and lvl_num >= 3:
        special = max(special, 10_000)
    total_allowances = allowance + special
    gross_total = gross + total_allowances + bonus + overtime
    net = gross_total - deductions
    comp_ratio = round(gross / midpoint, 2)

    # --- hire date ---
    if lvl_num == 5:
        hire = rand_date(dt.date(2012, 1, 1), dt.date(2019, 12, 31))
    elif lvl_num == 4:
        hire = rand_date(dt.date(2014, 1, 1), dt.date(2022, 12, 31))
    else:
        r = random.random()
        if r < 0.15:
            hire = rand_date(dt.date(2025, 12, 16), TODAY)                  # last 12 months
        elif r < 0.32:
            hire = rand_date(dt.date(2024, 12, 16), dt.date(2025, 12, 15))  # 1–2 yrs ago
        elif r < 0.55:
            hire = rand_date(dt.date(2022, 12, 16), dt.date(2024, 12, 15))  # 2–4 yrs ago
        else:
            hire = rand_date(dt.date(2015, 1, 1), dt.date(2022, 12, 15))    # 4+ yrs
    if not active:
        # leavers must have joined early enough to leave
        hire = min(hire, TODAY - dt.timedelta(days=365))
    tenure = (TODAY - hire).days / 365.25

    age_at_hire = random.randint(20, 36)
    dob = hire - dt.timedelta(days=age_at_hire * 365 + random.randint(0, 364))
    dob = dt.date(dob.year, dob.month, min(dob.day, 28))

    # --- identity (demo placeholders) ---
    gender = pick(GENDERS)
    first_pool = MALE_NAMES if gender == "M" else FEMALE_NAMES
    while True:
        first, last = random.choice(first_pool), random.choice(LAST_NAMES)
        if (first, last, gender) not in used_names:
            used_names.add((first, last, gender))
            break
    name = f"{first} {last}"

    # --- exit (leavers) ---
    exit_date, exit_type, exit_reason = "", "", ""
    if not active:
        r = random.random()
        if r < 0.55:      # last 12 months
            exit_dt = rand_date(dt.date(2025, 12, 16), TODAY)
        elif r < 0.82:    # 13–24 months ago
            exit_dt = rand_date(dt.date(2024, 12, 16), dt.date(2025, 12, 15))
        else:             # older exits
            exit_dt = rand_date(dt.date(2021, 1, 1), dt.date(2024, 12, 15))
        if exit_dt <= hire + dt.timedelta(days=120):
            exit_dt = hire + dt.timedelta(days=random.randint(150, 400))
        if exit_dt > TODAY:
            exit_dt = TODAY - dt.timedelta(days=random.randint(3, 60))
        exit_date = exit_dt.isoformat()
        if random.random() < 0.05:
            exit_type, exit_reason = "Voluntary", "Retirement"
        elif random.random() < 0.70:
            exit_type = "Voluntary"
            exit_reason = random.choice(["Better opportunity", "Higher salary", "Relocation", "Career change", "Studies"])
        else:
            exit_type = "Involuntary"
            exit_reason = random.choice(["Performance", "Attendance", "Misconduct", "Role redundancy"])

    # --- work attributes ---
    if dept in ("Warehouse & Fleet", "Operations"):
        work_mode, shift = "On-site", pick(SHIFTS)
    else:
        work_mode, shift = pick(WORK_MODES), "Day"

    # --- performance / engagement (leavers skew lower = realistic story) ---
    if active:
        perf = round(min(5.0, max(1.8, random.gauss(3.6, 0.6))), 1)
        eng = round(min(100, max(25, random.gauss(69, 14))), 1)
        att = round(min(100, max(62, random.gauss(93, 6))), 1)
        leave = max(0, round(random.gauss(14, 5)))
        review = rand_date(dt.date(2025, 6, 1), TODAY)
    else:
        perf = round(min(5.0, max(1.5, random.gauss(3.1, 0.75))), 1)
        eng = round(min(100, max(20, random.gauss(57, 15))), 1)
        att = round(min(100, max(60, random.gauss(88, 8))), 1)
        leave = 0
        review = rand_date(dt.date(2024, 1, 1), dt.date(2025, 11, 1))

    band = ("Exceptional" if perf >= 4.5 else "Exceeds" if perf >= 3.5 else
            "Meets" if perf >= 2.8 else "Needs improvement")
    hipo = "Yes" if (active and perf >= 4.2 and eng >= 75 and tenure >= 1.5) else "No"
    risk = ("High" if eng < 45 else "Medium" if eng < 62 else "Low") if active else ""

    p.update({
        "name": name, "gender": gender, "dob": dob.isoformat(), "age": age_on(dob),
        "city": pick(list(COMPANY["city_hubs"].items())),
        "hire_date": hire.isoformat(), "tenure_years": round(tenure, 2),
        "exit_date": exit_date, "exit_type": exit_type, "exit_reason": exit_reason,
        "gross_salary": gross, "allowances": total_allowances, "bonus": bonus, "overtime": overtime,
        "deductions": deductions, "net_salary": net, "gross_total": gross_total, "comp_ratio": comp_ratio,
        "work_mode": work_mode, "qualification": pick(QUALIFICATIONS),
        "source_of_hire": pick(HIRE_SOURCES), "shift": shift, "probation": "No",
        "performance_score": perf, "performance_band": band, "engagement_score": eng,
        "attendance_score": att, "last_review_date": review.isoformat(), "leave_balance": leave,
        "is_high_potential": hipo, "retention_risk": risk,
        "email": f"{first.lower()}.{last.lower()}@danishzaib.example",
        "phone": f"+92-3xx-xxx-{random.randint(1000, 9999)} (demo)",
        "hire_fy": fiscal_year(hire),
        "exit_fy": fiscal_year(dt.date.fromisoformat(exit_date)) if exit_date else "",
    })

# ----------------------------------------------------------------------------
# Step 4 — org analytics: span of control, reporting depth
# ----------------------------------------------------------------------------
by_id = {p["employee_id"]: p for p in positions}
span = {}
for p in positions:
    if p["status"] == "Active" and p["manager_id"]:
        span[p["manager_id"]] = span.get(p["manager_id"], 0) + 1

for p in positions:
    depth, cur = 0, p
    while cur["manager_id"] and depth < 10:
        depth += 1
        cur = by_id[cur["manager_id"]]
    p["reporting_depth"] = depth
    p["span_of_control"] = span.get(p["employee_id"], 0) if p["status"] == "Active" else 0

# ----------------------------------------------------------------------------
# Step 5 — compliance / data-hygiene flags (inject a few real-world issues)
# ----------------------------------------------------------------------------
for p in positions:
    flags = []
    if p["comp_ratio"] > 1.15:
        flags.append("Salary above band ceiling")
    if p["comp_ratio"] < 0.85:
        flags.append("Salary below band floor")
    if p["status"] == "Active" and not p["manager_id"] and p["level"] != "L5":
        flags.append("No manager assigned")
    p["compliance_flag"] = "; ".join(flags)

# data-quality problems in the MASTER FILE (so hygiene widgets are meaningful)
for p in random.sample([x for x in positions if x["status"] == "Active"], 6):
    p["qualification"] = ""
for p in random.sample([x for x in positions if x["status"] == "Active"], 4):
    p["dob"], p["age"] = "", ""
for p in random.sample([x for x in positions if x["status"] == "Active" and x["level"] not in ("L4", "L5")], 3):
    p["manager_id"] = ""
# recompute people_flag after any changes
for p in positions:
    pf = []
    if p["status"] == "Active":
        if p["level"] != "L5" and not p["manager_id"]:
            pf.append("No manager assigned")
        if p["level"] in ("L4", "L5"):
            if p["span_of_control"] > 12:
                pf.append("Span too wide (>12)")
            elif p["span_of_control"] < 2:
                pf.append("Span too narrow (<2)")
        if p["reporting_depth"] > 5 and p["level"] in ("L1", "L2"):
            pf.append("Deep reporting line")
    p["people_flag"] = "; ".join(pf)

# Contract expiry (drives the "contracts expiring / expired" alerts)
for p in positions:
    if p["status"] == "Active":
        r = random.random()
        if r < 0.10:      # already expired (unrenewed)
            p["contract_expiry"] = (TODAY - dt.timedelta(days=random.randint(5, 60))).isoformat()
        elif r < 0.27:    # expiring within 90 days
            p["contract_expiry"] = (TODAY + dt.timedelta(days=random.randint(1, 90))).isoformat()
        else:
            p["contract_expiry"] = (TODAY + dt.timedelta(days=random.randint(120, 800))).isoformat()
    else:
        p["contract_expiry"] = ""

# ----------------------------------------------------------------------------
# Step 6 — write master CSV
# ----------------------------------------------------------------------------
COLS = [
    "employee_id", "name", "gender", "dob", "age", "city", "department", "job_title", "level",
    "manager_id", "hire_date", "hire_fy", "tenure_years", "status", "exit_date", "exit_fy",
    "exit_type", "exit_reason", "gross_salary", "allowances", "bonus", "overtime", "deductions",
    "net_salary", "gross_total", "comp_ratio", "work_mode", "qualification", "source_of_hire",
    "shift", "probation", "performance_score", "performance_band", "engagement_score",
    "attendance_score", "last_review_date", "leave_balance", "is_high_potential",
    "retention_risk", "span_of_control", "reporting_depth", "contract_expiry",
    "email", "phone", "compliance_flag", "people_flag",
]

path = DATA / "employee_master.csv"
with open(path, "w", newline="", encoding="utf-8-sig") as f:  # BOM so Excel opens Urdu/UTF-8 fine
    w = csv.DictWriter(f, fieldnames=COLS, extrasaction="ignore")
    w.writeheader()
    for p in sorted(positions, key=lambda r: r["employee_id"]):
        row = {c: p.get(c, "") for c in COLS}
        w.writerow(row)

# ----------------------------------------------------------------------------
# Step 7 — meta + hr events
# ----------------------------------------------------------------------------
active = [p for p in positions if p["status"] == "Active"]
leavers = [p for p in positions if p["status"] == "Inactive"]
leavers_12m = [p for p in leavers if p["exit_date"] and dt.date.fromisoformat(p["exit_date"]) >= dt.date(2025, 12, 16)]
annual_revenue = COMPANY["monthly_revenue_pkr"] * 12
annual_payroll = sum(p["gross_total"] * 12 for p in active)
avg_tenure = sum(p["tenure_years"] for p in active) / len(active)

meta = {
    "company": COMPANY["name"], "sector": COMPANY["sector"], "country": COMPANY["country"],
    "currency": COMPANY["currency"], "generated_on": TODAY.isoformat(), "fiscal_year": fiscal_year(TODAY),
    "annual_revenue_pkr": annual_revenue, "cost_per_hire_pkr": COST_PER_HIRE,
    "headcount_total": len(positions), "headcount_active": len(active),
    "leavers_total": len(leavers), "leavers_last_12_months": len(leavers_12m),
    "annual_payroll_pkr": annual_payroll, "avg_tenure_active": round(avg_tenure, 1),
    "revenue_per_employee_pkr": int(annual_revenue / len(active) / 100_000) * 100_000,
    "payroll_to_revenue_pct": round(annual_payroll / annual_revenue * 100, 1),
    "note": "Synthetic demo data — replace data/employee_master.csv with your real export to make this dashboard live.",
}
(DATA / "meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

events = {"requisitions": [], "headcount_plan": {}, "training": {}}
for dept, (hc, *_r) in DEPARTMENTS.items():
    cur = len([p for p in active if p["department"] == dept])
    events["headcount_plan"][dept] = max(cur, cur + random.choice([0, 0, 1, 2, 3, -1]))

for i in range(14):
    dept = random.choice(list(DEPARTMENTS))
    opened = rand_date(dt.date(2026, 6, 1), TODAY)
    events["requisitions"].append({
        "req_id": f"REQ-2026-{i + 1:03d}", "department": dept,
        "title": random.choice(LEVEL_TITLES[dept]),
        "level": random.choice(["L1", "L2", "L2", "L3"]),
        "opened_on": opened.isoformat(),
        "target_start": (opened + dt.timedelta(days=random.randint(30, 75))).isoformat(),
        "status": random.choice(["Open", "Open", "Interviewing", "Offer out", "On hold"]),
        "age_days": (TODAY - opened).days,
        "budgeted_salary": int(DEPARTMENTS[dept][1] * random.uniform(0.8, 1.2) / 5000) * 5000,
        "owner": random.choice(["Talent team", "Agency", "Hiring manager"]),
    })

for dept, (hc, *_r) in DEPARTMENTS.items():
    assigned = len([p for p in active if p["department"] == dept])
    events["training"][dept] = {"assigned": assigned, "completed": int(assigned * random.uniform(0.55, 0.96))}

(DATA / "hr_events.json").write_text(json.dumps(events, indent=2), encoding="utf-8")

# --- sanity report ------------------------------------------------------------
attrition = round(len(leavers_12m) / (len(active) + len(leavers_12m) / 2) * 100, 1)
print(f"OK -> {path}  ({len(positions)} rows, {len(COLS)} cols)")
print(f"Active: {len(active)} | Leavers 12m: {len(leavers_12m)} | Attrition ~{attrition}% | Payroll/revenue {meta['payroll_to_revenue_pct']}%")
print("Flags: compliance", sum(1 for p in active if p["compliance_flag"]), "| people", sum(1 for p in active if p["people_flag"]),
      "| expired contracts", sum(1 for p in active if p["contract_expiry"] < TODAY.isoformat()))
print("Missing data:", {k: sum(1 for p in active if not p.get(k)) for k in ("qualification", "dob", "manager_id", "email", "gross_salary")})
