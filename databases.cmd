@echo off
setlocal
cd /d "%~dp0"
curl.exe --noproxy "*" --silent --fail --max-time 3 "http://127.0.0.1:18480/explorer.html" >nul 2>nul
if errorlevel 1 goto launch
curl.exe --noproxy "*" --silent --fail --max-time 3 "http://127.0.0.1:18480/status" 2>nul | findstr /C:"off" >nul
if not errorlevel 1 goto launch
start "" "http://127.0.0.1:18480/explorer.html"
exit /b 0
:launch
call start.cmd explorer
exit /b %errorlevel%
