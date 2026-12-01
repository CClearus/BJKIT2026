@echo off
rem Pushes BOTH repos to GitHub: this project (main) and the test fork (..\BJKIT2026-test, branch test-fork).
rem Usage: push-all.bat            (commit message = "Update <date time>")
rem        push-all.bat "my text"  (your own commit message)
rem Anything not yet committed is committed first. In the test fork, data\students.json (real names) is NOT committed.
setlocal
set "MSG=%~1"
if "%MSG%"=="" set "MSG=Update %DATE% %TIME:~0,5%"

echo ============ Main project ============
cd /d "%~dp0"
git add -A
git diff --cached --quiet || git commit -m "%MSG%"
git push
echo.

echo ============ Test fork ============
set "FORK=%~dp0..\BJKIT2026-test"
if not exist "%FORK%\.git" (
  echo Test fork folder not found: %FORK%
) else (
  cd /d "%FORK%"
  git add -A
  git reset -q -- data/students.json
  git diff --cached --quiet || git commit -m "%MSG%"
  git push
)
echo.
echo Done.
if not defined NOPAUSE pause
