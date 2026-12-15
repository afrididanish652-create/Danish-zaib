#!/usr/bin/env python3
"""
Stylo Retail HR Assistant — Employee Master builder

Source : data/employee_master_extracted.csv
         (OCR-extracted from the Employee Master screenshot provided by user)
Output : assets/js/data/master-data.js   (var MASTER_DATA = {...})

Run:  python3 tools/build_master_data.py

NOTE: Data screenshot se OCR kiya gaya hai — original Excel file milne par
      usko CSV me replace kar ke ye script dobara chalayein.
"""
import csv
import json
import os
import re
from collections import Counter, defaultdict, OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "employee_master_extracted.csv")
OUT = os.path.join(ROOT, "assets", "js", "data", "master-data.js")

MONTHS = {m: i + 1 for i, m in enumerate(
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])}

DESIG_MAP = {
    "Store Manager": "Store Manager",
    "Retail Coordinator": "Retail Coordinator",
    "Sales Associate Footwear": "Sales Associate – Footwear",
    "Sales Associate Non Footwear": "Sales Associate – Non Footwear",
    "Gallery In-Charge": "Gallery In-Charge",
    "Stock Controller": "Stock Controller",
    "Imam Masjid": "Imam Masjid",
    "": "Unspecified (designation missing in source)",
}


def iso_date(s):
    s = (s or "").strip()
    m = re.match(r"^(\d{1,2})-([A-Za-z]{3})-(\d{4})$", s)
    if not m:
        return None
    mo = MONTHS.get(m.group(2).title())
    if not mo:
        return None
    return "%s-%02d-%02d" % (m.group(3), mo, int(m.group(1)))


rows = list(csv.DictReader(open(SRC, encoding="utf-8")))
print("source rows:", len(rows))

# ---------------------------------------------------------------------------
# Stores (from Location ID / Location Description / Cluster)
# ---------------------------------------------------------------------------
store_rows = defaultdict(list)
for r in rows:
    store_rows[r["location_id"]].append(r)

stores = []
for sid in sorted(store_rows):
    grp = store_rows[sid]
    cluster = Counter(x["cluster"] for x in grp).most_common(1)[0][0]
    name = Counter(x["location_name"] for x in grp).most_common(1)[0][0]
    dept = Counter(x["department"] for x in grp if x["department"]).most_common(1)[0][0] if any(x["department"] for x in grp) else ""
    stores.append({
        "code": sid, "name": name, "cluster": cluster, "department": dept,
        "weekOffDay": None, "source": "Employee Master",
    })

# ---------------------------------------------------------------------------
# Employees
# ---------------------------------------------------------------------------
employees = []
for r in rows:
    designation = DESIG_MAP.get(r["designation"].strip(), r["designation"].strip())
    code = r["employee_code"].strip()
    e = OrderedDict()
    e["code"] = code
    e["name"] = r["name"].strip()
    e["designation"] = designation
    e["grade"] = r["grade"].strip()
    e["employeeType"] = r["status"].strip() or "Permanent"
    e["cluster"] = r["cluster"].strip()
    e["storeCode"] = r["location_id"].strip()
    e["storeName"] = r["location_name"].strip()
    e["department"] = r["department"].strip() or "Stylo Retail"
    e["joiningDate"] = iso_date(r["joining_date"])          # may be None (missing in source)
    e["srNo"] = r["sr_no"].strip()
    e["status"] = "Active"
    e["source"] = "Employee Master"
    e["masterOnly"] = True                                   # no attendance / payroll / leave record
    e["basic"] = None
    e["housing"] = None
    e["medical"] = None
    e["gross"] = None
    employees.append(e)

emp_by_code = {e["code"]: e for e in employees}

# ---------------------------------------------------------------------------
# Store managers -> demo logins (loginId = 9-digit employee code, pw demo1234)
# ---------------------------------------------------------------------------
sm_by_store = {}
for e in employees:
    if e["designation"] == "Store Manager":
        sm_by_store[e["storeCode"]] = e

managers = []
manager_assignments = []
for sid, sm in sorted(sm_by_store.items()):
    mcode = "SM" + sm["code"]
    managers.append({
        "code": mcode, "name": sm["name"], "role": "Store Manager",
        "loginId": sm["code"], "password": "demo1234",
        "currentStores": [sid], "employeeCode": sm["code"],
        "source": "Employee Master",
    })
    manager_assignments.append({
        "managerCode": mcode, "storeCode": sid,
        "from": "2025-01-01", "to": None, "status": "Active",
        "source": "Employee Master",
    })

# ---------------------------------------------------------------------------
# Period assignments (same store for Nov + Dec — master has no transfer dates)
# ---------------------------------------------------------------------------
assignments = {}
for pk in ("2026-11", "2026-12"):
    per = OrderedDict()
    for e in employees:
        sm = sm_by_store.get(e["storeCode"])
        per[e["code"]] = {
            "storeCode": e["storeCode"],
            "managerCode": ("SM" + sm["code"]) if sm else None,
        }
    assignments[pk] = per

# ---------------------------------------------------------------------------
# Stats
# ---------------------------------------------------------------------------
missing_joining = [e["code"] for e in employees if not e["joiningDate"]]
missing_desig = [e["code"] for e in employees if e["designation"].startswith("Unspecified")]

meta = OrderedDict()
meta["generatedAt"] = "2026-12-15"
meta["source"] = "Employee Master screenshot (OCR-extracted, cleaned)"
meta["sourceNote"] = ("Ye data Employee Master sheet ke screenshot se OCR kiya gaya hai. "
                      "Original Excel file milne par data/employee_master_extracted.csv replace kar ke "
                      "python3 tools/build_master_data.py dobara chalayein.")
meta["totalEmployees"] = len(employees)
meta["totalStores"] = len(stores)
meta["byCluster"] = dict(Counter(e["cluster"] for e in employees))
meta["byDesignation"] = dict(Counter(e["designation"] for e in employees))
meta["byStatus"] = dict(Counter(e["employeeType"] for e in employees))
meta["byDepartment"] = dict(Counter(e["department"] for e in employees))
meta["missingJoiningDate"] = missing_joining
meta["missingDesignation"] = missing_desig

out = OrderedDict()
out["meta"] = meta
out["stores"] = stores
out["employees"] = employees
out["managers"] = managers
out["managerAssignments"] = manager_assignments
out["employeeAssignments"] = assignments

js = "/* AUTO-GENERATED by tools/build_master_data.py — do not edit by hand. */\n"
js += "/* Source: Employee Master (data/employee_master_extracted.csv) */\n"
js += "(function (root) {\n  'use strict';\n  var MASTER_DATA = "
js += json.dumps(out, ensure_ascii=False, indent=1)
js += ";\n  root.MASTER_DATA = MASTER_DATA;\n"
js += "  if (typeof module !== 'undefined' && module.exports) module.exports = MASTER_DATA;\n"
js += "})(typeof window !== 'undefined' ? window : globalThis);\n"

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    f.write(js)

print("Wrote", OUT, len(js), "bytes")
print("Employees:", len(employees), "| Stores:", len(stores), "| Manager logins:", len(managers))
print("By designation:", meta["byDesignation"])
print("By cluster:", meta["byCluster"])
print("Missing joining date:", missing_joining)
print("Missing designation:", missing_desig)
