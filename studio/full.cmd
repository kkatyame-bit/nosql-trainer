@echo off
cd /d "%~dp0"
docker compose --profile full up -d --build
if errorlevel 1 (pause & exit /b 1)
echo http://127.0.0.1:18580/
echo http://127.0.0.1:18580/integrations/meeting.html
echo http://127.0.0.1:18580/brokers/producer.html
echo http://127.0.0.1:18580/design/workshop.html
echo http://127.0.0.1:18581/
pause
