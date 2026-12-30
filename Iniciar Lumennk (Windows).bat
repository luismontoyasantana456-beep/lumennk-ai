@echo off
chcp 65001 >nul
title Lumennk
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 goto nonode
if not exist node_modules\express (
  echo Preparando Lumennk por primera vez. Tarda cerca de un minuto...
  call npm ci --omit=dev --no-audit --no-fund
  if errorlevel 1 goto fallo
)
node --disable-warning=ExperimentalWarning server/index.js --open
pause
exit /b
:nonode
echo Lumennk necesita Node.js 22.13 o posterior.
echo Se abrira la pagina de descarga: instala la version LTS y vuelve a abrir este archivo.
start "" https://nodejs.org/es/download
pause
exit /b 1
:fallo
echo No se pudo completar la instalacion. Revisa tu conexion a internet e intentalo otra vez.
pause
exit /b 1
