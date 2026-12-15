# Danish-zaib

## 📊 Excel Automation

See [`excel_automation/`](excel_automation/) — a Python toolkit that converts
raw Excel/CSV sales data into a formatted report with a KPI dashboard,
monthly/category/region summaries, top products, and charts.

**🖱️ One click:** double-click `excel_automation/RUN_ME.bat` (Windows) or
`excel_automation/RUN_ME.command` (macOS) — it installs everything, builds the
report, and opens it for you.

Or manually:

```bash
cd excel_automation
pip install -r requirements.txt
python3 generate_sample_data.py
python3 automate.py
# -> output/sales_report.xlsx
```
