@echo off
setlocal
cd /d "%~dp0"
echo Local demo only. Never expose this lab to a public network.
docker compose -f compose.yaml up -d
if errorlevel 1 goto failed
echo Waiting for Kibana. First launch may take several minutes.
curl.exe --noproxy "*" --fail --silent --output NUL --connect-timeout 2 --max-time 8 --retry 55 --retry-connrefused --retry-delay 4 http://127.0.0.1:15602/api/status
if errorlevel 1 goto failed
echo Waiting for the eight training events...
for /L %%i in (1,1,55) do (
  docker compose -f compose.yaml exec -T elasticsearch curl -fsS http://localhost:9200/club8-logs/_count 2>NUL | findstr /R "count.:8," >NUL
  if not errorlevel 1 goto view
  timeout /t 3 /nobreak >NUL
)
goto failed
:view
set "K=http://127.0.0.1:15602/api/data_views"
curl.exe --noproxy "*" -fs -o NUL "%K%/data_view/club8-logs-view"
if not errorlevel 1 goto launch
curl.exe --noproxy "*" -fsS -o NUL -H "kbn-xsrf: club8" -H "Content-Type: application/json" --data-binary "@view.json" "%K%/data_view"
if errorlevel 1 goto manual
curl.exe --noproxy "*" -fsS -o NUL -H "kbn-xsrf: club8" -H "Content-Type: application/json" --data-binary "@default.json" "%K%/default"
if errorlevel 1 goto manual
goto launch
:manual
echo Please select or create Club8 Logs manually. See clients.html, Kibana.
:launch
start "" "http://127.0.0.1:15602/app/discover"
exit /b 0
:failed
echo Docker Desktop must be running in Linux mode. Check images and memory.
docker compose -f compose.yaml ps -a
pause
exit /b 1
