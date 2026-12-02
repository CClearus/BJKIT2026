@echo off
rem First-time setup on a new Windows PC: installs Node.js (if missing) and the C compiler (into .\gcc).
rem Safe to run again: anything already installed is skipped. Needs internet. Then run start.bat.
setlocal
cd /d "%~dp0"

echo ============ 1 of 2: Node.js ============
where node >nul 2>nul && goto havenode
if exist "%ProgramFiles%\nodejs\node.exe" goto havenode
where winget >nul 2>nul || goto nowinget
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
if errorlevel 1 goto nowinget
echo Node.js installed.
goto gcc
:havenode
echo Node.js is already installed.

:gcc
echo.
echo ============ 2 of 2: GCC compiler ============
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-gcc.ps1"
if errorlevel 1 goto gccfail
echo.
echo Setup finished. Close this window, then double-click start.bat
pause
exit /b 0

:nowinget
echo.
echo Could not install Node.js automatically.
echo Install the LTS version from https://nodejs.org and then run setup.bat again.
pause
exit /b 1

:gccfail
echo.
echo The compiler could not be installed. Check the internet connection and run setup.bat again.
pause
exit /b 1
