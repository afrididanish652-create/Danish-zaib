"""
HR Dashboard — Latest / Modern UI-UX
====================================
Generates sample HR data and builds TWO dashboards from it:
  1) output/HR_Dashboard.xlsx   - modern, styled Excel dashboard (KPI cards + charts)
  2) output/HR_Dashboard.html   - modern web dashboard (open in any browser, works offline)

Run:  python3 make_hr_dashboard.py
Use your data: python3 make_hr_dashboard.py --input my_employees.xlsx
  (columns: EmployeeID, EmployeeName, Gender, Age, Department, Designation,
   Location, JoiningDate, ExitDate, Status, MonthlySalaryPKR, AttendancePct, PerformanceRating)
"""
from __future__ import annotations
import argparse, html, random
from datetime import date, timedelta
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, DoughnutChart, Reference, Series
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = Path(__file__).parent
# ---- Modern palette ----
NAVY, VIOLET, TEAL, CORAL = "0F2043", "6C5CE7", "00BFA6", "FF6B6B"
AMBER, BG, CARD, MUTED = "FFB84D", "EEF1F8", "FFFFFF", "8A93A6"
MONEY = '#,##0'

# ================= SAMPLE DATA =================
FIRST = ["Ali","Sara","Ahmed","Fatima","Usman","Ayesha","Bilal","Zainab","Hassan","Maryam","Omar","Hira","Imran","Noor","Danish","Mahnoor","Hamza","Iqra","Shahid","Anam","Tariq","Sana","Faisal","Rabia","Adil","Kiran","Noman","Mehwish","Asad","Farah"]
LAST = ["Khan","Malik","Ahmed","Hussain","Raza","Iqbal","Sheikh","Butt","Chaudhry","Akhtar","Farooq","Aziz","Qureshi","Mirza","Baig","Siddiqui","Hashmi","Ansari","Gillani","Raza"]
DEPTS = {  # department: ([designations], base salary PKR)
 "Engineering": (["Software Engineer","Senior Software Engineer","QA Engineer","DevOps Engineer","Engineering Manager"], 185000),
 "Sales": (["Sales Executive","Sales Representative","Account Manager","Sales Manager"], 110000),
 "Marketing": (["Marketing Executive","Content Specialist","SEO Specialist","Marketing Manager"], 105000),
 "Human Resources": (["HR Officer","HR Executive","Recruiter","HR Manager"], 95000),
 "Finance": (["Accountant","Finance Executive","Auditor","Finance Manager"], 115000),
 "Operations": (["Operations Executive","Operations Supervisor","Operations Manager"], 90000),
 "Customer Support": (["Support Agent","Support Specialist","Support Lead"], 75000),
 "Administration": (["Admin Officer","Office Assistant","Admin Manager"], 70000),
}
LOCATIONS = ["Karachi", "Lahore", "Islamabad", "Remote"]

def sample_data(n=250) -> pd.DataFrame:
    random.seed(7)
    rows, today = [], date(2026, 6, 1)
    for i in range(1, n + 1):
        dept = random.choice(list(DEPTS)); desigs, base = DEPTS[dept]
        desig = random.choice(desigs)
        join = today - timedelta(days=random.randint(30, 2600))
        resigned = random.random() < 0.14
        exitd = join + timedelta(days=random.randint(180, max(200, (today-join).days))) if resigned and (today-join).days > 200 else (today - timedelta(days=random.randint(10, 300)) if resigned else pd.NaT)
        salary = int(base * random.uniform(0.75, 1.9) / 1000) * 1000
        rows.append({
            "EmployeeID": f"EMP-{i:03d}", "EmployeeName": f"{random.choice(FIRST)} {random.choice(LAST)}",
            "Gender": random.choices(["Male","Female"], weights=[58,42])[0],
            "Age": random.randint(21, 58), "Department": dept, "Designation": desig,
            "Location": random.choices(LOCATIONS, weights=[40,30,20,10])[0],
            "JoiningDate": join, "ExitDate": exitd if resigned else pd.NaT,
            "Status": "Resigned" if resigned else "Active",
            "MonthlySalaryPKR": salary,
            "AttendancePct": round(random.uniform(78, 100), 1),
            "PerformanceRating": random.choices([5,4,3,2,1], weights=[22,42,25,8,3])[0],
        })
    df = pd.DataFrame(rows)
    df["TenureYears"] = ((pd.Timestamp(today) - pd.to_datetime(df["JoiningDate"])).dt.days / 365.25).round(1)
    return df

def load(path: Path | None) -> pd.DataFrame:
    if path:
        df = pd.read_csv(path) if path.suffix.lower() == ".csv" else pd.read_excel(path)
    else:
        df = sample_data()
        src = HERE / "data" / "sample_employees.xlsx"
        src.parent.mkdir(parents=True, exist_ok=True); df.to_excel(src, index=False)
        print(f"📝 Sample HR data created: {src} ({len(df)} employees)")
    for c in ("JoiningDate", "ExitDate"):
        if c in df: df[c] = pd.to_datetime(df[c], errors="coerce")
    if "TenureYears" not in df and "JoiningDate" in df:
        df["TenureYears"] = ((pd.Timestamp("2026-06-01") - df["JoiningDate"]).dt.days / 365.25).round(1)
    return df

# ================= ANALYSIS =================
def analyse(df: pd.DataFrame) -> dict:
    active = df[df["Status"] == "Active"] if "Status" in df else df
    total, act = len(df), len(active)
    resigned = total - act
    last12 = df[pd.to_datetime(df["JoiningDate"]) >= "2025-06-01"] if "JoiningDate" in df else df
    kpis = [
        ("👥", "Total Employees", f"{total}", "All records", NAVY),
        ("✅", "Active Employees", f"{act}", f"{act/total*100:.0f}% of workforce" if total else "-", TEAL),
        ("📉", "Attrition Rate", f"{resigned/total*100:.1f}%" if total else "-", f"{resigned} employees left", CORAL),
        ("💰", "Avg Monthly Salary", f"PKR {active['MonthlySalaryPKR'].mean():,.0f}" if len(active) else "-", "Active staff", VIOLET),
        ("🗓️", "Avg Tenure", f"{active['TenureYears'].mean():.1f} yrs" if len(active) else "-", "Active staff", NAVY),
        ("👩", "Female Employees", f"{(active['Gender']=='Female').mean()*100:.0f}%" if len(active) and 'Gender' in active else "-", "Diversity ratio", VIOLET),
        ("⏰", "Avg Attendance", f"{active['AttendancePct'].mean():.1f}%" if len(active) else "-", "All active staff", TEAL),
        ("⭐", "Avg Performance", f"{active['PerformanceRating'].mean():.2f} / 5" if len(active) else "-", "Latest rating", AMBER),
        ("🆕", "New Joiners (12M)", f"{df['Status'].eq('Active').mul(pd.to_datetime(df['JoiningDate']) >= '2025-06-01').sum() if 'JoiningDate' in df else 0}", "Last 12 months", NAVY),
    ]
    by_dept = active.groupby("Department").agg(Headcount=("EmployeeID","count"),
        AvgSalary=("MonthlySalaryPKR","mean"), AvgAttendance=("AttendancePct","mean"),
        AvgPerformance=("PerformanceRating","mean")).reset_index().sort_values("Headcount", ascending=False)
    by_dept["PayrollPKR"] = (by_dept["Headcount"] * by_dept["AvgSalary"]).round(0)
    by_loc = active.groupby("Location").size().reset_index(name="Headcount") if "Location" in active else pd.DataFrame()
    by_gender = active.groupby("Gender").size().reset_index(name="Headcount") if "Gender" in active else pd.DataFrame()
    attr = df.groupby("Department")["Status"].apply(lambda s: (s=="Resigned").sum()).reset_index(name="Resigned") if "Status" in df else pd.DataFrame()
    trend = pd.DataFrame()
    if "JoiningDate" in df:
        j = df.set_index(pd.to_datetime(df["JoiningDate"])).resample("ME").size().rename("Joiners")
        _ex = df.dropna(subset=["ExitDate"]) if "ExitDate" in df else pd.DataFrame()
        e = _ex.set_index(pd.to_datetime(_ex["ExitDate"])).resample("ME").size().rename("Leavers") if len(_ex) else pd.Series(dtype=int)
        trend = pd.concat([j, e], axis=1).fillna(0).tail(18).reset_index(names="Month")
        trend["Month"] = pd.to_datetime(trend["Month"]).dt.strftime("%b %Y")
    low_att = active.nsmallest(10, "AttendancePct")[["EmployeeID","EmployeeName","Department","AttendancePct"]] if len(active) else pd.DataFrame()
    return {"kpis": kpis, "by_dept": by_dept, "by_loc": by_loc, "by_gender": by_gender,
            "attrition": attr, "trend": trend, "low_attendance": low_att,
            "active": active, "total_payroll": float((active["MonthlySalaryPKR"].sum())) if len(active) else 0}

# ================= EXCEL =================
def table(ws, title, df, row=1, money_cols=()):
    ws.cell(row=row, column=1, value=title).font = Font(bold=True, size=13, color=NAVY)
    if df is None or df.empty: return row + 2
    for j, c in enumerate(df.columns, 1): ws.cell(row=row+1, column=j, value=str(c))
    for c in range(1, len(df.columns)+1):
        cell = ws.cell(row=row+1, column=c); cell.fill = PatternFill("solid", fgColor=NAVY)
        cell.font = Font(bold=True, color="FFFFFF"); cell.alignment = Alignment(horizontal="center")
    for i, (_, r) in enumerate(df.iterrows(), row+2):
        for j, c in enumerate(df.columns, 1):
            cell = ws.cell(row=i, column=j, value=r[c]); cell.border = Border(*[Side(style="thin", color="D9DEE8")]*4)
            if c in money_cols: cell.number_format = MONEY
            elif isinstance(r[c], float): cell.number_format = '0.0'
            if i % 2 == 0: cell.fill = PatternFill("solid", fgColor="F2F5FB")
    for j, c in enumerate(df.columns, 1):
        ws.column_dimensions[get_column_letter(j)].width = max(15, len(str(c)) + 4)
    return row + len(df) + 4

def build_excel(df, d, out: Path):
    wb = Workbook(); ws = wb.active; ws.title = "HR Dashboard"; ws.sheet_properties.tabColor = VIOLET
    ws.sheet_view.showGridLines = False
    for col, w in zip("ABCDEFGHIJ", [16,16,16,16,16,16,16,16,16,16]): ws.column_dimensions[col].width = w
    # Header banner
    ws.merge_cells("A1:J1"); c = ws["A1"]; c.value = "  👥  HR  DASHBOARD"; c.font = Font(bold=True, size=22, color="FFFFFF")
    c.fill = PatternFill("solid", fgColor=NAVY); c.alignment = Alignment(vertical="center"); ws.row_dimensions[1].height = 42
    ws.merge_cells("A2:J2"); c = ws["A2"]; c.value = "  People Analytics  •  Workforce • Attrition • Attendance • Performance      |      Auto-generated — latest HR overview"
    c.font = Font(size=10, italic=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=VIOLET); ws.row_dimensions[2].height = 20
    # KPI cards (3 per row)
    r0 = 4
    for i, (icon, label, value, sub, color) in enumerate(d["kpis"]):
        r, c0 = r0 + (i // 3) * 4, 1 + (i % 3) * 3
        c1, c2 = get_column_letter(c0), get_column_letter(c0 + 2)
        ws.merge_cells(f"{c1}{r}:{c2}{r}"); cell = ws.cell(row=r, column=c0, value=f" {icon}  {label.upper()}")
        cell.font = Font(bold=True, size=9, color="FFFFFF"); cell.fill = PatternFill("solid", fgColor=color)
        ws.merge_cells(f"{c1}{r+1}:{c2}{r+1}"); cell = ws.cell(row=r+1, column=c0, value=value)
        cell.font = Font(bold=True, size=16, color=NAVY); cell.alignment = Alignment(horizontal="left", vertical="center"); ws.row_dimensions[r+1].height = 26
        ws.merge_cells(f"{c1}{r+2}:{c2}{r+2}"); cell = ws.cell(row=r+2, column=c0, value=sub)
        cell.font = Font(size=9, color=MUTED)
    after = r0 + ((len(d["kpis"]) + 2) // 3) * 4 + 1
    ws.cell(row=after, column=1, value=f"💸  Total Monthly Payroll (Active):  PKR {d['total_payroll']:,.0f}").font = Font(bold=True, size=12, color=VIOLET)
    # helper data for charts (hidden cols L+)
    def helper(df_, label, values, col):
        ws.cell(row=3, column=col, value=label)
        for j, v in enumerate(values, col+1): ws.cell(row=3, column=j, value=v)
        for i, (_, r) in enumerate(df_.iterrows(), 4):
            ws.cell(row=i, column=col, value=r[label])
            for j, v in enumerate(values, col+1): ws.cell(row=i, column=j, value=r[v])
        return col, 3, 3 + len(df_)
    charts_row = f"A{after+2}"
    if not d["by_dept"].empty:
        col, hr, lr = helper(d["by_dept"], "Department", ["Headcount"], 12)
        ch = BarChart(); ch.type = "col"; ch.title = "Headcount by Department"; ch.style = 10; ch.height, ch.width = 7, 13
        ch.add_data(Reference(ws, min_col=col+1, min_row=hr, max_row=lr), titles_from_data=True)
        ch.set_categories(Reference(ws, min_col=col, min_row=hr+1, max_row=lr)); ws.add_chart(ch, charts_row)
    if not d["by_gender"].empty:
        col, hr, lr = helper(d["by_gender"], "Gender", ["Headcount"], 15)
        ch = DoughnutChart(); ch.title = "Workforce by Gender"; ch.height, ch.width = 7, 11
        ch.add_data(Reference(ws, min_col=col+1, min_row=hr, max_row=lr), titles_from_data=True)
        ch.set_categories(Reference(ws, min_col=col, min_row=hr+1, max_row=lr)); ws.add_chart(ch, f"E{after+2}")
    if not d["trend"].empty:
        col, hr, lr = helper(d["trend"], "Month", ["Joiners", "Leavers"], 18)
        ch = LineChart(); ch.title = "Hiring vs Attrition Trend (Monthly)"; ch.style = 10; ch.height, ch.width = 7.5, 22
        ch.add_data(Reference(ws, min_col=col+1, min_row=hr, max_row=lr), titles_from_data=True)
        ch.add_data(Reference(ws, min_col=col+2, min_row=hr, max_row=lr), titles_from_data=True)
        ch.set_categories(Reference(ws, min_col=col, min_row=hr+1, max_row=lr)); ws.add_chart(ch, f"A{after+18}")
    for col in range(12, 21): ws.column_dimensions[get_column_letter(col)].hidden = True
    ws.freeze_panes = "A3"; ws.print_title_rows = '1:2'
    # Detail sheets
    for title, key, money in [("Dept_Analysis","by_dept",("AvgSalary","PayrollPKR")), ("Location","by_loc",()), ("Attrition_by_Dept","attrition",())]:
        s = wb.create_sheet(title); s.sheet_properties.tabColor = TEAL; s.sheet_view.showGridLines = False
        table(s, title.replace("_"," "), d[key], money_cols=money)
    s = wb.create_sheet("Attendance_Alerts"); s.sheet_properties.tabColor = CORAL; s.sheet_view.showGridLines = False
    table(s, "⚠️ Lowest Attendance — Top 10 (needs attention)", d["low_attendance"])
    s = wb.create_sheet("Employee_Data"); s.sheet_properties.tabColor = NAVY; s.sheet_view.showGridLines = False
    out_df = df.copy()
    for c in ("JoiningDate","ExitDate"):
        if c in out_df: out_df[c] = pd.to_datetime(out_df[c]).dt.strftime("%Y-%m-%d")
    table(s, "Employee Data (cleaned)", out_df, money_cols=("MonthlySalaryPKR",))
    out.parent.mkdir(parents=True, exist_ok=True); wb.save(out); print(f"✅ Excel dashboard: {out}")

# ================= HTML (modern web UI) =================
def svg_bars(df, col, val, color="#6C5CE7", w=560, h=240):
    if df is None or df.empty: return "<p>No data</p>"
    mx = max(df[val].max(), 1); bw = w / (len(df) * 1.6)
    parts = [f'<svg viewBox="0 0 {w} {h+40}" width="100%">']
    for i, (_, r) in enumerate(df.iterrows()):
        x = 20 + i * (w-30) / len(df); bh = (r[val]/mx) * h; y = h - bh
        parts.append(f'<rect x="{x:.0f}" y="{y:.0f}" width="{bw:.0f}" height="{bh:.0f}" rx="7" fill="{color}"/>')
        parts.append(f'<text x="{x+bw/2:.0f}" y="{y-6:.0f}" text-anchor="middle" font-size="12" font-weight="700" fill="#0F2043">{r[val]:.0f}</text>')
        parts.append(f'<text x="{x+bw/2:.0f}" y="{h+16}" text-anchor="middle" font-size="10" fill="#8A93A6">{html.escape(str(r[col])[:12])}</text>')
    return "".join(parts) + "</svg>"

def svg_line(df, w=560, h=220):
    if df is None or df.empty: return "<p>No data</p>"
    mx = max(df[["Joiners","Leavers"]].max().max(), 1)
    def pts(col):
        return " ".join(f"{30+i*(w-50)/max(len(df)-1,1):.0f},{h-20-(v/mx)*(h-40):.0f}" for i, v in enumerate(df[col]))
    return (f'<svg viewBox="0 0 {w} {h+20}" width="100%">'
            f'<polyline points="{pts("Joiners")}" fill="none" stroke="#00BFA6" stroke-width="3" stroke-linejoin="round"/>'
            f'<polyline points="{pts("Leavers")}" fill="none" stroke="#FF6B6B" stroke-width="3" stroke-linejoin="round"/>'
            f'<text x="30" y="14" font-size="12" fill="#00BFA6" font-weight="700">● Joiners</text>'
            f'<text x="110" y="14" font-size="12" fill="#FF6B6B" font-weight="700">● Leavers</text></svg>')

def build_html(d, out: Path):
    cards = "".join(f'''<div class="card"><div class="icon">{i}</div><div><div class="val">{html.escape(v)}</div>
        <div class="lbl">{html.escape(l)}</div><div class="sub">{html.escape(s)}</div></div></div>''' for i, l, v, s, _ in d["kpis"])
    dept_rows = "".join(f"<tr><td>{html.escape(str(r.Department))}</td><td>{r.Headcount:.0f}</td><td>PKR {r.AvgSalary:,.0f}</td><td>{r.AvgAttendance:.1f}%</td><td>{'⭐'*int(round(r.AvgPerformance))}</td></tr>" for _, r in d["by_dept"].iterrows())
    doc = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>HR Dashboard — People Analytics</title><style>
*{{box-sizing:border-box;font-family:'Segoe UI',system-ui,sans-serif}} body{{margin:0;background:#EEF1F8;color:#0F2043}}
header{{background:linear-gradient(120deg,#0F2043,#6C5CE7);color:#fff;padding:28px 36px}} header h1{{margin:0;font-size:30px}} header p{{opacity:.85;margin:6px 0 0}}
.wrap{{max-width:1180px;margin:auto;padding:24px}} .grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:16px}}
.card{{background:#fff;border-radius:16px;padding:18px;display:flex;gap:14px;box-shadow:0 6px 20px rgba(15,32,67,.08);transition:.2s}} .card:hover{{transform:translateY(-3px)}}
.icon{{font-size:26px}} .val{{font-size:21px;font-weight:800}} .lbl{{font-weight:700;font-size:13px}} .sub{{color:#8A93A6;font-size:12px}}
.panel{{background:#fff;border-radius:16px;padding:22px;margin-top:18px;box-shadow:0 6px 20px rgba(15,32,67,.08)}} .cols{{display:grid;grid-template-columns:1fr 1fr;gap:18px}} @media(max-width:800px){{.cols{{grid-template-columns:1fr}}}}
table{{width:100%;border-collapse:collapse}} th{{background:#0F2043;color:#fff;padding:10px;text-align:left}} td{{padding:9px 10px;border-bottom:1px solid #E6EAF2}} tr:hover td{{background:#F2F5FB}}
.payroll{{background:linear-gradient(120deg,#00BFA6,#6C5CE7);color:#fff;border-radius:16px;padding:20px;margin-top:18px;font-size:20px;font-weight:800}}
footer{{text-align:center;color:#8A93A6;padding:22px;font-size:12px}}</style></head><body>
<header><h1>👥 HR Dashboard</h1><p>People Analytics • Workforce • Attrition • Attendance • Performance — Latest Overview</p></header>
<div class="wrap"><div class="grid">{cards}</div>
<div class="payroll">💸 Total Monthly Payroll (Active): PKR {d['total_payroll']:,.0f}</div>
<div class="cols"><div class="panel"><h3>🏢 Headcount by Department</h3>{svg_bars(d['by_dept'],'Department','Headcount')}</div>
<div class="panel"><h3>📈 Hiring vs Attrition Trend</h3>{svg_line(d['trend'])}</div></div>
<div class="panel"><h3>📊 Department Analysis</h3><table><tr><th>Department</th><th>Headcount</th><th>Avg Salary</th><th>Attendance</th><th>Performance</th></tr>{dept_rows}</table></div>
</div><footer>Auto-generated by HR Dashboard Automation • Excel version: HR_Dashboard.xlsx</footer></body></html>"""
    out.write_text(doc, encoding="utf-8"); print(f"✅ Web dashboard:  {out}  (open in browser)")

def main():
    p = argparse.ArgumentParser(description="Build modern HR dashboards (Excel + Web).")
    p.add_argument("--input", type=Path, default=None, help="Your employees .xlsx/.csv (optional)")
    a = p.parse_args()
    df = load(a.input); d = analyse(df)
    build_excel(df, d, HERE / "output" / "HR_Dashboard.xlsx")
    build_html(d, HERE / "output" / "HR_Dashboard.html")

if __name__ == "__main__":
    main()
