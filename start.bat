@echo off
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul && goto run
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" goto run
echo Node.js is not installed. Run setup.bat first.
pause
exit /b 1
:run
start "" http://localhost:3000
"%NODE%" server.js
pause
