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
