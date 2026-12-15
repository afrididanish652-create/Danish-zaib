"""
Excel Report Automation
=======================
Reads raw sales data (.xlsx / .csv) and builds a polished Excel report with:
  📊 Dashboard          - KPI cards + charts
  📅 Summary_by_Month   - monthly revenue trend
  🗂️  By_Category       - revenue / units / orders per category
  🌍 By_Region          - revenue / units / orders per region
  🏆 Top_Products       - top 10 products + top salespeople
  🧹 Clean_Data         - cleaned copy of your input

Usage:
    python3 automate.py                                  # uses data/sample_sales.xlsx
    python3 automate.py --input my_file.xlsx             # your own file
    python3 automate.py --input my_file.csv --output reports/out.xlsx

Your input needs (at minimum): OrderDate + a numeric column (Revenue or Units*UnitPrice).
Recognised columns: OrderID, OrderDate, Customer, Product, Category, Region,
                    Salesperson, Units, UnitPrice, Revenue  (case-insensitive)
"""
from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, Reference
from openpyxl.formatting.rule import CellIsRule, ColorScaleRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = Path(__file__).parent
NAVY, TEAL, LIGHT, WHITE = "1F3864", "2E75B6", "D9E2F3", "FFFFFF"
NAVY_FILL = PatternFill("solid", fgColor=NAVY)
TEAL_FILL = PatternFill("solid", fgColor=TEAL)
LIGHT_FILL = PatternFill("solid", fgColor=LIGHT)
THIN = Border(*[Side(style="thin", color="B0B0B0")] * 4)
MONEY, NUM = '#,##0.00', '#,##0'


# ---------- 1. LOAD + CLEAN ----------
def load_and_clean(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path) if path.suffix.lower() == ".csv" else pd.read_excel(path)
    df.columns = [str(c).strip() for c in df.columns]
    # normalise recognised column names regardless of case/spaces
    rename = {c: c.replace(" ", "").lower() for c in df.columns}
    canon = {"orderdate": "OrderDate", "unitprice": "UnitPrice", "orderid": "OrderID"}
    df = df.rename(columns={c: canon.get(rename[c], c.title() if rename[c] not in
                            {"units", "revenue", "product", "category", "region",
                             "customer", "salesperson"} else rename[c].title())
                            for c in df.columns})
    if "Orderdate" in df: df = df.rename(columns={"Orderdate": "OrderDate"})

    rows_before = len(df)
    df = df.drop_duplicates().dropna(how="all")
    if "OrderDate" in df:
        df["OrderDate"] = pd.to_datetime(df["OrderDate"], errors="coerce")
        df = df.dropna(subset=["OrderDate"])
    if "Revenue" not in df and {"Units", "UnitPrice"} <= set(df.columns):
        df["Revenue"] = df["Units"] * df["UnitPrice"]
    for col in ("Units", "UnitPrice", "Revenue"):
        if col in df: df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)
    print(f"🧹 Cleaned: {rows_before} -> {len(df)} rows "
          f"({rows_before - len(df)} duplicates/invalid removed)")
    return df.sort_values("OrderDate") if "OrderDate" in df else df


# ---------- 2. ANALYSE ----------
def analyse(df: pd.DataFrame) -> dict:
    kpis = {
        "Total Revenue": (df["Revenue"].sum(), MONEY, "💰") if "Revenue" in df else (0, MONEY, "💰"),
        "Total Orders": (df["OrderID"].nunique() if "OrderID" in df else len(df), NUM, "🧾"),
        "Units Sold": (df["Units"].sum() if "Units" in df else 0, NUM, "📦"),
        "Avg Order Value": ((df["Revenue"].sum() / max(len(df), 1)) if "Revenue" in df else 0, MONEY, "🧮"),
        "Unique Customers": (df["Customer"].nunique() if "Customer" in df else 0, NUM, "👥"),
        "Date Range": (f"{df['OrderDate'].min():%d %b %Y} → {df['OrderDate'].max():%d %b %Y}"
                        if "OrderDate" in df else "-", None, "📅"),
    }
    def agg(by):
        if by not in df: return pd.DataFrame()
        g = df.groupby(by).agg(Orders=("Revenue", "size"), Units=("Units", "sum"),
                               Revenue=("Revenue", "sum")).reset_index()
        g["Share %"] = (g["Revenue"] / g["Revenue"].sum() * 100).round(1)
        return g.sort_values("Revenue", ascending=False)
    result = {"kpis": kpis, "by_category": agg("Category"), "by_region": agg("Region"),
              "by_product": agg("Product").head(10), "by_salesperson": agg("Salesperson")}
    if "OrderDate" in df:
        m = df.set_index("OrderDate").resample("ME").agg(
            Orders=("Revenue", "size"), Units=("Units", "sum"), Revenue=("Revenue", "sum"))
        m.index = m.index.strftime("%Y-%m"); result["by_month"] = m.reset_index(names="Month")
    return result


# ---------- 3. WRITE FORMATTED REPORT ----------
def style_header(ws, row, ncols):
    for c in range(1, ncols + 1):
        cell = ws.cell(row=row, column=c)
        cell.fill, cell.font, cell.border = NAVY_FILL, Font(bold=True, color=WHITE), THIN
        cell.alignment = Alignment(horizontal="center")


def write_table(ws, title, table: pd.DataFrame, start_row=1):
    ws.cell(row=start_row, column=1, value=title).font = Font(bold=True, size=13, color=NAVY)
    if table.empty:
        ws.cell(row=start_row + 1, column=1, value="(column not found in input)"); return start_row + 2
    for j, col in enumerate(table.columns, 1):
        ws.cell(row=start_row + 1, column=j, value=str(col))
    style_header(ws, start_row + 1, len(table.columns))
    for i, (_, r) in enumerate(table.iterrows(), start_row + 2):
        for j, col in enumerate(table.columns, 1):
            cell = ws.cell(row=i, column=j, value=r[col]); cell.border = THIN
            if col in ("Revenue",): cell.number_format = MONEY
            elif col in ("Orders", "Units"): cell.number_format = NUM
            if i % 2 == 0: cell.fill = LIGHT_FILL
    # conditional colour scale on Revenue
    if "Revenue" in table.columns and len(table):
        col = get_column_letter(list(table.columns).index("Revenue") + 1)
        ws.conditional_formatting.add(f"{col}{start_row+2}:{col}{start_row+1+len(table)}",
            ColorScaleRule(start_type="min", start_color="FCE4E4", end_type="max", end_color="63BE7B"))
    for j, col in enumerate(table.columns, 1):
        ws.column_dimensions[get_column_letter(j)].width = max(14, len(str(col)) + 3)
    return start_row + len(table) + 4


def build_report(df: pd.DataFrame, data: dict, out: Path):
    wb = Workbook()

    # --- Dashboard ---
    ws = wb.active; ws.title = "Dashboard"; ws.sheet_properties.tabColor = NAVY
    ws["A1"] = "📊  SALES REPORT — DASHBOARD"; ws["A1"].font = Font(bold=True, size=16, color=NAVY)
    ws["A2"] = "Auto-generated by excel_automation/automate.py"; ws["A2"].font = Font(italic=True, color="808080")
    r = 4
    for name, (value, fmt, icon) in data["kpis"].items():
        ws.cell(row=r, column=1, value=f"{icon}  {name}").font = Font(bold=True, color=WHITE)
        ws.cell(row=r, column=1).fill = TEAL_FILL
        c = ws.cell(row=r, column=2, value=value); c.font = Font(bold=True, size=12); c.border = THIN
        if fmt: c.number_format = fmt
        ws.column_dimensions["A"].width, ws.column_dimensions["B"].width = 24, 42
        r += 1

    # temp data on Dashboard (hidden cols) to feed charts
    def chart_data(table, label_col, value_col="Revenue"):
        if table.empty: return None
        c0 = 8  # col H
        ws.cell(row=3, column=c0, value=label_col); ws.cell(row=3, column=c0 + 1, value=value_col)
        for i, (_, row) in enumerate(table.iterrows(), 4):
            ws.cell(row=i, column=c0, value=row[label_col]); ws.cell(row=i, column=c0 + 1, value=row[value_col])
        return c0, 3, 3 + len(table)

    if (loc := chart_data(data["by_month"], "Month")):
        ch = LineChart(); ch.title = "Monthly Revenue Trend"; ch.style = 10
        ch.add_data(Reference(ws, min_col=loc[0] + 1, min_row=loc[1], max_row=loc[2]), titles_from_data=True)
        ch.set_categories(Reference(ws, min_col=loc[0], min_row=loc[1] + 1, max_row=loc[2]))
        ch.y_axis.numFmt = MONEY; ws.add_chart(ch, f"A{r + 1}")
    # reset helper col for category chart below the monthly block
    cat = data["by_category"]
    if not cat.empty:
        c0, top = 11, 3  # col K
        ws.cell(row=top, column=c0, value="Category"); ws.cell(row=top, column=c0 + 1, value="Revenue")
        for i, (_, row) in enumerate(cat.iterrows(), top + 1):
            ws.cell(row=i, column=c0, value=row["Category"]); ws.cell(row=i, column=c0 + 1, value=row["Revenue"])
        ch = BarChart(); ch.type = "col"; ch.title = "Revenue by Category"; ch.style = 10
        ch.add_data(Reference(ws, min_col=c0 + 1, min_row=top, max_row=top + len(cat)), titles_from_data=True)
        ch.set_categories(Reference(ws, min_col=c0, min_row=top + 1, max_row=top + len(cat)))
        ws.add_chart(ch, f"H{r + 1}")
    for col in ("H", "I", "K", "L"): ws.column_dimensions[col].hidden = True

    # --- Detail sheets ---
    for title, key, heading in [
            ("Summary_by_Month", "by_month", "Revenue by Month"),
            ("By_Category", "by_category", "Revenue by Category"),
            ("By_Region", "by_region", "Revenue by Region")]:
        s = wb.create_sheet(title); s.sheet_properties.tabColor = TEAL
        write_table(s, heading, data[key])
    s = wb.create_sheet("Top_Products"); s.sheet_properties.tabColor = TEAL
    end = write_table(s, "🏆 Top 10 Products", data["by_product"])
    write_table(s, "🏆 Sales by Salesperson", data["by_salesperson"], start_row=end)
    s = wb.create_sheet("Clean_Data"); s.sheet_properties.tabColor = "70AD47"
    write_table(s, "Cleaned Input Data", df.assign(
        OrderDate=df["OrderDate"].dt.strftime("%Y-%m-%d") if "OrderDate" in df else df.get("OrderDate")))

    for s in wb.worksheets:
        s.freeze_panes = "A3"; s.sheet_view.showGridLines = False
    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)
    print(f"✅ Report saved: {out}")


def main():
    p = argparse.ArgumentParser(description="Build a formatted Excel sales report.")
    p.add_argument("--input", type=Path, default=HERE / "data" / "sample_sales.xlsx")
    p.add_argument("--output", type=Path, default=HERE / "output" / "sales_report.xlsx")
    a = p.parse_args()
    if not a.input.exists():
        raise SystemExit(f"Input not found: {a.input}\n"
                         f"Tip: run  python3 generate_sample_data.py  first, or pass --input <your file>")
    build_report(*(lambda df: (df, analyse(df)))(load_and_clean(a.input)), a.output)


if __name__ == "__main__":
    main()
