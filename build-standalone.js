/**
 * 单机版构建：一个 App 只服务一个人，没有登录、没有账号、没有管理员。
 * 输出：dist/智能待办-单机版.html
 *
 * 与「单文件版」的区别：
 *   1. 登录/注册界面被 CSS 永久隐藏，即使脚本异常也不会弹出来
 *   2. 账号卡（改名 / 改密码 / 管理员 / 退出）整块隐藏
 *   3. 标题、副标题、版本号改成单机口吻
 *   4. 数据只存在本机浏览器，不发起任何网络请求
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'public/style.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');

const idx = js.indexOf('async function boot()');
if (idx < 0) throw new Error('未找到 boot()，app.js 结构可能已变');
const head = js.slice(0, idx);

const standaloneCss = `
/* ========== 单机版覆盖样式：永不出登录界面 ========== */
.auth{display:none !important}
#app{display:flex !important}
.acct{display:none !important}
.rail-hint{display:block}
`;

const localBoot = `
/* ================= 单机版：本机存储，无账号 ================= */
const LOCAL_KEY = 'smart-todo-standalone-v1';
const localStore = {
  load() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } },
  save(list) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list)); }
    catch (e) { toast('本机存储不可用：请用 Chrome/Edge 打开，或换个保存位置'); }
  }
};
function saveTasks() { localStore.save(tasks); scheduleReminders(); }

function boot() {
  me = { username: '我', uid: 'LOCAL-001', isAdmin: false, canRenameNow: false };
  tasks = localStore.load().map(normalize);
  const auth = document.querySelector('#auth'); if (auth) auth.style.display = 'none';
  const app = document.querySelector('#app'); if (app) app.style.display = 'flex';
  updatePermBtn(); render(); setTimeout(() => { try { compensateMissed(); } catch (e) {} }, 1200);
}

/* 账号相关的入口：元素存在就改成提示，不存在就跳过（单机版没有这些功能） */
const bind = (sel, fn) => { const el = document.querySelector(sel); if (el) el.onclick = fn; };
bind('#renameBtn', () => toast('单机版只有一个用户，不需要改名'));
bind('#pwdBtn', () => toast('单机版没有密码，数据就在这台电脑上'));
bind('#logoutBtn', () => toast('单机版无需登录，也没有退出'));
bind('#adminBtn', () => toast('单机版没有管理员'));
bind('#acctSave', () => toast('单机版不支持账号设置'));

document.title = '智能待办';
const bver = document.querySelector('.bver'); if (bver) bver.textContent = '单机版 · 数据存在本机';
const sub = document.querySelector('.brand-sub'); if (sub) sub.textContent = '单机版 · 无需登录';
const bk = document.querySelector('#backupBtn'); if (bk) bk.textContent = '导出备份文件';
const rs = document.querySelector('#restoreBtn'); if (rs) rs.textContent = '导入备份文件';

boot();
setInterval(() => { scheduleReminders(); }, 60000);
`;

const out = html
  .replace(/<link rel="stylesheet" href="style\.css[^"]*">/, () => '<style>\n' + css + '\n' + standaloneCss + '\n</style>')
  .replace(/<script src="app\.js[^"]*"><\/script>/, () => '<script>\n' + head + localBoot + '\n</script>')
  .replace(/<link rel="manifest"[^>]*>s*/, '')
  .replace('<title>智能日程助手</title>', '<title>智能待办</title>');

const dir = path.join(ROOT, 'dist');
fs.mkdirSync(dir, { recursive: true });
const target = path.join(dir, '智能待办-单机版.html');
fs.writeFileSync(target, out);
console.log('已生成：' + target + '（' + Math.round(Buffer.byteLength(out) / 1024) + ' KB）');
