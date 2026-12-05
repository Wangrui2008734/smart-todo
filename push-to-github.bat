@echo off
chcp 65001 >nul
title Smart Todo - Push to GitHub (SSH 443)
cd /d "%~dp0"

echo 使用 SSH 443 通道推送（本机 HTTPS 到 GitHub 被拦截时的备选）
echo.

git remote set-url origin ssh://git@ssh.github.com:443/Wangrui2008734/smart-todo.git
set GIT_SSH_COMMAND=ssh -i .tunnel/gh_key -o StrictHostKeyChecking=no -o IdentitiesOnly=yes

git add -A
git -c user.name="Wangrui2008734" -c user.email="Wangrui2008734@users.noreply.github.com" commit -m "update" 2>nul

echo.
echo ---- 开始推送 ----
git push
echo.
echo 推送结束。若上方显示 Everything up-to-date 或 main -> main 即成功。
pause >nul
