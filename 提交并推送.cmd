@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where git >nul 2>nul
if errorlevel 1 goto failed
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
git -c "core.quotepath=false" push -u origin HEAD
if errorlevel 1 goto failed
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcA0GOkTnZeqGMBkIxbEGICMCcAKQA=
goto finish
:failed
echo.
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAzWRcTzFZJY0M//eL5WcLdwpOuWUgAEcAaQB0ACAAGZXvi+FPb2ACMCcAKQA=
powershell.exe -NoProfile -OutputFormat Text -EncodedCommand WwBDAG8AbgBzAG8AbABlAF0AOgA6AE8AdQB0AHAAdQB0AEUAbgBjAG8AZABpAG4AZwAgAD0AIABbAFQAZQB4AHQALgBVAFQARgA4AEUAbgBjAG8AZABpAG4AZwBdADoAOgBuAGUAdwAoACkAOwAgAFsAQwBvAG4AcwBvAGwAZQBdADoAOgBXAHIAaQB0AGUATABpAG4AZQAoACcAglmcZ6hjAZAxWSWNDP8sZzBX0GOkTs1ONnHdT1l1G/8agSxnDU4aTzpfNlKoYwGQAjAnACkA
:finish
pause
endlocal
