@echo off
rem Pull and push everything: this project (current branch), every other branch (e.g. test-fork),
rem and the test-fork folder if it is on this PC (..\BJKIT2026-test or .\test-fork).
rem   sync-all.bat          sync for real
rem   sync-all.bat dry      only show what it would do
setlocal enabledelayedexpansion
cd /d "%~dp0"
title BJKIT sync
set "DRY="
if /i "%~1"=="dry" set "DRY=1"

where git >nul 2>nul
if errorlevel 1 (
  echo Git was not found. Install Git first.
  pause
  exit /b 1
)

echo.
echo ===== 1/3  This project: %CD%
call :sync_current "%CD%"

echo.
echo ===== 2/3  Other branches in this project
call :other_branches

echo.
echo ===== 3/3  Test fork folder
set "FOUND="
for %%D in ("%~dp0..\BJKIT2026-test" "%~dp0test-fork") do (
  if exist "%%~fD\.git" (
    set "FOUND=1"
    call :sync_current "%%~fD"
  )
)
if not defined FOUND echo (no separate test fork folder on this PC, skipped)

echo.
if defined DRY (echo Dry run finished, nothing was changed.) else (echo All done.)
pause
exit /b 0


rem ---------------------------------------------------------------------------
rem :sync_current <folder>   commit what changed, pull (rebase), push
:sync_current
set "D=%~1"
set "BR="
for /f "delims=" %%B in ('git -C "%D%" rev-parse --abbrev-ref HEAD') do set "BR=%%B"
echo --- %D%   [branch: !BR!]

set "DIRTY="
for /f "delims=" %%A in ('git -C "%D%" status --porcelain') do set "DIRTY=1"
if defined DIRTY (
  echo Changed files found.
  set "MSG="
  set /p "MSG=Commit message (Enter = automatic): "
  if "!MSG!"=="" set "MSG=Sync %DATE% %TIME%"
  if defined DRY (
    echo [dry] git add -A ^&^& git commit -m "!MSG!"
  ) else (
    git -C "%D%" add -A
    git -C "%D%" commit -m "!MSG!"
  )
) else (
  echo Nothing new to commit.
)

if defined DRY (
  echo [dry] git pull --rebase --autostash origin !BR!
  echo [dry] git push -u origin !BR!
  goto :eof
)
git -C "%D%" pull --rebase --autostash origin !BR!
if errorlevel 1 (
  echo.
  echo !!! Pull failed in %D%  [!BR!]. Fix the conflict, then run this again. Skipping push.
  goto :eof
)
git -C "%D%" push -u origin !BR!
if errorlevel 1 echo !!! Push failed in %D%  [!BR!].
goto :eof


rem ---------------------------------------------------------------------------
rem :other_branches   every branch except the checked-out one, without switching to it
:other_branches
set "CUR="
for /f "delims=" %%B in ('git rev-parse --abbrev-ref HEAD') do set "CUR=%%B"
if defined DRY (echo [dry] git fetch origin --prune) else (git fetch origin --prune)

rem branches that exist only on GitHub get a local copy (not checked out)
for /f "usebackq delims=" %%R in (`git for-each-ref --format^="%%(refname:short)" refs/remotes/origin/`) do (
  set "N=%%R"
  set "N=!N:origin/=!"
  if /i not "!N!"=="HEAD" if /i not "!N!"=="origin" (
    git show-ref --verify --quiet "refs/heads/!N!"
    if errorlevel 1 (
      echo New branch from GitHub: !N!
      if defined DRY (echo [dry] git branch --track !N! origin/!N!) else (git branch --track "!N!" "origin/!N!")
    )
  )
)

for /f "usebackq delims=" %%B in (`git for-each-ref --format^="%%(refname:short)" refs/heads/`) do (
  if /i not "%%B"=="!CUR!" (
    echo --- branch %%B
    if defined DRY (
      echo [dry] git fetch origin %%B:%%B   ^(pull, fast-forward only^)
      echo [dry] git push origin %%B
    ) else (
      git fetch origin "%%B:%%B"
      if errorlevel 1 echo     could not fast-forward %%B: it has changes on both sides. Switch to it and merge or rebase by hand.
      git push -u origin "%%B"
      if errorlevel 1 echo     could not push %%B
    )
  )
)
goto :eof
