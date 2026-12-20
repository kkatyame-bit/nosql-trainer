@echo off
setlocal
cd /d "%~dp0"
echo Student PC only - run start.cmd first and wait for all eight databases.
echo Local clients can change the demo data. Do not share ports.
docker network inspect clubnosql8_private >nul 2>nul
if errorlevel 1 goto failed
curl.exe --noproxy "*" --fail --silent --max-time 5 http://127.0.0.1:18480/status >nul
if errorlevel 1 goto failed
docker compose -f panels.yaml up -d
if errorlevel 1 goto failed
docker compose -f clients.yaml up -d client-mongo client-neo client-cass client-vectors
if errorlevel 1 goto failed
echo The four direct connections expire after two hours. Dashboards may take a minute.
start "" "%~dp0clients.html"
exit /b 0
:failed
echo Check Docker Desktop, start.cmd, readiness 8/8 and available ports.
echo If any panel has started, use panels-stop.cmd before retrying.
pause
exit /b 1
