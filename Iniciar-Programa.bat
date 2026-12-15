@echo off
cd /d "%~dp0"
start "CAPEX-APP-SERVER" cmd /k "npx next start -p 3000 -H 0.0.0.0"
timeout /t 5 /nobreak >nul
start http://localhost:3000
