@echo off
setlocal
cd /d "%~dp0\.."
node audit\run-audit.js
if errorlevel 1 (
  echo.
  echo Dragonfall numeric audit FAILED.
  exit /b 1
)
echo.
echo Dragonfall numeric audit PASSED.
