@echo off
cd /d "%~dp0"
taskkill /FI "WINDOWTITLE eq CAPEX-APP-SERVER*" /T /F
call npm install
call npx prisma generate
call npx prisma migrate deploy
call npm run build
echo Programa actualizado. Ejecuta Iniciar-Programa.bat para arrancarlo.
pause
