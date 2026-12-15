#!/usr/bin/env python3
"""
Danish Zaib — apni CSV ko dashboard mein daalne wala script
===========================================================
Usage:
    python3 scripts/apply_data.py apni_file.csv
    python3 scripts/apply_data.py apni_file.csv --revenue 500000000 --company "My Company"
    python3 scripts/apply_data.py apni_file.csv --cost-per-hire 45000 --date 2026-12-15

Kya karta hai:
  1. CSV ko padhta hai (kisi bhi column names — auto-detect, Urdu/English headers bhi try karta hai)
  2. data/employee_master.csv + data/meta.json save karta hai
  3. data/embed.js aur hr-dashboard-single.html rebuild karta hai
  4. Report deta hai: kitne rows, kaunse columns mapped hue, kya missing hai

Header aliases: scripts/apply_data.py ke ALIASES block mein hain
(Employee Code/ID, Joining Date/DOJ, Leaving Date/LWD, Gross Salary, Designation/Title, etc.)
"""
import argparse, csv, datetime as dt, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

# canonical column -> list of possible header names in user's CSV (lowercase, alnum-only compare)
ALIASES = {
  "employee_id": ["employeeid","employeecode","empid","empcode","empno","employeeno","employeenumber","staffid","staffcode","id","code","personnelnumber","personnelno"],
  "name": ["name","employeename","fullname","empname","staffname","employeefullname"],
  "gender": ["gender","sex"],
  "dob": ["dob","dateofbirth","birthdate","bdate"],
  "age": ["age"],
  "city": ["city","location","station","branch","worklocation","baselocation"],
  "department": ["department","dept","departmentname","deptname","function","division","unit"],
  "job_title": ["jobtitle","designation","title","position","role","post"],
  "level": ["level","grade","band","jobgrade","joblevel","cadre","tier","scale"],
  "manager_id": ["managerid","managercode","reportingmanager","reportingto","reportsto","linemanager","manager","supervisorid","supervisorcode","reportingmanagerid"],
  "hire_date": ["hiredate","joiningdate","dateofjoining","doj","joindate","datejoined","joinedon","appointmentdate"],
  "tenure_years": ["tenureyears","tenure","yearsofservice","serviceyears"],
  "status": ["status","employmentstatus","employeestatus","activestatus","state","workingstatus"],
  "exit_date": ["exitdate","leavingdate","dateofleaving","lastworkingday","lwd","resignationdate","terminationdate","separationdate","relievingdate"],
  "exit_type": ["exittype","separationtype","terminationtype"],
  "exit_reason": ["exitreason","reasonforleaving","leavingreason","separationreason"],
  "gross_salary": ["grosssalary","gross","basicsalary","basic","salary","monthlysalary","grosspay"],
  "allowances": ["allowances","allowance","houseallowance","hra","otherallowances","totalallowances"],
  "bonus": ["bonus","incentive","incentives","annualbonus"],
  "overtime": ["overtime","ot","overtimepay","otamount"],
  "deductions": ["deductions","deduction","totaldeductions","tax","incometax"],
  "net_salary": ["netsalary","netpay","takehome"],
  "gross_total": ["grosstotal","totalsalary","totalgross","ctc"],
  "comp_ratio": ["compratio","comparatio","comparatio"],
  "work_mode": ["workmode","mode","remotestatus","workarrangement"],
  "qualification": ["qualification","education","degree","highestqualification"],
  "source_of_hire": ["sourceofhire","source","hiringsource","recruitmentsource"],
  "shift": ["shift","shifttiming","dutyshift"],
  "probation": ["probation","probationstatus","onprobation"],
  "performance_score": ["performancescore","performancerating","performance","perfrating","appraisalrating","rating"],
  "performance_band": ["performanceband"],
  "engagement_score": ["engagementscore","engagement","engagementsurveyscore"],
  "attendance_score": ["attendancescore","attendance","attendancepercentage"],
  "last_review_date": ["lastreviewdate","lastappraisalddate","lastappraisald","reviewdate"],
  "leave_balance": ["leavebalance","leavebalancedays","annualleavebalance"],
  "is_high_potential": ["ishighpotential","highpotential","hipo","highpotentialflag"],
  "retention_risk": ["retentionrisk","risk"],
  "span_of_control": ["spanofcontrol","span","directreports"],
  "reporting_depth": ["reportingdepth","orgdepth"],
  "contract_expiry": ["contractexpiry","contractenddate","contractexpirydate","contractend"],
  "email": ["email","emailaddress","officialemail","workemail"],
  "phone": ["phone","phonenumber","mobile","contactnumber","contact"],
  "compliance_flag": ["complianceflag","complianceflags"],
  "people_flag": ["peopleflag","peopleflags"],
}

def norm_header(h):
    return re.sub(r'[^a-z0-9]', '', (h or '').lower())

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_file")
    ap.add_argument("--company", default=None, help="company name (meta.json)")
    ap.add_argument("--revenue", type=float, default=None, help="annual revenue PKR (for payroll-to-revenue KPI)")
    ap.add_argument("--cost-per-hire", type=float, default=None, help="PKR per hire (attrition cost estimate)")
    ap.add_argument("--date", default=None, help="data as-of date YYYY-MM-DD (default today)")
    args = ap.parse_args()

    src = Path(args.csv_file)
    if not src.exists():
        sys.exit(f"File nahi mili: {src}")

    # read: CSV (utf-8-sig handles Excel BOM) ya XLSX (openpyxl)
    if src.suffix.lower() in (".xlsx", ".xlsm"):
        try:
            import openpyxl
        except ImportError:
            sys.exit("XLSX padhne ke liye openpyxl chahiye: pip install openpyxl  (ya Excel se CSV save karke dein)")
        wb = openpyxl.load_workbook(src, data_only=True, read_only=True)
        ws = wb[wb.sheetnames[0]]
        rows = []
        for r in ws.iter_rows(values_only=True):
            vals = []
            for v in r:
                if v is None: vals.append("")
                elif hasattr(v, "isoformat"): vals.append(v.date().isoformat() if hasattr(v, "date") else v.isoformat())
                else: vals.append(str(v))
            rows.append(vals)
        # drop leading title rows without data: find row with most non-empty headers
        best = max(range(min(6, len(rows))), key=lambda i: sum(1 for x in rows[i] if str(x).strip()))
        rows = rows[best:]
    else:
        with open(src, encoding="utf-8-sig", newline="") as f:
            rows = list(csv.reader(f))
    if not rows:
        sys.exit("CSV khali hai")
    header = [h.strip() for h in rows[0]]
    norm = {norm_header(h): h for h in header}

    # map canonical -> original header
    mapping, used = {}, {}
    for canon, aliases in ALIASES.items():
        for a in aliases:
            if a in norm and norm[a] not in used.values():
                mapping[canon] = norm[a]; used[canon] = norm[a]; break
    # also accept exact canonical names
    for canon in ALIASES:
        if canon not in mapping and canon in [norm_header(h) for h in header]:
            col = next(h for h in header if norm_header(h) == canon)
            if col not in used.values():
                mapping[canon] = col

    missing = [c for c in ALIASES if c not in mapping]
    out_rows = []
    for r in rows[1:]:
        if not any(str(x).strip() for x in r): continue
        rec = {}
        for canon, orig in mapping.items():
            i = header.index(orig)
            rec[canon] = r[i].strip() if i < len(r) else ""
        out_rows.append(rec)

    if not mapping.get("name") and not mapping.get("employee_id"):
        sys.exit("Koi pehchan wala column nahi mila (Name yoki Employee Code). Header check karein.")

    # write canonical master CSV
    cols = list(mapping.keys())
    DATA.mkdir(exist_ok=True)
    out_csv = DATA / "employee_master.csv"
    with open(out_csv, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for rec in out_rows: w.writerow(rec)

    # meta.json
    meta_path = DATA / "meta.json"
    try: meta = json.loads(meta_path.read_text(encoding="utf-8"))
    except Exception: meta = {}
    if args.company: meta["company"] = args.company
    else: meta.setdefault("company", "My Company")
    meta.setdefault("sector", "")
    meta.setdefault("country", "Pakistan")
    meta.setdefault("currency", "PKR")
    meta.setdefault("fiscal_year", "FY" + str(dt.date.today().year))
    if args.revenue is not None: meta["annual_revenue_pkr"] = args.revenue
    else: meta.setdefault("annual_revenue_pkr", 0)
    if args.cost_per_hire is not None: meta["cost_per_hire_pkr"] = args.cost_per_hire
    else: meta.setdefault("cost_per_hire_pkr", 45000)
    meta["generated_on"] = args.date or dt.date.today().isoformat()
    meta["note"] = "User supplied data — dashboard reads this file."
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    # report
    print(f"\nOK -> {out_csv}  ({len(out_rows)} rows, {len(cols)} mapped columns)")
    print("\nMatched columns:")
    for c in cols: print(f"  {c:20s} <- {mapping[c]}")
    if missing:
        print("\nNot in your CSV (dashboard auto-derives ya feature off rahega):")
        print("  " + ", ".join(missing))
    print("\nAb rebuild chalayein: python3 scripts/build_embed.py && python3 scripts/build_single_html.py")

if __name__ == "__main__":
    main()
