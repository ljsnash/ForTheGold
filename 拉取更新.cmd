@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto failed
set "dirty="
for /f "delims=" %%L in ('git -c "core.quotepath=false" status --porcelain --untracked-files^=normal') do set "dirty=1"
if defined dirty goto dirty
git -c "core.quotepath=false" fetch origin
if errorlevel 1 goto failed
git -c "core.quotepath=false" rev-parse --verify HEAD >nul 2>nul
if errorlevel 1 goto firstpull
git -c "core.quotepath=false" rev-parse --abbrev-ref --symbolic-full-name "@{u}" >nul 2>nul
if errorlevel 1 goto noupstream
git -c "core.quotepath=false" pull --ff-only
if errorlevel 1 goto failed
goto success
:noupstream
set "branch="
for /f "delims=" %%B in ('git -c "core.quotepath=false" branch --show-current') do set "branch=%%B"
if not defined branch goto failed
git -c "core.quotepath=false" pull --ff-only origin "%branch%"
if errorlevel 1 goto failed
goto success
:firstpull
git -c "core.quotepath=false" remote set-head origin -a
if errorlevel 1 goto failed
set "remotehead="
for /f "delims=" %%B in ('git -c "core.quotepath=false" symbolic-ref --short refs/remotes/origin/HEAD') do set "remotehead=%%B"
if not defined remotehead goto failed
git -c "core.quotepath=false" checkout -b "%remotehead:origin/=%" --track "%remotehead%"
if errorlevel 1 goto failed
:success
echo.
echo 拉取更新完成。
goto end
:failed
echo.
echo 拉取失败，请查看上方 Git 错误信息。
goto end
:dirty
echo 检测到本地修改，本次尚未拉取。
git -c "core.quotepath=false" status --short --untracked-files=all
echo 请先运行 提交并推送.cmd 保存修改，然后重新运行本脚本。
goto end
:end
pause
endlocal
