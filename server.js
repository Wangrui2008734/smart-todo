'use strict';
/**
 * 智能待办 · 多用户后端（零依赖，Node.js 原生 http）
 * - 账户注册 / 登录 / 退出（Cookie Session）
 * - 每个用户独立的日程数据（互不可见）
 * - UID 生成，首个注册用户为管理员，UID 带特殊词缀
 * - 用户名 30 天可改一次
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const SESSION_TTL = 30 * 24 * 3600 * 1000;   // 会话 30 天
const NAME_COOLDOWN = 30 * 24 * 3600 * 1000; // 用户名 30 天改一次
const MAX_BODY = 1024 * 1024;

/* ---------------- 数据存储（JSON 文件 + 立即原子写 + 每日备份） ---------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
let db = { users: [], tasks: {}, sessions: {} };
try {
  if (fs.existsSync(DB_FILE)) db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
} catch (e) { console.error('读取数据库失败，使用空数据：', e.message); }
db.users = db.users || [];
db.tasks = db.tasks || {};
db.sessions = db.sessions || {};

// 立即落盘：写临时文件 → 原子替换，避免断电/关机丢最后一条
let writing = false, dirty = false;
function flush() {
  if (writing) { dirty = true; return; }
  writing = true;
  try {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch (e) { console.error('写入数据库失败：', e.message); }
  writing = false;
  if (dirty) { dirty = false; flush(); }
}
function save() { flush(); }

// 每日备份：data/backups/db-YYYY-MM-DD.json，保留最近 7 份
const BACKUP_KEEP = 7;
function backupDaily(force) {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) return;
    const key = new Date().toISOString().slice(0, 10);
    const target = path.join(BACKUP_DIR, 'db-' + key + '.json');
    if (force || !fs.existsSync(target)) fs.copyFileSync(DB_FILE, target);
    const files = fs.readdirSync(BACKUP_DIR)
      .filter(f => /^db-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    while (files.length > BACKUP_KEEP) {
      const old = path.join(BACKUP_DIR, files.shift());
      try { fs.unlinkSync(old); } catch (e) { /* 忽略清理失败 */ }
    }
  } catch (e) { console.error('备份失败：', e.message); }
}
backupDaily(false);
setInterval(() => backupDaily(false), 24 * 3600 * 1000);

/* ---------------- 工具 ---------------- */
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const newToken = () => crypto.randomBytes(24).toString('hex');
const nowISO = () => new Date().toISOString();

function genUid() {
  let u;
  do { u = 'U-' + crypto.randomBytes(4).toString('hex').toUpperCase(); } while (db.users.some(x => x.uid === u));
  return u;
}
function adminUid() {
  const n = db.users.filter(u => u.isAdmin).length + 1;
  let u = '★ADMIN-' + String(n).padStart(3, '0'), i = n;
  while (db.users.some(x => x.uid === u)) { i++; u = '★ADMIN-' + String(i).padStart(3, '0'); }
  return u;
}
const USERNAME_RE = /^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$/;

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function currentUser(req) {
  const sid = parseCookies(req)['sid'];
  if (!sid) return null;
  const s = db.sessions[sid];
  if (!s) return null;
  if (Date.now() - s.createdAt > SESSION_TTL) { delete db.sessions[sid]; save(); return null; }
  return db.users.find(u => u.id === s.userId) || null;
}
function setCookie(res, sid, maxAgeSec) {
  res.setHeader('Set-Cookie', `sid=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`);
}
function clearCookie(res) {
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(new Error('JSON 格式错误')); }
    });
    req.on('error', reject);
  });
}
function publicUser(u) {
  // usernameChangedAt = 0 表示从未改过名，可立即修改一次
  const next = u.usernameChangedAt ? u.usernameChangedAt + NAME_COOLDOWN : 0;
  return {
    uid: u.uid,
    username: u.username,
    isAdmin: !!u.isAdmin,
    createdAt: u.createdAt,
    canRenameAt: new Date(next || Date.now()).toISOString(),
    canRenameNow: !next || Date.now() >= next
  };
}

/* ---------------- 静态文件 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};
function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('未找到页面'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(buf);
  });
}

/* ---------------- API 路由 ---------------- */
async function handleAPI(req, res, urlPath) {
  const method = req.method;

  /* 注册 */
  if (urlPath === '/api/register' && method === 'POST') {
    const { username, password } = await readBody(req);
    const name = String(username || '').trim();
    if (!USERNAME_RE.test(name)) return sendJSON(res, 400, { error: '用户名需为 2-16 位中文、字母、数字或下划线' });
    if (String(password || '').length < 6) return sendJSON(res, 400, { error: '密码至少 6 位' });
    if (db.users.some(u => u.username.toLowerCase() === name.toLowerCase())) return sendJSON(res, 409, { error: '该用户名已被占用' });

    const isAdmin = db.users.length === 0; // 第一个注册的账号自动成为管理员
    const salt = crypto.randomBytes(16).toString('hex');
    const user = {
      id: crypto.randomBytes(8).toString('hex'),
      uid: isAdmin ? adminUid() : genUid(),
      username: name,
      salt,
      passHash: hash(String(password), salt),
      isAdmin,
      createdAt: Date.now(),
      usernameChangedAt: 0   // 新账号可立即改名一次，之后 30 天一次
    };
    db.users.push(user);
    db.tasks[user.id] = [];
    const sid = newToken();
    db.sessions[sid] = { userId: user.id, createdAt: Date.now() };
    save();
    setCookie(res, sid, SESSION_TTL / 1000);
    return sendJSON(res, 200, { user: publicUser(user), isFirstAdmin: isAdmin });
  }

  /* 登录 */
  if (urlPath === '/api/login' && method === 'POST') {
    const { username, password } = await readBody(req);
    const name = String(username || '').trim().toLowerCase();
    const user = db.users.find(u => u.username.toLowerCase() === name);
    if (!user) return sendJSON(res, 401, { error: '用户名或密码不正确' });
    const h = hash(String(password || ''), user.salt);
    const a = Buffer.from(h, 'hex'), b = Buffer.from(user.passHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return sendJSON(res, 401, { error: '用户名或密码不正确' });
    const sid = newToken();
    db.sessions[sid] = { userId: user.id, createdAt: Date.now() };
    save();
    setCookie(res, sid, SESSION_TTL / 1000);
    return sendJSON(res, 200, { user: publicUser(user) });
  }

  /* 退出 */
  if (urlPath === '/api/logout' && method === 'POST') {
    const sid = parseCookies(req)['sid'];
    if (sid && db.sessions[sid]) { delete db.sessions[sid]; save(); }
    clearCookie(res);
    return sendJSON(res, 200, { ok: true });
  }

  /* 需要登录的接口 */
  const user = currentUser(req);
  if (!user) return sendJSON(res, 401, { error: '未登录' });

  if (urlPath === '/api/me' && method === 'GET') return sendJSON(res, 200, { user: publicUser(user) });

  /* 修改用户名（30 天一次） */
  if (urlPath === '/api/me/username' && method === 'POST') {
    const { username } = await readBody(req);
    const name = String(username || '').trim();
    if (!USERNAME_RE.test(name)) return sendJSON(res, 400, { error: '用户名需为 2-16 位中文、字母、数字或下划线' });
    const next = user.usernameChangedAt ? user.usernameChangedAt + NAME_COOLDOWN : 0;
    if (next && Date.now() < next) {
      return sendJSON(res, 429, { error: '用户名每 30 天只能修改一次', canRenameAt: new Date(next).toISOString() });
    }
    if (db.users.some(u => u.id !== user.id && u.username.toLowerCase() === name.toLowerCase())) {
      return sendJSON(res, 409, { error: '该用户名已被占用' });
    }
    if (name.toLowerCase() === user.username.toLowerCase()) return sendJSON(res, 400, { error: '新用户名与当前用户名相同' });
    user.username = name;
    user.usernameChangedAt = Date.now();
    save();
    return sendJSON(res, 200, { user: publicUser(user) });
  }

  /* 修改密码 */
  if (urlPath === '/api/me/password' && method === 'POST') {
    const { oldPassword, newPassword } = await readBody(req);
    if (hash(String(oldPassword || ''), user.salt) !== user.passHash) return sendJSON(res, 400, { error: '原密码不正确' });
    if (String(newPassword || '').length < 6) return sendJSON(res, 400, { error: '新密码至少 6 位' });
    user.salt = crypto.randomBytes(16).toString('hex');
    user.passHash = hash(String(newPassword), user.salt);
    // 其他会话失效
    Object.keys(db.sessions).forEach(k => { if (db.sessions[k].userId === user.id) delete db.sessions[k]; });
    const sid = newToken();
    db.sessions[sid] = { userId: user.id, createdAt: Date.now() };
    save();
    setCookie(res, sid, SESSION_TTL / 1000);
    return sendJSON(res, 200, { ok: true });
  }

  /* 读取 / 保存当前用户日程 */
  if (urlPath === '/api/tasks' && method === 'GET') {
    return sendJSON(res, 200, { tasks: db.tasks[user.id] || [] });
  }
  if (urlPath === '/api/tasks' && method === 'PUT') {
    const { tasks } = await readBody(req);
    if (!Array.isArray(tasks)) return sendJSON(res, 400, { error: 'tasks 必须是数组' });
    if (tasks.length > 2000) return sendJSON(res, 400, { error: '任务数量超出上限' });
    const clean = tasks.map(t => ({
      id: String(t.id || crypto.randomBytes(6).toString('hex')),
      title: String(t.title || '').slice(0, 120),
      desc: String(t.desc || '').slice(0, 2000),
      due: t.due ? String(t.due).slice(0, 32) : null,
      priority: ['high', 'mid', 'low'].includes(t.priority) ? t.priority : 'mid',
      tags: Array.isArray(t.tags) ? t.tags.slice(0, 10).map(x => String(x).slice(0, 20)) : [],
      remindLead: (t.remindLead === null || t.remindLead === undefined || t.remindLead === '') ? null : Number(t.remindLead),
      repeat: ['none', 'daily', 'weekly', 'monthly'].includes(t.repeat) ? t.repeat : 'none',
      completed: !!t.completed,
      created: Number(t.created) || Date.now(),
      source: ['text', 'voice', 'image'].includes(t.source) ? t.source : 'text',
      nextGenerated: !!t.nextGenerated,
      deleted: !!t.deleted,
      deletedAt: t.deletedAt ? Number(t.deletedAt) : null,
      completedAt: t.completedAt ? Number(t.completedAt) : null
    }));
    db.tasks[user.id] = clean;
    save();
    return sendJSON(res, 200, { ok: true, count: clean.length, updatedAt: nowISO() });
  }

  /* 管理员：查看用户概况（不含密码） */
  if (urlPath === '/api/admin/users' && method === 'GET') {
    if (!user.isAdmin) return sendJSON(res, 403, { error: '仅管理员可访问' });
    const list = db.users.map(u => ({
      uid: u.uid,
      username: u.username,
      isAdmin: !!u.isAdmin,
      createdAt: u.createdAt,
      taskCount: (db.tasks[u.id] || []).length
    }));
    return sendJSON(res, 200, { users: list, total: list.length });
  }

  return sendJSON(res, 404, { error: '接口不存在' });
}

/* ---------------- 服务启动 ---------------- */
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  try {
    if (urlPath.startsWith('/api/')) return await handleAPI(req, res, urlPath);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end('Method Not Allowed'); }
    return serveStatic(req, res, urlPath);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJSON(res, 500, { error: e.message || '服务器内部错误' });
    else res.end();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('────────────────────────────────────────');
  console.log('  智能待办服务已启动');
  console.log('  本机访问：http://localhost:' + PORT);
  ips.forEach(ip => console.log('  手机访问：http://' + ip + ':' + PORT + '  （需同一 Wi-Fi）'));
  console.log('  首个注册的账号将自动成为管理员');
  console.log('────────────────────────────────────────');
});
