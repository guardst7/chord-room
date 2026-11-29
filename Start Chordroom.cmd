@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 20 or newer from https://nodejs.org then try again.
 pause
 exit /b 1
)
echo Chordroom runs at http://127.0.0.1:4173
echo Open that address in Chrome or Edge. Close this window to stop the server.
node server.mjs
pause
