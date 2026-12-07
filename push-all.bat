@echo off
rem Sends this PC's work to GitHub: this project and the test fork (..\BJKIT2026-test or .\test-fork).
rem   push-all.bat            commit message = "Update <date time>"
rem   push-all.bat "my text"  your own commit message
rem For each folder: commit everything, pull what other PCs pushed, then push.
rem In the test fork, data\students.json (real names) is never committed.
rem Use pull-all.bat on the other PC to get it.
setlocal
cd /d "%~dp0"
set "MSG=%~1"
if "%MSG%"=="" set "MSG=Update %DATE% %TIME:~0,5%"

where git >nul 2>nul || (echo Git was not found. Install Git first. & pause & exit /b 1)

echo ============ Main project ============
call :push "%~dp0." main
for %%D in ("%~dp0..\BJKIT2026-test" "%~dp0test-fork") do if exist "%%~fD\.git" (
  echo.
  echo ============ Test fork: %%~fD ============
  call :push "%%~fD" fork
)
echo.
echo Done.
if not defined NOPAUSE pause
exit /b 0

:push
set "D=%~1"
call "%~dp0pull-all.bat" :unlock "%D%"
git -C "%D%" add -A
if "%~2"=="fork" git -C "%D%" reset -q -- data/students.json
git -C "%D%" diff --cached --quiet || git -C "%D%" commit -q -m "%MSG%"
git -C "%D%" pull --rebase --autostash
if errorlevel 1 (echo !!! Pull failed in %D%: fix the conflict, then run this again. Nothing was pushed. & goto :eof)
git -C "%D%" push
if errorlevel 1 echo !!! Push failed in %D%.
goto :eof
