@echo off
cd /d "%~dp0"
if exist panels.yaml docker compose -f panels.yaml stop
docker compose -f clients.yaml --profile "*" stop
docker compose stop
if errorlevel 1 pause
