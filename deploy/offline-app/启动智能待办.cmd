@echo off
setlocal
cd /d "%~dp0"

set "E1=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "E2=C:\Program Files\Microsoft\Edge\Application\msedge.exe"
set "C1=C:\Program Files\Google\Chrome\Application\chrome.exe"
set "C2=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"

if exist "%E1%" set "BROWSER=%E1%"
if not defined BROWSER if exist "%E2%" set "BROWSER=%E2%"
if not defined BROWSER if exist "%C1%" set "BROWSER=%C1%"
if not defined BROWSER if exist "%C2%" set "BROWSER=%C2%"

set "P=%~dp0"
set "P=%P:\=/%"
set "URL=file:///%P%app.html"
set "PROFILE=%LOCALAPPDATA%\SmartTodo\Profile"

if not exist "%PROFILE%" mkdir "%PROFILE%"

if defined BROWSER (
  start "" "%BROWSER%" --app="%URL%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check
) else (
  start "" "%URL%"
)

endlocal
