---
title: Smart Todo
emoji: ✅
colorFrom: indigo
colorTo: purple
sdk: docker
app_port: 3000
pinned: false
license: mit
---

# 智能日程助手（多用户版）

零依赖 Node 服务 + 静态前端 + JSON 文件库。部署在 Hugging Face Spaces（Docker SDK）。

- 首个注册的账号自动成为管理员（UID 形如 `★ADMIN-001`）
- 每个用户的数据互相隔离
- 免费实例会休眠，重启后 `data/db.json` 会重置（临时文件系统）

## 部署方式

1. 在 Hugging Face 新建 Space → **SDK 选 Docker** → 名称如 `smart-todo`
2. 把本项目全部文件推到该 Space 仓库（`git push`）
3. Space 会自动构建，完成后地址形如 `https://<用户名>-smart-todo.hf.space`
4. 打开地址，立即注册第一个账号 = 管理员

## 本地运行

```bash
node server.js
```
默认 3000 端口，可用 `PORT` 环境变量覆盖。
