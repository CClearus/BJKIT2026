@echo off
rem Uploads the website (code, public/ with the Unity web board, missions) to https://cboyfrontier.site.
rem The online progress and edits stay: the server keeps its own data folder. Test accounts only (PASSWORDS.txt).
rem The Unity board is uploaded as last built (Unity: Tools, Board, Build Web): build before running this.
setlocal
cd /d "%~dp0"
where hostinger >nul 2>&1
if errorlevel 1 goto nocli
node deploy\hostinger-stage.js
if errorlevel 1 goto failed
call hostinger up "..\BJKIT2026-backups\camp-app" --domain cboyfrontier.site --type nodejs --app-type other --entry-file server.js --node-version 22 --yes
if errorlevel 1 goto failed
echo Done: https://cboyfrontier.site
goto end
:nocli
echo The Hostinger command line tool is not installed. Once, in PowerShell:
echo     irm https://github.com/hostinger/api-cli/releases/latest/download/install.ps1 ^| iex
echo then open a new window, run:  hostinger auth login
echo and start this file again.
goto end
:failed
echo Upload failed, see the messages above.
:end
pause
