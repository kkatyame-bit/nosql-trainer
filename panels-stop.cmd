@echo off
setlocal
cd /d "%~dp0"
docker compose -f panels.yaml stop
if errorlevel 1 goto failed
docker compose -f clients.yaml stop client-mongo client-neo client-cass client-vectors
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check Docker Desktop and run panels-stop.cmd again.
pause
exit /b 1
