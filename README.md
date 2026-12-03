# 智能待办 · 多用户版

零依赖 Node 服务（`server.js`）+ 静态前端（`public/`）+ JSON 文件数据库（`data/db.json`）。
**第一个注册的账号自动成为管理员**，UID 形如 `★ADMIN-001`；普通用户 UID 形如 `U-1A2B3C4D`。

## 一、本地运行

```bash
cd smart-todo-app
node server.js          # 或双击 start.bat
```

- 电脑：http://localhost:3000
- 手机（同一 Wi-Fi）：http://<电脑局域网IP>:3000 （启动时控制台会打印）
- 端口可改：`PORT=8080 node server.js`（Windows: `set PORT=8080 && node server.js`）

## 二、临时公网访问（手机 4G 也能开，无需账号）

开一个 SSH 反向隧道，把本机 3000 端口映射到公网 HTTPS 地址：

```bash
ssh -o StrictHostKeyChecking=no -R 80:localhost:3000 serveo.net
```

终端会输出一个 `https://xxxx.serveousercontent.com` 地址，手机直接打开即可。
注意：**电脑关机或隧道进程退出，地址就失效**；每次重启地址会变（注册 SSH 密钥可固定）。

## 三、长期部署到云服务器（推荐）

这台服务器需要能跑 Node 18+，并让 `data/` 持久化。

### 方式 A：任意 VPS（阿里云/腾讯云轻量等）

```bash
# 1. 上传项目
scp -r smart-todo-app root@<服务器IP>:/opt/
# 2. 启动（后台常驻）
cd /opt/smart-todo-app && nohup node server.js > app.log 2>&1 &
# 3. Nginx 反向代理 + HTTPS（推荐 certbot 签证书）
```
Nginx 关键配置：
```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
```
> 用 systemd 或 pm2 守护进程，比 nohup 更稳。

### 方式 B：Docker

```bash
docker build -t smart-todo .
docker run -d -p 3000:3000 -v $(pwd)/data:/app/data --name smart-todo smart-todo
```
`-v` 挂载很关键，否则容器重启后账号与任务会清空。

### 方式 C：Render / Railway 等平台

1. 把本目录推到 GitHub 仓库；
2. 新建 Web Service，Build 留空、Start 用 `node server.js`（已提供 `Procfile` 与 `package.json`）；
3. 平台会自动分配 `https://xxx.onrender.com` 域名；
4. **务必挂载持久磁盘到 `/app/data`**，免费实例的文件系统是临时的。

## 四、需要注意

- 当前会话为 HttpOnly Cookie + 30 天有效期，HTTP 明文下 Cookie 可能被截获，**公网请务必上 HTTPS**。
- 密码使用 scrypt 加盐哈希，数据库中不存明文。
- 登录接口暂无失败次数限制，公网长期开放建议加限流（Nginx `limit_req` 或应用层计数）。
- 备份：定期复制 `data/db.json` 即可（含全部用户与任务）。
