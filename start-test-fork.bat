@echo off
rem Runs the TEST FORK (login + example problems, no board, points and money hidden) on http://localhost:3001
rem so it can run next to the real site (port 3000).
rem It uses the folder ..\BJKIT2026-test if that exists; otherwise it gets the "test-fork" branch from GitHub into .\test-fork
setlocal
cd /d "%~dp0"

set "FORK=%~dp0..\BJKIT2026-test"
if not exist "%FORK%\server.js" set "FORK=%~dp0test-fork"
if not exist "%FORK%\server.js" (
  echo Getting the test-fork branch from GitHub...
  git clone --branch test-fork --single-branch https://github.com/CClearus/BJKIT2026.git "%FORK%"
  if errorlevel 1 (
    echo Could not get the test fork. Check that Git is installed and you are online.
    pause
    exit /b 1
  )
)

rem the test fork has no gcc of its own: use this folder's (see setup-gcc.bat), or the one on the PATH
if exist "%~dp0gcc\mingw64\bin\gcc.exe" set "PATH=%~dp0gcc\mingw64\bin;%PATH%"

set PORT=3001
echo Test fork folder: %FORK%
start "" http://localhost:3001
cd /d "%FORK%"
node server.js
pause
