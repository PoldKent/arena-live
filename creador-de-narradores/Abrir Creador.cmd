@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js. Bajalo de https://nodejs.org y vuelve a abrir este archivo. & pause & exit /b 1)
if not exist node_modules\sherpa-onnx-node (
  echo Preparando el creador, solo la primera vez...
  call npm.cmd install --omit=dev --no-audit --no-fund || (pause & exit /b 1)
)
node preparar-motor.mjs || (pause & exit /b 1)
node servidor.mjs --abrir
pause
