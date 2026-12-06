@echo off
setlocal
cd /d "%~dp0"
set "LOG=%TEMP%\smart-todo-launch.log"
echo [%date% %time%] start>"%LOG%"

set "EXE=%~dp0智能待办.exe"
if not exist "%EXE%" goto browser

echo try exe>>"%LOG%"
start "" "%EXE%" 2>nul
ping -n 3 127.0.0.1 >nul

"%SystemRoot%\System32\tasklist.exe" /fi "imagename eq 智能待办.exe" 2>nul | "%SystemRoot%\System32\find.exe" /i "智能待办.exe" >nul
if not errorlevel 1 goto done

echo exe blocked, fallback to browser>>"%LOG%"

:browser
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
  echo open with browser>>"%LOG%"
  start "" "%BROWSER%" --app="%URL%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check
) else (
  echo open with default browser>>"%LOG%"
  start "" "%URL%"
)

:done
echo end>>"%LOG%"
endlocal
