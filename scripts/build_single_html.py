#!/usr/bin/env python3
"""
Danish Zaib — single-file HTML builder
======================================
Inlines CSS + data + JS into ONE standalone .html file so you can:
  - double-click it anywhere (no folder, no server, no internet)
  - WhatsApp / email / USB par share karna
  - kisi bhi laptop par kaam karega

Run:  python3 scripts/build_single_html.py
Out:  hr-dashboard-single.html   (self-contained, ~180 KB)
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = (ROOT / "index.html").read_text(encoding="utf-8")

def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")

# 1) inline stylesheet:  <link rel="stylesheet" href="assets/styles.css">  ->  <style>...</style>
css = read("assets/styles.css")
src = re.sub(r'<link rel="stylesheet" href="assets/styles\.css">', lambda m: f"<style>\n{css}\n</style>", src)

# 2) inline scripts: <script src="data/embed.js"></script> etc -> <script>...</script>
def inline_script(m):
    code = read(m.group(1)).replace("</script>", "<\\/script>")
    return f"<script>\n/* ---- {m.group(1)} ---- */\n{code}\n</script>"

src = re.sub(r'<script src="([^"]+)"></script>', inline_script, src)

# 3) footer: single-file note
src = src.replace("scripts/build_embed.py", "scripts/build_single_html.py")

out = ROOT / "hr-dashboard-single.html"
out.write_text(src, encoding="utf-8")
print(f"OK -> {out.name}  ({out.stat().st_size/1024:.0f} KB, single self-contained file)")
