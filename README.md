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

## 三点五、Render 免费版（自动 HTTPS，推荐学生自用）

仓库已内置 `render.yaml`，采用 Node 运行时、免费套餐、自动部署。

1. 把本项目推到 GitHub（私有一公开都行）：
   ```bash
   cd smart-todo-app
   git remote add origin https://github.com/<你的用户名>/smart-todo.git
   git push -u origin main
   ```
2. 打开 https://dashboard.render.com → **New +** → **Blueprint** → 选这个仓库 → **Apply**。
   （也可以 New + → Web Service 手动建：Runtime 选 Node，Build Command 填 `echo skip`，Start Command 填 `node server.js`，Plan 选 Free。）
3. 等 1~2 分钟，得到 `https://smart-todo-xxxx.onrender.com`，**证书由 Render 自动签发，HTTPS 开箱可用**。

### 免费版必须知道的取舍

- **休眠**：15 分钟无访问会休眠，再次访问需要 20~40 秒冷启动，属正常现象。
- **磁盘临时**：免费实例没有持久磁盘，**重新部署（推送新代码）会重置 `data/db.json`**，即账号与任务清空；日常使用、休眠唤醒不会丢。
  - 应对一：定期用页面上的「⬆️ 备份」导出 JSON，重部署后用「⬇️ 恢复」导入。
  - 应对二：升级 Starter（$7/月）并在 Render 面板挂载 Disk 到 `/app/data`，即可真正持久。
  - 应对三：把存储换成免费云数据库（Neon / Supabase / Render Postgres），需要改动 `server.js` 的存储层，可以后续做。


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

## 六、单文件版（发给同学体验用）

```bash
node build-single.js
```

会把 `public/` 下的三个文件内联成一个 `dist/智能待办-单文件版.html`，双击即可在浏览器打开：

- 无需 Node、无需联网，适合发到群里让同学改界面/试功能
- 数据存在浏览器 localStorage（`smart-todo-single-v1`），换浏览器或清缓存会丢
- 没有账号体系；多用户版仍需运行 `node server.js`
- 改完 `public/` 里的文件后重新运行本命令即可刷新单文件版


## 七、Python 后端（课程报告对应实现）

只用标准库，接口与 Node 版完全一致，前端无需改动：

```bash
cd python
python server.py          # 默认 8000 端口，可用 PORT 环境变量覆盖
```

| 文件 | 作用 |
| --- | --- |
| `python/server.py` | HTTP 服务：静态文件、注册登录会话、任务读写、原子写盘、每日备份 |
| `python/timeparse.py` | 自然语言时间解析（「几个下就是几周后」） |
| `python/make_report.py` | 周报统计，输出 Markdown |
| `python/test_timeparse.py` | 单元测试 14 条，`python -m unittest -v test_timeparse` |

与 Node 版共用同一个 `data/db.json`，可以随时切换后端。


## 八、提醒方案（为什么这样设计）

浏览器的通知只能在页面打开时生效，这是 Web 应用的硬限制。所以提醒做两条路：

1. **页面内通知**：`notifyUser()` 优先走 Service Worker 的 `showNotification`
   （装了 PWA 也能弹），权限在「第一次保存带时间的日程」后才请求；
   已提醒记录写入 localStorage（7 天过期），刷新不会重复弹。
2. **系统日历兜底（到达率最高）**：导出 `.ics`，每条事件带两个 `VALARM`
   （提前 N 分钟 + 截止时刻），由系统日历负责提醒，不受浏览器与省电策略影响。
   对应 IH-04-02「备份与迁移」的日历导出功能。

另加**错过补偿**：页面关着时到点的提醒，在 24 小时内重新打开会聚合补报一次，
避免「明明设了提醒却没听见」。


## 九、单机版（一个 App 只服务一个人）

```bash
node build-standalone.js   # 输出 dist/智能待办-单机版.html
```

与「单文件版」的差别：登录/注册界面用 CSS 永久隐藏（脚本异常也弹不出来）、账号卡整块隐藏、
标题与版本号改成单机口吻、数据只存在本机浏览器（键名 `smart-todo-standalone-v1`），
全程不发起任何网络请求。适合"一个人管自己的计划"这个场景。
