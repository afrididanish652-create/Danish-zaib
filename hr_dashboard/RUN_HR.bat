@echo off
REM ONE-CLICK HR DASHBOARD (Windows) - double-click this file
setlocal
cd /d "%~dp0"
title HR Dashboard
set "PYTHON="
where py >nul 2>nul && set "PYTHON=py -3"
if not defined PYTHON where python >nul 2>nul && set "PYTHON=python"
if not defined PYTHON (
  echo [X] Python not found. Install from https://www.python.org/downloads/
  echo     Tick "Add python.exe to PATH" during install.
  pause
  exit /b 1
)
%PYTHON% -c "import pandas, openpyxl" >nul 2>nul
if errorlevel 1 (
  echo Installing required packages - first run only...
  %PYTHON% -m pip install pandas openpyxl
  if errorlevel 1 ( echo [X] Install failed. & pause & exit /b 1 )
)
if not "%~1"=="" ( %PYTHON% make_hr_dashboard.py --input "%~1" ) else ( %PYTHON% make_hr_dashboard.py )
if errorlevel 1 ( echo [X] Something went wrong - see error above. & pause & exit /b 1 )
echo.
echo DONE! Opening your HR dashboards...
start "" "output\HR_Dashboard.html"
start "" "output\HR_Dashboard.xlsx"
pause
