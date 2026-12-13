@echo off
setlocal
cd /d "%~dp0"
echo Extra local client access for up to 2 hours - training data only.
echo 1 MongoDB       2 Redis       3 Neo4j       4 Cassandra
echo 5 Qdrant        6 OpenSearch  7 ClickHouse  8 PostgreSQL
echo 0 Stop all extra connections
choice /C 123456780 /N /M "Choose 1-8 or 0: "
set "N=%errorlevel%"
if "%N%"=="9" goto close
set "DB="
if "%N%"=="1" set "DB=mongo"
if "%N%"=="2" set "DB=redis"
if "%N%"=="3" set "DB=neo"
if "%N%"=="4" set "DB=cass"
if "%N%"=="5" set "DB=vectors"
if "%N%"=="6" set "DB=search"
if "%N%"=="7" set "DB=analytics"
if "%N%"=="8" set "DB=pg"
if not defined DB exit /b 1
docker compose -f clients.yaml up -d client-%DB%
if errorlevel 1 goto failed
start "" "http://127.0.0.1:18480/explorer.html#%DB%/client"
exit /b 0
:close
docker compose -f clients.yaml --profile "*" stop
if errorlevel 1 goto failed
exit /b 0
:failed
echo Start Docker Desktop and databases.cmd first. If a port is busy, use the built-in viewer.
pause
exit /b 1
