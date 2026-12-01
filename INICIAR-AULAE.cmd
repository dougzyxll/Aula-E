@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>24||a===24&&b>=10?0:1)"
if errorlevel 1 goto nonode
start "" /b powershell -NoProfile -Command "for($i=0; $i -lt 20; $i++){try{if((Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 'http://localhost:3000/health').StatusCode -eq 200){Start-Process 'http://localhost:3000'; break}}catch{};Start-Sleep -Seconds 1}"
node --env-file-if-exists=.env server.js
pause
exit /b
:nonode
echo Instale o Node.js 24.10 ou superior em https://nodejs.org/ e abra este arquivo novamente.
pause
