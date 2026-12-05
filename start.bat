@echo off
chcp 65001 >nul
title Smart Todo Server
cd /d "%~dp0"
echo Starting server...
node server.js
echo.
echo Server stopped. Press any key to close.
pause >nul
