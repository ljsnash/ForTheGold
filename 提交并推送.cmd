@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto failed
git -c "core.quotepath=false" status --short --untracked-files=all
echo.
echo 将提交全部修改，包括新增文件和删除的文件。
set "answer="
set /p "answer=是否继续？输入 y 继续，直接回车取消 [y/N]："
if /i not "%answer%"=="y" goto end
set "message="
set /p "message=请输入提交说明（直接回车使用 Update project）："
if not defined message set "message=Update project"
git -c "core.quotepath=false" add --all
if errorlevel 1 goto failed
git -c "core.quotepath=false" diff --cached --quiet
if errorlevel 1 (
    git -c "core.quotepath=false" commit -m "%message%"
    if errorlevel 1 goto failed
)
git -c "core.quotepath=false" rev-parse --verify HEAD >nul 2>nul
if errorlevel 1 goto failed
git -c "core.quotepath=false" push -u origin HEAD
if errorlevel 1 goto failed
echo.
echo 提交并推送完成。
goto end
:failed
echo.
echo 操作失败，请查看上方 Git 错误信息。
echo 如果推送失败，本地提交仍然保留；脚本不会强制推送。
:end
pause
endlocal
