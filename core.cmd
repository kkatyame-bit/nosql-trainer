@echo off
cd /d "%~dp0"
set "CORE_ONLY=1"
docker compose up -d --build mongo redis neo cass desk
if errorlevel 1 goto failed
start "" "http://127.0.0.1:18480/index.html"
exit /b
:failed
echo Docker Desktop must be running in Linux container mode. See START.html.
pause
exit /b 1
