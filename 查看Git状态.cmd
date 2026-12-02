@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
git -c "core.quotepath=false" status
echo.
git -c "core.quotepath=false" remote -v
echo.
git -c "core.quotepath=false" rev-parse --verify HEAD >nul 2>nul
if errorlevel 1 (
    echo 当前还没有提交记录。
) else (
    git -c "core.quotepath=false" log -5 --oneline
)
pause
endlocal
