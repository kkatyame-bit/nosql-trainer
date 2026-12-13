@echo off
cd /d "%~dp0"
set "CORE_ONLY=0"
docker compose up -d --build
if errorlevel 1 goto failed
set "LAB_PAGE=#mongo"
if /i "%~1"=="explorer" set "LAB_PAGE=explorer.html"
echo Opening the lab at http://127.0.0.1:18480/%LAB_PAGE%
where curl.exe >nul 2>nul
if not errorlevel 1 curl.exe --noproxy "*" --silent --fail --max-time 2 --retry 8 --retry-connrefused --retry-delay 1 "http://127.0.0.1:18480/status" >nul
start "" "http://127.0.0.1:18480/%LAB_PAGE%"
exit /b
:failed
echo Docker Desktop must be running in Linux container mode. See START.html.
pause
exit /b 1
