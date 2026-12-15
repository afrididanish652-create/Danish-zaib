@echo off
REM ─────────────────────────────────────────────────────────────
REM  ONE-CLICK RUNNER (Windows)
REM  Double-click this file. Or drag-and-drop your .xlsx/.csv
REM  file ONTO this file to make a report from YOUR data.
REM ─────────────────────────────────────────────────────────────
setlocal
cd /d "%~dp0"
title Excel Report Automation

REM Pick Python (py launcher first, then python)
set "PYTHON="
where py >nul 2>nul && set "PYTHON=py -3"
if not defined PYTHON where python >nul 2>nul && set "PYTHON=python"
if not defined PYTHON (
  echo.
  echo  [X] Python was not found on this PC.
  echo      Install it from https://www.python.org/downloads/
  echo      IMPORTANT: tick "Add python.exe to PATH" during install.
  echo.
  pause
  exit /b 1
)
echo Using Python:
%PYTHON% --version

REM Install dependencies only if missing (fast on repeat runs)
%PYTHON% -c "import pandas, openpyxl" >nul 2>nul
if errorlevel 1 (
  echo.
  echo Installing required packages - first run only, please wait...
  %PYTHON% -m pip install -r requirements.txt
  if errorlevel 1 (
    echo.
    echo  [X] Could not install packages. Check your internet and try again.
    pause
    exit /b 1
  )
)

echo.
if not "%~1"=="" (
  echo Using your file: %~1
  %PYTHON% automate.py --input "%~1"
) else (
  if not exist "data\sample_sales.xlsx" (
    echo No sample data found - generating it...
    %PYTHON% generate_sample_data.py
    if errorlevel 1 goto :failed
  )
  %PYTHON% automate.py
)
if errorlevel 1 goto :failed

echo.
echo  ============================================
echo   DONE! Your report is ready:
echo   output\sales_report.xlsx
echo  ============================================
echo.
start "" "output\sales_report.xlsx"
pause
exit /b 0

:failed
echo.
echo  [X] Something went wrong - please read the error message above.
pause
exit /b 1
