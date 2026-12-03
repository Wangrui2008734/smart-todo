@echo off
chcp 65001 >nul
title Smart Todo - Push to GitHub
cd /d "%~dp0"

set /p GHUSER=请输入你的 GitHub 用户名（例如 zhangsan）:
if "%GHUSER%"=="" goto :end

echo.
echo 将推送到：https://github.com/%GHUSER%/smart-todo.git
echo 若该仓库还不存在，请先在 GitHub 网页 New repository 创建名为 smart-todo 的空仓库。
echo.
pause

git remote remove origin >nul 2>&1
git remote add origin https://github.com/%GHUSER%/smart-todo.git
git push -u origin main

echo.
echo 推送完成。下一步：打开 https://dashboard.render.com → New + → Blueprint → 选 smart-todo 仓库 → Apply
pause

:end
