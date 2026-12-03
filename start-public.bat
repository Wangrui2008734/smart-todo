@echo off
chcp 65001 >nul
title Smart Todo - Public
cd /d "%~dp0"

echo [1/2] 启动本地服务 3000 端口...
start "SmartTodo-Server" /min cmd /c ""C:\Users\wr200\.workbuddy\binaries\node\versions\22.22.2\node.exe" server.js"

echo [2/2] 建立公网隧道，稍等几秒会输出一个 https 地址...
echo      手机用该地址访问；关闭本窗口地址即失效，重新运行会得到新地址。
echo.
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=20 -R 80:localhost:3000 serveo.net

echo.
echo 隧道已断开，按任意键退出。
pause >nul
