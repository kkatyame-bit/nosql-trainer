@echo off
cd /d "%~dp0"
docker compose up -d --build web
if errorlevel 1 (pause & exit /b 1)
echo http://127.0.0.1:18580/
pause
