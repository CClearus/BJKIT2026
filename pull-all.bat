@echo off
rem Gets the newest work from GitHub: this project and the test fork (..\BJKIT2026-test or .\test-fork).
rem Your own unsaved changes are kept (put aside during the pull, then put back).
rem After pulling, restart the server (start.bat): it reads problems only when it starts.
setlocal
if "%~1"==":unlock" goto :unlock_only
cd /d "%~dp0"

where git >nul 2>nul || (echo Git was not found. Install Git first. & pause & exit /b 1)

echo ============ Main project ============
call :pull "%~dp0."
for %%D in ("%~dp0..\BJKIT2026-test" "%~dp0test-fork") do if exist "%%~fD\.git" (
  echo.
  echo ============ Test fork: %%~fD ============
  call :pull "%%~fD"
)
echo.
echo Done. Restart the server (close it, run start.bat) to load new or changed problems.
if not defined NOPAUSE pause
exit /b 0

:pull
call :unlock "%~1"
git -C "%~1" pull --rebase --autostash
if errorlevel 1 echo !!! Pull failed in %~1: fix the conflict, then run this again.
goto :eof

rem push-all.bat calls "pull-all.bat :unlock <folder>" to use the lock check below
:unlock_only
call :unlock "%~2"
exit /b 0

rem A git that crashed or was closed mid-way leaves .git\index.lock behind, and then every commit fails.
rem Remove it only when no git program is running.
:unlock
if not exist "%~1\.git\index.lock" goto :eof
tasklist /fi "imagename eq git.exe" 2>nul | find /i "git.exe" >nul
if errorlevel 1 (
  del /f /q "%~1\.git\index.lock"
  echo Removed a leftover git lock file in %~1
) else (
  echo Git is still running somewhere ^(VS Code, GitHub Desktop^). Close it if this fails.
)
goto :eof
