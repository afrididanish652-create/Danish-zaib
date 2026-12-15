#!/usr/bin/env python3
"""
Stylo Retail HR Assistant — Dummy data generator (prototype only)

Ye script deterministic (seed=42) dummy data banati hai:
  - 6 managers, 9 stores, 27 employees (synthetic, koi real personal data nahi)
  - Nov 2026 (complete) + Dec 2026 (1-14 partial) attendance
  - Nov 2026 payroll (attendance-derived deductions se consistent)
  - FY 2026-27 leave balances, Dec 2026 roster, loans, transfers, sales

Output: assets/js/data/dummy-data.js  (var DUMMY_DATA = {...})

Run:  python3 tools/generate_dummy_data.py
"""
import json
import os
import random
from datetime import date, timedelta
from collections import OrderedDict

random.seed(42)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "js", "data", "dummy-data.js")

DEMO_TODAY = date(2026, 12, 15)
FY_START = date(2026, 7, 1)

# ---------------------------------------------------------------------------
# Stores
# ---------------------------------------------------------------------------
STORES = [
    {"code": "104053", "name": "CS High Street Sahiwal", "city": "Sahiwal", "cluster": "Silver", "weekOffDay": "Friday"},
    {"code": "104078", "name": "Emporium Mall Lahore", "city": "Lahore", "cluster": "Gold", "weekOffDay": "Monday"},
    {"code": "104091", "name": "Packages Mall Lahore", "city": "Lahore", "cluster": "Platinum", "weekOffDay": "Tuesday"},
    {"code": "104102", "name": "Raja Bazaar Rawalpindi", "city": "Rawalpindi", "cluster": "Bronze", "weekOffDay": "Wednesday"},
    {"code": "104115", "name": "Dubai Chowk Lahore", "city": "Lahore", "cluster": "Bronze", "weekOffDay": "Wednesday"},
    {"code": "104126", "name": "Gulberg Main Boulevard Lahore", "city": "Lahore", "cluster": "Silver", "weekOffDay": "Saturday"},
    {"code": "104137", "name": "Centaurus Mall Islamabad", "city": "Islamabad", "cluster": "Gold", "weekOffDay": "Thursday"},
    {"code": "104148", "name": "Dolmen Mall Clifton Karachi", "city": "Karachi", "cluster": "Diamond", "weekOffDay": "Sunday"},
    {"code": "104159", "name": "LuckyOne Mall Karachi", "city": "Karachi", "cluster": "Silver", "weekOffDay": "Thursday"},
]
STORE_BY_CODE = {s["code"]: s for s in STORES}

# ---------------------------------------------------------------------------
# Managers  (password demo1234 for all — prototype only)
# ---------------------------------------------------------------------------
MANAGERS = [
    {"code": "M001", "name": "Rana Imran", "role": "Store Manager", "loginId": "M001", "password": "demo1234",
     "currentStores": ["104053"], "employeeCode": "E-M001-01"},
    {"code": "M002", "name": "Sana Tariq", "role": "Store Manager", "loginId": "M002", "password": "demo1234",
     "currentStores": ["104078"], "employeeCode": "E-M002-01"},
    {"code": "M003", "name": "Usman Javed", "role": "Store Manager", "loginId": "M003", "password": "demo1234",
     "currentStores": ["104091"], "employeeCode": "E-M003-01", "note": "Transferred: Nov me 104115 par tha, Dec se 104091 par."},
    {"code": "M004", "name": "Ayesha Noor", "role": "Area Sales Manager", "loginId": "M004", "password": "demo1234",
     "currentStores": ["104102", "104115"], "employeeCode": None},
    {"code": "M005", "name": "Bilal Ahmed", "role": "Cluster Manager", "loginId": "M005", "password": "demo1234",
     "currentStores": ["104126", "104137"], "employeeCode": None},
    {"code": "M006", "name": "Faisal Khan", "role": "Store Manager", "loginId": "M006", "password": "demo1234",
     "currentStores": ["104159"], "employeeCode": None, "note": "Naya store (Oct 2026 se) — manager master record only, team hiring ongoing."},
]

# Manager assignment history (dynamic assignment — transfers handled via history)
MANAGER_ASSIGNMENTS = [
    # M001 — 104053 (Nov & Dec dono me)
    {"managerCode": "M001", "storeCode": "104053", "from": "2025-01-01", "to": None, "status": "Active"},
    # M002 — 104078 (Nov & Dec dono me)
    {"managerCode": "M002", "storeCode": "104078", "from": "2025-03-01", "to": None, "status": "Active"},
    # M003 — Nov: 104115, Dec se 104091 (manager transfer demo)
    {"managerCode": "M003", "storeCode": "104115", "from": "2025-02-01", "to": "2026-11-30", "status": "Closed"},
    {"managerCode": "M003", "storeCode": "104091", "from": "2026-12-01", "to": None, "status": "Active"},
    # M004 (ASM) — two stores
    {"managerCode": "M004", "storeCode": "104102", "from": "2025-06-01", "to": None, "status": "Active"},
    {"managerCode": "M004", "storeCode": "104115", "from": "2025-06-01", "to": None, "status": "Active"},
    # M005 (Cluster Manager) — 104126, 104137; Nov tak 104091 bhi uski team management me tha
    {"managerCode": "M005", "storeCode": "104126", "from": "2025-03-01", "to": None, "status": "Active"},
    {"managerCode": "M005", "storeCode": "104137", "from": "2025-03-01", "to": None, "status": "Active"},
    {"managerCode": "M005", "storeCode": "104091", "from": "2025-03-01", "to": "2026-11-30", "status": "Closed"},
    # M006 — naya store
    {"managerCode": "M006", "storeCode": "104159", "from": "2026-11-01", "to": None, "status": "Active"},
]

# ---------------------------------------------------------------------------
# Employees  (synthetic)
# ---------------------------------------------------------------------------
EMP_ROWS = [
    # code, name, designation, store, manager, joining, type, weekOff override
    ("E-104053-01", "Abdul Jabbar", "Sales Associate – Footwear", "104053", "M001", "2024-03-01", "Permanent"),
    ("E-104053-02", "Hamza Ali", "Sales Associate – Non-Footwear", "104053", "M001", "2025-07-15", "Permanent"),
    ("E-104053-03", "Naveed Akhtar", "Stock Controller", "104053", "M001", "2023-01-10", "Permanent"),
    ("E-104053-04", "Sana Yousaf", "Retail Coordinator", "104053", "M001", "2022-06-01", "Permanent"),
    ("E-104053-05", "Kashif Mehmood", "Gallery In-Charge", "104053", "M001", "2025-02-20", "Permanent"),
    ("E-104053-06", "Areeba Shah", "Sales Associate – Footwear", "104053", "M001", "2026-10-20", "Trainee"),
    ("E-104053-07", "Musa Khan", "Sales Associate – Non-Footwear", "104053", "M001", "2026-11-25", "Trainee"),
    ("E-104078-01", "Owais Ahmed", "Sales Associate – Footwear", "104078", "M002", "2025-09-01", "Permanent"),
    ("E-104078-02", "Hina Aslam", "Sales Associate – Non-Footwear", "104078", "M002", "2024-11-15", "Permanent"),
    ("E-104078-03", "Ali Raza", "Stock Controller", "104078", "M002", "2016-04-01", "Permanent"),
    ("E-104078-04", "Zainab Bibi", "Gallery In-Charge", "104078", "M002", "2025-06-10", "Permanent"),
    ("E-104078-05", "Ahmed Raza", "Retail Coordinator", "104078", "M002", "2023-03-01", "Permanent"),
    ("E-104091-01", "Saad Qureshi", "Sales Associate – Footwear", "104091", "M003", "2024-08-01", "Permanent"),
    ("E-104091-02", "Maham Fatima", "Sales Associate – Non-Footwear", "104091", "M003", "2025-01-15", "Permanent"),
    ("E-104091-03", "Umar Farooq", "Stock Controller", "104091", "M003", "2021-09-01", "Permanent"),
    ("E-104091-04", "Rabia Sultan", "Retail Coordinator", "104091", "M003", "2017-06-01", "Permanent"),
    ("E-104091-05", "Junaid Iqbal", "Gallery In-Charge", "104091", "M003", "2024-02-01", "Permanent"),
    ("E-104102-01", "Waqas Ahmed", "Store Manager", "104102", "M004", "2021-01-01", "Permanent"),
    ("E-104115-01", "Nadia Aslam", "Store Manager", "104115", "M004", "2022-08-15", "Permanent"),
    ("E-104126-01", "Farhan Saeed", "Sales Associate – Footwear", "104126", "M005", "2025-04-01", "Permanent"),
    ("E-104126-02", "Iqra Nawaz", "Sales Associate – Non-Footwear", "104126", "M005", "2023-11-01", "Permanent"),
    ("E-104126-03", "Sheikh Adeel", "Stock Controller", "104126", "M005", "2024-06-01", "Permanent"),
    ("E-104126-04", "Bushra Kanwal", "Gallery In-Charge", "104126", "M005", "2025-08-01", "Permanent"),
    ("E-104126-05", "Hassan Javed", "Retail Coordinator", "104126", "M005", "2022-12-01", "Permanent"),
    ("E-104137-01", "Bilal Hussain", "Sales Associate – Footwear", "104137", "M005", "2024-05-01", "Permanent"),
    ("E-104137-02", "Maryam Zahid", "Sales Associate – Non-Footwear", "104137", "M005", "2025-03-01", "Permanent"),
    ("E-104137-03", "Adnan Shah", "Retail Coordinator", "104137", "M005", "2023-09-01", "Permanent"),
    # Manager self-records (manager khud bhi employee hai)
    ("E-M001-01", "Rana Imran", "Store Manager", "104053", "M001", "2024-01-01", "Permanent"),
    ("E-M002-01", "Sana Tariq", "Store Manager", "104078", "M002", "2023-09-01", "Permanent"),
    ("E-M003-01", "Usman Javed", "Store Manager", "104091", "M003", "2022-04-01", "Permanent"),
]

# DEMO placeholder salary table (master salary file pending — clearly labelled placeholder)
DEMO_BASIC = {
    "Store Manager": {"Bronze": 42000, "Silver": 52000, "Gold": 62000, "Diamond": 75000, "Platinum": 90000},
    "Retail Coordinator": {"Bronze": 40000, "Silver": 43000, "Gold": 47000, "Diamond": 52000, "Platinum": 58000},
    "Sales Associate – Footwear": {"Bronze": 34000, "Silver": 38000, "Gold": 42000, "Diamond": 47000, "Platinum": 53000},
    "Sales Associate – Non-Footwear": {"Bronze": 34000, "Silver": 38000, "Gold": 42000, "Diamond": 47000, "Platinum": 53000},
    "Gallery In-Charge": {"Bronze": 31000, "Silver": 34000, "Gold": 38000, "Diamond": 43000, "Platinum": 48000},
    "Stock Controller": {"Bronze": 32000, "Silver": 36000, "Gold": 40000, "Diamond": 45000, "Platinum": 50000},
}
# DEMO placeholder commission % (footwear, nonFootwear) — master commission file PENDING
# NOTE: ye sirf demo illustration hain, asli policy nahi. config.js me bhi same DEMO values hain.
DEMO_COMM = {
    "Store Manager": {"footwear": 0.10, "nonFootwear": 0.10},
    "Retail Coordinator": {"footwear": 0.20, "nonFootwear": 0.20},
    "Sales Associate – Footwear": {"footwear": 0.50, "nonFootwear": 0.0},
    "Sales Associate – Non-Footwear": {"footwear": 0.0, "nonFootwear": 0.50},
    "Gallery In-Charge": {"footwear": 0.25, "nonFootwear": 0.25},
    "Stock Controller": {"footwear": 0.15, "nonFootwear": 0.15},
}

DAILY_OFF_PAY = False  # weekly-off rate ko "per off day" treat karein (True) ya "4-days total" (False)
WEEK_OFF_PAY = {
    "Store Manager": 1200, "Retail Coordinator": 1000,
    "Sales Associate – Footwear": 1000, "Sales Associate – Non-Footwear": 1000,
    "Gallery In-Charge": 800, "Stock Controller": 800,
}

# ---------------------------------------------------------------------------
# Attendance stories (Nov 2026 complete)
#   absents: [day numbers], late: {day: minutes}, missing: [days],
#   manual: [days], off_availed: int (out of roster offs that fall in month)
# ---------------------------------------------------------------------------
STORY_NOV = {
    "E-104053-01": {"absents": [6, 20], "late": {2: 15, 5: 20, 10: 10, 18: 25, 25: 15}, "off_availed": 4},
    "E-104053-02": {"late": {3: 35, 9: 40, 17: 30, 26: 35}, "off_availed": 4},
    "E-104053-03": {"late": {11: 10, 24: 20}, "off_availed": 0},
    "E-104053-04": {"absents": [12], "late": {4: 10}, "missing": [17], "off_availed": 4},
    "E-104053-05": {"late": {8: 20}, "missing": [21], "off_availed": 4},
    "E-104053-06": {"manual": [2, 3], "off_availed": 4,
                    "manual_remark": "Employee code issuance late — new hire manual entry (allowed max 3 days)"},
    "E-104053-07": {"manual": [25, 26, 28], "off_availed": 1,
                    "manual_remark": "New hire — code issuance late, manual entry (allowed max 3 days)"},
    "E-104078-01": {"absents": [24], "late": {2: 15, 6: 20, 13: 15}, "off_availed": 4},
    "E-104078-02": {"absents": [5], "late": {3: 15, 10: 15, 17: 15, 19: 20, 24: 10, 26: 15}, "off_availed": 3},
    "E-104078-03": {"late": {12: 15}, "off_availed": 0},
    "E-104078-04": {"off_availed": 2},
    "E-104078-05": {"late": {4: 25, 11: 25, 18: 25, 25: 25}, "off_availed": 4},
    "E-104091-01": {"absents": [3, 10, 17, 24, 28], "late": {6: 20, 13: 15, 20: 25}, "off_availed": 4},
    "E-104091-02": {"late": {5: 10}, "off_availed": 4},
    "E-104091-03": {"absents": [19], "late": {2: 30, 9: 35, 16: 30, 23: 35}, "off_availed": 4},
    "E-104091-04": {"off_availed": 0},
    "E-104091-05": {"late": {7: 15}, "missing": [22], "off_availed": 4},
    "E-104102-01": {"late": {2: 15, 16: 15}, "off_availed": 0},
    "E-104115-01": {"absents": [13], "late": {5: 20, 19: 15}, "off_availed": 3},
    "E-104126-01": {"late": {2: 20, 9: 20, 16: 20}, "off_availed": 4},
    "E-104126-02": {"absents": [4, 18], "late": {10: 20, 11: 20, 12: 20, 24: 20}, "off_availed": 4},
    "E-104126-03": {"late": {6: 10}, "off_availed": 0},
    "E-104126-04": {"absents": [26], "late": {5: 15, 12: 15}, "off_availed": 4},
    "E-104126-05": {"late": {3: 15, 15: 15}, "missing": [20], "off_availed": 4},
    "E-104137-01": {"off_availed": 0},
    "E-104137-02": {"absents": [9], "late": {17: 10}, "off_availed": 4},
    "E-104137-03": {"late": {2: 40, 10: 40, 18: 40, 26: 40}, "off_availed": 4},
    "E-M001-01": {"late": {8: 15, 15: 15}, "off_availed": 4},
    "E-M002-01": {"absents": [11], "late": {4: 20}, "off_availed": 4},
    "E-M003-01": {"off_availed": 4},
}

# Dec 2026 (1-14 partial) stories
STORY_DEC = {
    "E-104053-01": {"late": {2: 20}, "off_availed": 1},
    "E-104053-02": {"late": {3: 25, 10: 30}, "off_availed": 2},
    "E-104053-03": {"late": {8: 15}, "missing": [10], "off_availed": 0},
    "E-104053-04": {"late": {2: 15}, "off_availed": 2},
    "E-104053-05": {"off_availed": 2},
    "E-104053-06": {"off_availed": 2},
    "E-104053-07": {"late": {8: 20}, "off_availed": 1},
    "E-104078-01": {"late": {1: 15}, "off_availed": 1},
    "E-104078-02": {"late": {2: 20, 9: 25}, "off_availed": 2},
    "E-104078-03": {"off_availed": 0},
    "E-104078-04": {"off_availed": 1},
    "E-104078-05": {"off_availed": 2},
    "E-104091-01": {"absents": [1, 8], "late": {2: 20}, "off_availed": 2},
    "E-104091-02": {"off_availed": 2},
    "E-104091-03": {"off_availed": 2},
    "E-104091-04": {"off_availed": 0},
    "E-104091-05": {"late": {3: 15}, "missing": [10], "off_availed": 2},
    "E-104102-01": {"off_availed": 2},
    "E-104115-01": {"late": {3: 15}, "off_availed": 1},
    "E-104126-01": {"late": {5: 20}, "off_availed": 1},
    "E-104126-02": {"late": {5: 20, 12: 20}, "off_availed": 2},
    "E-104126-03": {"off_availed": 0},
    "E-104126-04": {"off_availed": 2},
    "E-104126-05": {"late": {2: 15}, "off_availed": 2},
    "E-104137-01": {"off_availed": 0},
    "E-104137-02": {"off_availed": 2},
    "E-104137-03": {"late": {2: 40, 9: 40}, "off_availed": 2},
    "E-M001-01": {"missing": [2], "off_availed": 1},
    "E-M002-01": {"off_availed": 1},
    "E-M003-01": {"late": {3: 20}, "off_availed": 1},
}

LEAVE_USED = {
    "E-104053-01": (2, 0), "E-104053-02": (1, 1), "E-104053-03": (3, 0), "E-104053-04": (4, 1),
    "E-104053-05": (1, 0), "E-104053-06": (0, 0), "E-104053-07": (0, 0),
    "E-104078-01": (2, 0), "E-104078-02": (2, 1), "E-104078-03": (3, 1), "E-104078-04": (1, 0), "E-104078-05": (2, 0),
    "E-104091-01": (1, 0), "E-104091-02": (2, 0), "E-104091-03": (2, 1), "E-104091-04": (4, 0), "E-104091-05": (1, 0),
    "E-104102-01": (3, 1), "E-104115-01": (2, 0),
    "E-104126-01": (1, 0), "E-104126-02": (3, 1), "E-104126-03": (2, 0), "E-104126-04": (1, 0), "E-104126-05": (2, 0),
    "E-104137-01": (0, 0), "E-104137-02": (2, 0), "E-104137-03": (1, 0),
    "E-M001-01": (2, 0), "E-M002-01": (1, 1), "E-M003-01": (3, 0),
}

# Loan records (explicit demo records)
LOANS = {
    "E-104053-01": [{
        "id": "PFCF-2026-0041", "type": "PFCF", "amount": 5000, "requestDate": "2026-10-12", "approvalDate": "2026-10-15",
        "status": "Active", "installmentsTotal": 6, "installmentsPaid": 1, "monthlyInstallment": 833.33,
        "outstanding": 4166.67,
        "note": "Demo record — PF/CF loan, 6 fixed monthly installments."
    }],
    "E-104091-01": [{
        "id": "PFCF-2026-0033", "type": "PFCF", "amount": 6000, "requestDate": "2026-09-14", "approvalDate": "2026-09-16",
        "status": "Active", "installmentsTotal": 6, "installmentsPaid": 3, "monthlyInstallment": 1000,
        "outstanding": 3000,
        "note": "Demo record — PF/CF loan, 6 fixed monthly installments."
    }],
    "E-104126-01": [{
        "id": "ADV-2026-0117", "type": "Advance", "amount": 7600, "requestDate": "2026-11-15", "approvalDate": "2026-11-16",
        "status": "Closed", "recoveredPeriod": "2026-11",
        "note": "Demo record — 20% of basic salary, 100% recovered from November salary."
    }],
}

MARRIAGE_HISTORY = {
    "E-104078-03": [{"type": "Sister/Daughter", "which": "First", "date": "2019-03-10", "amount": 50000}],
    "E-104091-04": [],
    "E-104091-03": [],
    "E-104102-01": [],
    "E-104053-04": [],
    "E-104053-03": [],
    "E-104115-01": [],
}

# Store sales (PKR) — demo data for commission illustration
SALES_NOV = {
    "104053": {"footwear": 2850000, "nonFootwear": 1650000},
    "104078": {"footwear": 3900000, "nonFootwear": 2400000},
    "104091": {"footwear": 5200000, "nonFootwear": 3100000},
    "104102": {"footwear": 1750000, "nonFootwear": 980000},
    "104115": {"footwear": 1920000, "nonFootwear": 1050000},
    "104126": {"footwear": 2600000, "nonFootwear": 1500000},
    "104137": {"footwear": 3300000, "nonFootwear": 1900000},
    "104148": {"footwear": 4100000, "nonFootwear": 2200000},
    "104159": {"footwear": 0, "nonFootwear": 0},
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def d(y, m, day):
    return date(y, m, day)


def month_range(y, m):
    cur = d(y, m, 1)
    out = []
    while cur.month == m:
        out.append(cur)
        cur += timedelta(days=1)
    return out


def weekday_dates(y, m, weekday_name, count=4):
    wanted = WEEKDAYS.index(weekday_name)
    dates = [x for x in month_range(y, m) if x.weekday() == wanted]
    return dates[:count]


def iso(x):
    return x.isoformat()


def months_between(start, end):
    return (end.year - start.year) * 12 + (end.month - start.month)


# ---------------------------------------------------------------------------
# Build employees
# ---------------------------------------------------------------------------
employees = []
emp_by_code = {}
for code, name, desig, store, mgr, joining, etype in EMP_ROWS:
    cluster = STORE_BY_CODE[store]["cluster"]
    joining_date = date.fromisoformat(joining)
    basic = DEMO_BASIC[desig][cluster]
    if desig == "Store Manager":
        housing = int(round(basic * 0.12 / 100.0) * 100)
        medical = 3000
    else:
        housing = int(round(basic * 0.12 / 100.0) * 100)
        medical = 2500
    gross = basic + housing + medical
    rec = {
        "code": code,
        "name": name,
        "designation": desig,
        "employeeType": etype,
        "cluster": cluster,
        "storeCode": store,
        "managerCode": mgr,
        "joiningDate": joining,
        "status": "Active",
        "basic": basic, "housing": housing, "medical": medical, "gross": gross,
        "salaryPlaceholder": True
    }
    employees.append(rec)
    emp_by_code[code] = rec

# Employee transfer history (a couple of records)
EMPLOYEE_TRANSFERS = [
    {"employeeCode": "E-104053-01", "fromStore": "104126", "toStore": "104053", "effectiveDate": "2026-11-01",
     "status": "Completed", "basiratThumbTransferred": True, "note": "ASM-approved transfer; roster new store ke hisab se."},
    {"employeeCode": "E-104126-01", "fromStore": "104137", "toStore": "104126", "effectiveDate": "2026-10-01",
     "status": "Completed", "basiratThumbTransferred": True, "note": "ASM-approved transfer."},
]

# ---------------------------------------------------------------------------
# Attendance generation
# ---------------------------------------------------------------------------


def build_attendance(period_key, year, month, story_map, day_limit=None):
    result = {}
    period_days = month_range(year, month)
    if day_limit:
        period_days = [x for x in period_days if x.day <= day_limit]
    for emp in employees:
        code = emp["code"]
        join = date.fromisoformat(emp["joiningDate"])
        story = story_map.get(code, {})
        absents = set(story.get("absents", []))
        lates = story.get("late", {})
        missing = set(story.get("missing", []))
        manual = set(story.get("manual", []))
        off_availed = story.get("off_availed", None)

        off_all = weekday_dates(year, month, STORE_BY_CODE[emp["storeCode"]]["weekOffDay"], 4)
        off_days_all = [x for x in off_all if (not day_limit or x.day <= day_limit)]
        off_days = [x for x in off_days_all if x >= join]
        if off_availed is None:
            off_availed = len(off_days)
        off_availed = min(off_availed, len(off_days))
        worked_off = set(x.day for x in off_days[off_availed:])  # remaining off dates worked
        off_set = set(x.day for x in off_days)

        records = []
        for cur in period_days:
            if cur < join:
                continue
            day = cur.day
            rec = OrderedDict()
            rec["d"] = iso(cur)
            if day in absents:
                rec["s"] = "A"
            elif day in manual:
                rec["s"] = "P"
                rec["i"] = "09:00"
                rec["o"] = "18:00"
                rec["m"] = True
                rec["r"] = story.get("manual_remark", "Manual attendance entry")
            elif day in missing:
                rec["s"] = "MP"
                rec["i"] = "09:00"
                rec["r"] = "Punch missing — manual entry normally not allowed"
            elif day in lates:
                rec["s"] = "L"
                rec["i"] = "09:%02d" % min(59, 30 + lates[day]) if lates[day] <= 29 else "10:%02d" % (lates[day] - 30)
                rec["o"] = "18:05"
                rec["l"] = lates[day]
            elif day in off_set and day not in worked_off:
                rec["s"] = "WO"
            elif day in worked_off:
                rec["s"] = "P"
                rec["i"] = "09:01"
                rec["o"] = "18:02"
                rec["ow"] = True
                rec["r"] = "Weekly off par duty (replacement off nahi liya)"
            else:
                rec["s"] = "P"
                rec["i"] = "09:%02d" % random.randint(0, 4)
                rec["o"] = "18:%02d" % random.randint(0, 6)
            records.append(rec)
        result[code] = records
    return result


attendance = {
    "2026-11": build_attendance("2026-11", 2026, 11, STORY_NOV),
    "2026-12": build_attendance("2026-12", 2026, 12, STORY_DEC, day_limit=14),
}


def summarize(records):
    s = {"present": 0, "absent": 0, "lateOccurrences": 0, "lateMinutes": 0, "missingPunch": 0,
         "weeklyOffAvailed": 0, "weeklyOffWorked": 0, "manualEntries": 0, "total": 0}
    for r in records:
        s["total"] += 1
        st = r["s"]
        if st == "A":
            s["absent"] += 1
        elif st == "L":
            s["lateOccurrences"] += 1
            s["lateMinutes"] += r.get("l", 0)
            s["present"] += 1
        elif st == "MP":
            s["missingPunch"] += 1
        elif st == "WO":
            s["weeklyOffAvailed"] += 1
        elif st == "P":
            s["present"] += 1
        if r.get("ow"):
            s["weeklyOffWorked"] += 1
        if r.get("m"):
            s["manualEntries"] += 1
    return s


# ---------------------------------------------------------------------------
# Roster
# ---------------------------------------------------------------------------
def build_roster(year, month, day_limit=None):
    out = {}
    for emp in employees:
        off_day = STORE_BY_CODE[emp["storeCode"]]["weekOffDay"]
        offs = weekday_dates(year, month, off_day, 4)
        if day_limit:
            offs = [x for x in offs if x.day <= day_limit]
        out[emp["code"]] = {
            "shift": "09:00 – 18:00",
            "offDay": off_day,
            "offDates": [iso(x) for x in offs],
            "weekOffPayRate": WEEK_OFF_PAY[emp["designation"]],
            "source": "Roster (demo)"
        }
    return out


roster = {
    "2026-11": build_roster(2026, 11),
    "2026-12": build_roster(2026, 12)
}

# ---------------------------------------------------------------------------
# Leave balances (FY 2026-27)
# ---------------------------------------------------------------------------
def service_months(joining, asof=DEMO_TODAY):
    return months_between(joining, asof)


leaves = {}
for emp in employees:
    code = emp["code"]
    join = date.fromisoformat(emp["joiningDate"])
    fy_start_month = max(join, FY_START)
    # accrued = months from max(join, FY start) to Dec 2026 inclusive, cap 6
    accrued = min(6, max(0, months_between(fy_start_month, DEMO_TODAY) + 1))
    used_a, used_f = LEAVE_USED.get(code, (0, 0))
    used_a = min(used_a, accrued)
    leaves[code] = {
        "leaveYear": "2026-27",
        "fiscalYear": "July 2026 – June 2027",
        "asOf": "2026-12-15",
        "annual": {
            "entitlement": 12, "accrued": accrued, "used": used_a, "remaining": accrued - used_a,
            "carryForward": False, "encashment": True
        },
        "family": {"entitlement": 3, "used": used_f, "remaining": 3 - used_f, "paid": True},
        "encashmentEstimate": round((accrued - used_a) * emp["gross"] / 30.0, 2)
    }

# ---------------------------------------------------------------------------
# Payroll (November 2026 — full month)
# ---------------------------------------------------------------------------
def build_payroll(period_key, year, month, day_limit=None):
    out = {}
    sales = SALES_NOV
    for emp in employees:
        code = emp["code"]
        recs = attendance[period_key][code]
        summ = summarize(recs)
        store = emp["storeCode"]
        st_sales = sales.get(store, {"footwear": 0, "nonFootwear": 0})
        pct = DEMO_COMM[emp["designation"]]
        comm_fw = round(st_sales["footwear"] * pct["footwear"] / 100.0, 2)
        comm_nf = round(st_sales["nonFootwear"] * pct["nonFootwear"] / 100.0, 2)
        comm_total = round(comm_fw + comm_nf, 2)

        absent_ded = round(emp["gross"] / 30.0 * summ["absent"], 2)
        late_triggered = (summ["lateOccurrences"] > 4) or (summ["lateMinutes"] > 120)
        half_day = round(emp["gross"] / 30.0 / 2.0, 2) if late_triggered else 0.0
        comm_ded_events = summ["absent"] + (1 if late_triggered else 0)
        comm_ded = round(0.05 * comm_total * comm_ded_events, 2)

        off_pay_eligible = (summ["weeklyOffAvailed"] == 0 and summ["weeklyOffWorked"] >= 4)
        off_pay_rate = WEEK_OFF_PAY[emp["designation"]]
        if off_pay_eligible:
            off_pay = round(off_pay_rate * 4, 2) if DAILY_OFF_PAY else round(off_pay_rate, 2)
        else:
            off_pay = 0.0

        pfcf = 1200 if emp["designation"] == "Store Manager" else 700
        loan_inst = 0.0
        advance_ded = 0.0
        for ln in LOANS.get(code, []):
            if ln["type"] == "PFCF" and ln["status"] == "Active":
                loan_inst += float(ln.get("monthlyInstallment", 0))
            if ln["type"] == "Advance" and ln.get("recoveredPeriod") == period_key:
                advance_ded += float(ln.get("amount", 0))

        carton = 350.0 if code == "E-104078-03" else 0.0
        inventory = 2300.0 if code == "E-104091-02" else 0.0

        deductions = round(absent_ded + half_day + comm_ded + pfcf + loan_inst + advance_ded + carton + inventory, 2)
        gross_pay = round(emp["gross"] + comm_total + off_pay, 2)
        net = round(gross_pay - deductions, 2)

        out[code] = {
            "employeeCode": code,
            "period": period_key,
            "basic": emp["basic"], "housing": emp["housing"], "medical": emp["medical"], "gross": emp["gross"],
            "storeSalesFootwear": st_sales["footwear"],
            "storeSalesNonFootwear": st_sales["nonFootwear"],
            "commPctFootwear": pct["footwear"], "commPctNonFootwear": pct["nonFootwear"],
            "commissionFootwear": comm_fw, "commissionNonFootwear": comm_nf, "commissionTotal": comm_total,
            "absentDays": summ["absent"],
            "lateOccurrences": summ["lateOccurrences"],
            "lateMinutes": summ["lateMinutes"],
            "lateTriggered": late_triggered,
            "absentDeduction": absent_ded,
            "lateHalfDayDeduction": half_day,
            "commissionDeduction": comm_ded,
            "commissionDeductionEvents": comm_ded_events,
            "weeklyOffDaysWorked": summ["weeklyOffWorked"],
            "weeklyOffDaysAvailed": summ["weeklyOffAvailed"],
            "weeklyOffPayment": off_pay,
            "pfcfDeduction": pfcf,
            "loanInstallment": loan_inst,
            "advanceDeduction": advance_ded,
            "cartonDeduction": carton,
            "inventoryDeduction": inventory,
            "eobi": 0,
            "tax": 0,
            "statutoryPending": True,
            "totalDeductions": deductions,
            "grossPayable": gross_pay,
            "netSalary": net,
            "status": "Processed",
            "placeholder": True,
            "note": "DEMO payroll — salary/commission values placeholder hain (master file pending). EOBI/Tax statutory components pending."
        }
    return out


payroll = {
    "2026-11": build_payroll("2026-11", 2026, 11),
    "2026-12": {}
}

SALES_DEC = {
    "104053": {"footwear": 1380000, "nonFootwear": 790000},
    "104078": {"footwear": 1900000, "nonFootwear": 1150000},
    "104091": {"footwear": 2450000, "nonFootwear": 1480000},
    "104102": {"footwear": 820000, "nonFootwear": 460000},
    "104115": {"footwear": 910000, "nonFootwear": 510000},
    "104126": {"footwear": 1250000, "nonFootwear": 720000},
    "104137": {"footwear": 1600000, "nonFootwear": 920000},
    "104148": {"footwear": 1950000, "nonFootwear": 1050000},
    "104159": {"footwear": 0, "nonFootwear": 0},
}

# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------
data = OrderedDict()
data["meta"] = {
    "generatedAt": "2026-12-15",
    "status": "DEMO / SYNTHETIC DATA",
    "note": "Sab employees, sales, attendance aur payroll dummy hain. Salary/commission values placeholder hain — master file aane par config.js update karein."
}
data["managers"] = MANAGERS
data["hrAdmins"] = [
    {"code": "HRADMIN", "name": "HR Admin (Demo)", "role": "HR Admin", "loginId": "HRADMIN", "password": "admin1234"}
]
data["stores"] = STORES
data["employees"] = employees
data["managerAssignments"] = MANAGER_ASSIGNMENTS
data["employeeTransfers"] = EMPLOYEE_TRANSFERS

# Employee assignments per period (store + manager as of that period)
# Needed for "historical access" — e.g. M001 was at 104078 in Nov, 104053 in Dec.
def period_end_date(pk):
    y, m = int(pk[:4]), int(pk[5:7])
    nxt = date(y + (1 if m == 12 else 0), 1 if m == 12 else m + 1, 1)
    return nxt - timedelta(days=1)


def manager_at_store(store_code, asof):
    for a in MANAGER_ASSIGNMENTS:
        if a["storeCode"] != store_code:
            continue
        frm = date.fromisoformat(a["from"])
        to = date.fromisoformat(a["to"]) if a["to"] else date(2099, 12, 31)
        if frm <= asof <= to:
            return a["managerCode"]
    return None


emp_assignments = {}
MGR_SELF = {"E-M001-01": "M001", "E-M002-01": "M002", "E-M003-01": "M003"}
for pk in ["2026-11", "2026-12"]:
    asof = period_end_date(pk)
    per = {}
    for emp in employees:
        store = emp["storeCode"]
        mgr = manager_at_store(store, asof) or emp["managerCode"]
        if emp["code"] in MGR_SELF:
            # manager self record: store follows manager's own assignment for that period
            mc = MGR_SELF[emp["code"]]
            mstore = None
            for a in MANAGER_ASSIGNMENTS:
                if a["managerCode"] != mc:
                    continue
                frm = date.fromisoformat(a["from"])
                to = date.fromisoformat(a["to"]) if a["to"] else date(2099, 12, 31)
                if frm <= asof <= to:
                    mstore = a["storeCode"]
                    break
            if mstore:
                per[emp["code"]] = {"storeCode": mstore, "managerCode": mc}
            else:
                per[emp["code"]] = {"storeCode": store, "managerCode": mc}
            continue
        per[emp["code"]] = {"storeCode": store, "managerCode": mgr}
    emp_assignments[pk] = per

data["employeeAssignments"] = emp_assignments
data["periods"] = OrderedDict([
    ("2026-11", {"label": "November 2026", "from": "2026-11-01", "to": "2026-11-30", "complete": True,
                 "payrollProcessed": True}),
    ("2026-12", {"label": "December 2026", "from": "2026-12-01", "to": "2026-12-14", "complete": False,
                 "payrollProcessed": False})
])
data["attendance"] = attendance
data["payroll"] = payroll
data["leaves"] = leaves
data["roster"] = roster
data["sales"] = {"2026-11": SALES_NOV, "2026-12": SALES_DEC}
data["loans"] = LOANS
data["marriageHistory"] = MARRIAGE_HISTORY

js = "/* AUTO-GENERATED by tools/generate_dummy_data.py — do not edit by hand. */\n"
js += "(function (root) {\n  'use strict';\n  var DUMMY_DATA = "
js += json.dumps(data, ensure_ascii=False, indent=1)
js += ";\n  root.DUMMY_DATA = DUMMY_DATA;\n  if (typeof module !== 'undefined' && module.exports) module.exports = DUMMY_DATA;\n})(typeof window !== 'undefined' ? window : globalThis);\n"

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(js)

print("Wrote", OUT, "size:", len(js), "bytes")
print("Employees:", len(employees), "| attendance records Nov:", sum(len(v) for v in attendance["2026-11"].values()),
      "| Dec:", sum(len(v) for v in attendance["2026-12"].values()))
