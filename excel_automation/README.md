# 📊 Excel Report Automation

Automatically turns raw sales data (`.xlsx` or `.csv`) into a polished,
formatted Excel report with KPIs, summary tables, conditional formatting and charts.

## 🖱️ One-click run (easiest — no commands needed!)

| Your computer | Double-click this file |
|---|---|
| **Windows** | `RUN_ME.bat` |
| **macOS** | `RUN_ME.command` *(first time only: right-click → Open)* |
| **Linux** | `run.sh` *(or run `./run.sh` in a terminal)* |

That's it! The launcher will automatically:
1. Find Python on your PC (and tell you if it's missing)
2. Install the required packages — **first run only**
3. Generate sample data if needed, then build the report
4. **Open `output/sales_report.xlsx` for you** when finished

> 💡 **Use your own data in one click (Windows):** drag-and-drop your
> `.xlsx`/`.csv` file **onto `RUN_ME.bat`** — the report is built from your file.
> On macOS/Linux: `./run.sh my_data.xlsx`

> 📌 Want it on your Desktop? Right-click the launcher → *Send to → Desktop (shortcut)* on Windows, or drag it to the Dock/Desktop on macOS.

## Quick start (manual / command line)

```bash
cd excel_automation
pip install -r requirements.txt        # openpyxl + pandas

python3 generate_sample_data.py        # 1) create sample data  -> data/sample_sales.xlsx
python3 automate.py                    # 2) build the report   -> output/sales_report.xlsx
```

Open `output/sales_report.xlsx` in Excel / LibreOffice / Google Sheets.

## Use your own file

```bash
python3 automate.py --input /path/to/your_file.xlsx --output /path/to/report.xlsx
python3 automate.py --input /path/to/your_file.csv
```

**Expected columns** (case-insensitive, extra columns are kept):

| Column | Required? | Notes |
|---|---|---|
| `OrderDate` | ✅ | Any Excel date / `YYYY-MM-DD` |
| `Revenue` | one of these | …or provide `Units` + `UnitPrice` and Revenue is calculated |
| `OrderID`, `Customer`, `Product`, `Category`, `Region`, `Salesperson`, `Units`, `UnitPrice` | optional | Used for breakdowns/KPIs when present |

## What's in the report?

| Sheet | Contents |
|---|---|
| **Dashboard** | KPI cards (Total Revenue, Orders, Units Sold, Avg Order Value, Unique Customers, Date Range) + monthly-trend line chart + revenue-by-category bar chart |
| **Summary_by_Month** | Orders / Units / Revenue per month |
| **By_Category** | Revenue, units, orders & share % per category (colour scale) |
| **By_Region** | Same breakdown per region |
| **Top_Products** | Top 10 products + sales by salesperson |
| **Clean_Data** | Your data after de-duplication & type cleaning |

## Customise

Everything lives in **`automate.py`** — it's organised in 3 sections:

1. `load_and_clean()` – add your own cleaning rules here
2. `analyse()` – add new KPIs / group-bys here (they auto-appear as tables)
3. `build_report()` / `write_table()` – colours (`NAVY`, `TEAL`), fonts, charts

## Adapting it to a different dataset

Rename your columns to the ones above, **or** edit the `canon` mapping in
`load_and_clean()`. For non-sales data (expenses, attendance, inventory…),
just change the group-by columns in `analyse()`.
