@echo off
chcp 65001 >nul
title Smart Todo Server
cd /d "%~dp0"
echo Starting server...
"C:\Users\wr200\.workbuddy\binaries\node\versions\22.22.2\node.exe" server.js
echo.
echo Server stopped. Press any key to close.
pause >nul
