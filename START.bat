@echo off
title BIG DREAM - Student Management System
cd /d "%~dp0"

rem Already running? Then only open the site in the browser.
netstat -ano | findstr /C:":5173 " | findstr /C:"LISTENING" >nul
if not errorlevel 1 goto running

rem The first time only: gets the parts of the project. This needs internet.
if not exist "node_modules\vite\package.json" (
  echo Preparing the project, please wait...
  call npm.cmd install --no-audit --no-fund
)
echo.
echo Starting. Keep this window open while you work. Close it to stop.
call npm.cmd run dev -- --open
pause
exit /b

:running
start "" "http://localhost:5173/"
exit /b
