@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto failed
call :checkoperation
if errorlevel 1 goto unfinished
set "branch="
for /f "delims=" %%B in ('git branch --show-current') do set "branch=%%B"
if not defined branch goto detached
git -c "core.quotepath=false" status --short --untracked-files=all
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcABlzQY6ROaFHokO5POWUM/wVT7GKwZZ5Yh2X2ToxUIFJkloR2h2X2TgIwJwApAA==
set "answer="
set /p "answer=Continue? [y/N]: "
if /i not "%answer%"=="y" goto finish
set "message="
set /p "message=Commit message (default: Update project): "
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
git -c "core.quotepath=false" fetch origin
if errorlevel 1 goto failed
git show-ref --verify --quiet "refs/remotes/origin/%branch%"
if errorlevel 2 goto failed
if errorlevel 1 goto push
git -c "core.quotepath=false" rebase --no-autostash "refs/remotes/origin/%branch%"
if errorlevel 1 goto rebasefailed
:push
git -c "core.quotepath=false" push -u origin HEAD
if errorlevel 1 goto failed
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcA0GOkTnZeqGMBkIxbEGICMCcAKQA=
goto finish
:rebasefailed
call :checkoperation
if errorlevel 1 goto unfinished
goto failed
:unfinished
echo An unfinished Git operation was detected. Commit and push stopped.
git -c "core.quotepath=false" status
echo.
echo For rebase conflicts: resolve files, then run:
echo   git add --all
echo   git rebase --continue
echo To cancel the rebase:
echo   git rebase --abort
echo After resolving it, run this script again to push.
echo For merge, cherry-pick or revert: use that command with --continue or --abort.
goto finish
:detached
echo No current branch. Switch to a branch before running this script.
goto finish
:failed
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAzWRcTzFZJY0M//eL5WcLdwpOuWUgAEcAaQB0ACAAGZXvi+FPb2ACMCcAKQA=
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAglmcZ6hjAZAxWSWNDP8sZzBX0GOkTs1ONnHdT1l1G/8agSxnDU4aTzpfNlKoYwGQAjAnACkA
:finish
pause
endlocal
exit /b

:checkoperation
for %%S in (rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD) do (
    for /f "delims=" %%P in ('git rev-parse --git-path %%S') do if exist "%%P" exit /b 1
)
exit /b 0
