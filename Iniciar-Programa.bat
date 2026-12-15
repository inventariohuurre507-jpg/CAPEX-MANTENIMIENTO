@echo off
cd /d "%~dp0"
set PUERTO=3000

rem Si ya esta corriendo, solo abrir el navegador
netstat -ano | findstr /R /C:":%PUERTO% .*LISTENING" >nul
if %errorlevel%==0 (
  echo CAPEX ya esta corriendo en el puerto %PUERTO%.
  start http://localhost:%PUERTO%
  exit /b 0
)

if not exist ".env" (
  echo ERROR: falta el archivo .env con DATABASE_URL.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Instalando dependencias...
  call npm install || goto error
  call npx prisma generate || goto error
)

if not exist ".next\BUILD_ID" (
  echo Compilando la aplicacion...
  call npm run build || goto error
)

echo Iniciando CAPEX en el puerto %PUERTO%...
start "CAPEX-APP-SERVER" cmd /k "npx next start -p %PUERTO% -H 0.0.0.0"

rem Esperar hasta 60 segundos a que el servidor responda
set /a intentos=0
:esperar
timeout /t 2 /nobreak >nul
netstat -ano | findstr /R /C:":%PUERTO% .*LISTENING" >nul
if %errorlevel%==0 goto listo
set /a intentos+=1
if %intentos% lss 30 goto esperar
echo ERROR: el servidor no arranco. Revisa la ventana CAPEX-APP-SERVER.
pause
exit /b 1

:listo
echo CAPEX listo en http://localhost:%PUERTO%
start http://localhost:%PUERTO%
exit /b 0

:error
echo ERROR: fallo la preparacion de la aplicacion.
pause
exit /b 1
