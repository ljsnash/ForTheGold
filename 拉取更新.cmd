@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto failed
call :checkoperation
if errorlevel 1 goto unfinished
set "dirty="
for /f "delims=" %%L in ('git -c "core.quotepath=false" status --porcelain --untracked-files^=normal') do set "dirty=1"
if defined dirty goto dirty
git -c "core.quotepath=false" fetch origin
if errorlevel 1 goto failed
git -c "core.quotepath=false" rev-parse --verify HEAD >nul 2>nul
if errorlevel 1 goto firstpull
git -c "core.quotepath=false" rev-parse --abbrev-ref --symbolic-full-name "@{u}" >nul 2>nul
if errorlevel 1 goto noupstream
git -c "core.quotepath=false" pull --rebase --no-autostash
if errorlevel 1 goto pullfailed
goto success
:noupstream
set "branch="
for /f "delims=" %%B in ('git -c "core.quotepath=false" branch --show-current') do set "branch=%%B"
if not defined branch goto failed
git -c "core.quotepath=false" pull --rebase --no-autostash origin "%branch%"
if errorlevel 1 goto pullfailed
goto success
:firstpull
git -c "core.quotepath=false" remote set-head origin -a
if errorlevel 1 goto failed
set "remotehead="
for /f "delims=" %%B in ('git -c "core.quotepath=false" symbolic-ref --short refs/remotes/origin/HEAD') do set "remotehead=%%B"
if not defined remotehead goto failed
git -c "core.quotepath=false" checkout -b "%remotehead:origin/=%" --track "%remotehead%"
if errorlevel 1 goto failed
goto success
:pullfailed
call :checkoperation
if errorlevel 1 goto unfinished
goto failed
:unfinished
echo An unfinished Git operation was detected. Resolve it before pulling.
git -c "core.quotepath=false" status
echo.
echo For rebase conflicts: resolve files, then run:
echo   git add --all
echo   git rebase --continue
echo To cancel the rebase:
echo   git rebase --abort
echo For a merge: use git merge --continue or git merge --abort.
echo For cherry-pick or revert: use that command with --continue or --abort.
goto finish
:success
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAyWLWU/RmsGWMWxBiAjAnACkA
goto finish
:failed
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAyWLWUzFZJY0M//eL5WcLdwpOuWUgAEcAaQB0ACAAGZXvi+FPb2ACMCcAKQA=
goto finish
:dirty
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAwGhLbTBSLGcwV+5POWUM/yxnIWsaXCpnyWLWUwIwJwApAA==
git -c "core.quotepath=false" status --short --untracked-files=all
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcA94tIUdCPTIggANBjpE52XqhjAZAuAGMAbQBkACAA3U9YW+5POWUM/zZxDlTNkbBl0I9MiCxnGoEsZwIwJwApAA==
goto finish
:finish
pause
endlocal
exit /b

:checkoperation
for %%S in (rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD) do (
    for /f "delims=" %%P in ('git rev-parse --git-path %%S') do if exist "%%P" exit /b 1
)
exit /b 0
