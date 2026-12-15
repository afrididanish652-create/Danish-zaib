#!/usr/bin/env bash
# ONE-CLICK HR DASHBOARD (macOS/Linux):  ./run_hr.sh  [your_employees.xlsx]
cd "$(dirname "$0")" || exit 1
PYTHON=$(command -v python3 || command -v python) || { echo "❌ Python not found: https://www.python.org/downloads/"; exit 1; }
$PYTHON -c "import pandas, openpyxl" 2>/dev/null || { echo "📦 Installing packages (first run only)..."; $PYTHON -m pip install pandas openpyxl || $PYTHON -m pip install --break-system-packages pandas openpyxl; }
if [ -n "$1" ]; then $PYTHON make_hr_dashboard.py --input "$1"; else $PYTHON make_hr_dashboard.py; fi || { echo "❌ Failed — see error above."; exit 1; }
echo ""; echo "✅ DONE!  output/HR_Dashboard.xlsx  +  output/HR_Dashboard.html"
if [ "$(uname)" = "Darwin" ]; then open output/HR_Dashboard.html 2>/dev/null || true;
elif command -v xdg-open >/dev/null && [ -n "$DISPLAY" ]; then xdg-open output/HR_Dashboard.html 2>/dev/null || true; fi
if [ -t 0 ]; then printf "\nPress ENTER to close..."; read -r _; fi
