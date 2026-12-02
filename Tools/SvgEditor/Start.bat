@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or later is required. Please install Node.js from https://nodejs.org/
  pause
  exit /b 1
)
echo Opening ForTheGold SVG Editor at http://127.0.0.1:4173
echo Keep this window open while editing.
start "" "http://127.0.0.1:4173"
node server.mjs
pause
