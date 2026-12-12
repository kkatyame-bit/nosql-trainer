@echo off
cd /d "%~dp0"
docker compose --profile full stop
if errorlevel 1 (pause & exit /b 1)

pause
