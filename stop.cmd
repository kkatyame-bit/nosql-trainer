@echo off
cd /d "%~dp0"
docker compose -f clients.yaml --profile "*" stop
docker compose stop
if errorlevel 1 pause
