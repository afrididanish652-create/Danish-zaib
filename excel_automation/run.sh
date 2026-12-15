#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  ONE-CLICK RUNNER (macOS / Linux)
#  Double-click RUN_ME.command (macOS) or run:  ./run.sh
#  Optional: drag/pass your own file:  ./run.sh my_data.xlsx
# ─────────────────────────────────────────────────────────────
cd "$(dirname "$0")" || exit 1

# Pick Python
if command -v python3 >/dev/null 2>&1; then PYTHON=python3;
elif command -v python >/dev/null 2>&1; then PYTHON=python;
else echo "❌ Python not found. Install it from https://www.python.org/downloads/"; exit 1; fi
echo "🐍 Using $($PYTHON --version 2>&1)"

# Install dependencies only if missing (fast on repeat runs)
if ! $PYTHON -c "import pandas, openpyxl" >/dev/null 2>&1; then
  echo "📦 Installing required packages (first run only)..."
  $PYTHON -m pip install -r requirements.txt || \
  $PYTHON -m pip install --break-system-packages -r requirements.txt || \
  $PYTHON -m pip install --user -r requirements.txt || \
  { echo "❌ Could not install packages. Run manually: $PYTHON -m pip install -r requirements.txt"; exit 1; }
fi

# Input: file passed/dropped on the script, else the sample data
if [ -n "$1" ]; then
  echo "📂 Using your file: $1"
  $PYTHON automate.py --input "$1" || { echo "❌ Failed — see error above."; exit 1; }
else
  if [ ! -f "data/sample_sales.xlsx" ]; then
    echo "📝 No sample data found — generating it..."
    $PYTHON generate_sample_data.py || exit 1
  fi
  $PYTHON automate.py || { echo "❌ Failed — see error above."; exit 1; }
fi

echo ""
echo "✅ DONE! Your report is ready:  output/sales_report.xlsx"

# Open the report automatically (best effort)
REPORT="output/sales_report.xlsx"
if [ "$(uname)" = "Darwin" ]; then open "$REPORT" 2>/dev/null || true;
elif command -v xdg-open >/dev/null 2>&1 && [ -n "$DISPLAY" ]; then xdg-open "$REPORT" 2>/dev/null || true; fi

# Keep the window open when double-clicked from a terminal
if [ -t 0 ]; then printf "\nPress ENTER to close..."; read -r _; fi
