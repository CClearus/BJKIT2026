@echo off
cd /d "%~dp0"
rem gcc: this folder's, or the main project's (..\BJKIT2026\gcc), or the one on the PATH
if exist "%~dp0gcc\mingw64\bin\gcc.exe" set "PATH=%~dp0gcc\mingw64\bin;%PATH%"
if exist "%~dp0..\BJKIT2026\gcc\mingw64\bin\gcc.exe" set "PATH=%~dp0..\BJKIT2026\gcc\mingw64\bin;%PATH%"
start "" http://localhost:3000
node server.js
pause
