@echo off
rem Use the fast graphics card for the browsers (see setup-gpu.ps1). Options: check, undo
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-gpu.ps1" %1
pause
