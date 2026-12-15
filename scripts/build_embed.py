#!/usr/bin/env python3
"""
Builds data/embed.js from data/employee_master.csv + meta.json + hr_events.json.
Why: index.html can then be opened by double-click (file://) or served anywhere,
without needing a backend or fetch(). Replace the CSV with your own export and
re-run:  python3 scripts/build_embed.py
"""
import csv, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

rows = list(csv.DictReader(open(DATA / "employee_master.csv", encoding="utf-8-sig")))
columns = list(rows[0].keys()) if rows else []
meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
try:
    events = json.loads((DATA / "hr_events.json").read_text(encoding="utf-8"))
except FileNotFoundError:
    events = {"requisitions": [], "headcount_plan": {}, "training": {}}

payload = {"meta": meta, "events": events, "columns": columns,
           "rows": [[r.get(c, "") for c in columns] for r in rows]}
out = DATA / "embed.js"
out.write_text("window.HR_EMBED = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
print(f"OK -> {out}  ({out.stat().st_size/1024:.0f} KB, {len(rows)} rows x {len(columns)} cols)")
