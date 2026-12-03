@echo off
setlocal
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\GLBIntegrity\GLBIntegrity.ps1" -Action Check -RepositoryRoot "%~dp0."
set "result=%errorlevel%"
echo.
pause
exit /b %result%
