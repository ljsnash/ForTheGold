@echo off
setlocal
chcp 65001 >nul
echo This replaces GLB.manifest.json with hashes of your current local GLB files.
echo Only generate a new baseline after reviewing your resource changes.
set "answer="
set /p "answer=Continue? [y/N]: "
if /i not "%answer%"=="y" exit /b 0
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\GLBIntegrity\GLBIntegrity.ps1" -Action Generate -RepositoryRoot "%~dp0."
set "result=%errorlevel%"
echo.
pause
exit /b %result%
