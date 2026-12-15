# 👥 HR Dashboard — Latest / Modern UI-UX

Modern **People Analytics** dashboard banata hai — do versions mein:

| Version | File | Kaise kholein |
|---|---|---|
| 📊 **Excel Dashboard** | `output/HR_Dashboard.xlsx` | Excel / LibreOffice / Google Sheets |
| 🌐 **Web Dashboard** | `output/HR_Dashboard.html` | Kisi bhi browser mein — internet ki zaroorat nahi |

## 🖱️ One-click run

| Computer | Double-click karein |
|---|---|
| Windows | `RUN_HR.bat` *(apni file is par drag-and-drop bhi kar sakte hain)* |
| macOS | `RUN_HR.command` *(pehli baar: right-click → Open)* |
| Linux | `./run_hr.sh` |

## Ya command line se

```bash
python3 make_hr_dashboard.py                          # sample data ke saath
python3 make_hr_dashboard.py --input my_employees.xlsx  # apni HR file ke saath
```

**Apni file ke columns:** `EmployeeID, EmployeeName, Gender, Age, Department, Designation, Location, JoiningDate, ExitDate, Status (Active/Resigned), MonthlySalaryPKR, AttendancePct, PerformanceRating (1-5)`

## Dashboard mein kya hai?

**9 KPI Cards:** Total Employees • Active Employees • Attrition Rate • Avg Salary • Avg Tenure • Female % (Diversity) • Avg Attendance • Avg Performance • New Joiners (12M) — saath mein **Total Monthly Payroll**

**Charts:** Headcount by Department (bar) • Workforce by Gender (doughnut) • Hiring vs Attrition Trend (line)

**Sheets (Excel):** `HR Dashboard` • `Dept_Analysis` • `Location` • `Attrition_by_Dept` • `Attendance_Alerts` (lowest attendance — action list) • `Employee_Data`

**Design:** Modern navy + violet gradient theme, card-based layout, clean typography — latest dashboard UI/UX style.
