/**
 * 把多用户版打包成一个可双击打开的单文件 HTML（数据存浏览器 localStorage）。
 * 用法：node build-single.js
 * 输出：dist/智能待办-单文件版.html
 *
 * 改完 public/ 下的文件后重新运行即可，适合发给不装 Node 的同学体验。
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

const localBoot = `
/* ================= 单文件版：本地存储启动 ================= */
const LOCAL_KEY = 'smart-todo-single-v1';
const localStore = {
  load() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } },
  save(list) { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list)); } catch (e) { toast('浏览器存储已满或无权限'); } }
};
function saveTasks() { localStore.save(tasks); scheduleReminders(); }
function boot() {
  me = { username: '本机用户', uid: 'LOCAL-001', isAdmin: false, canRenameNow: false };
  tasks = localStore.load().map(normalize);
  document.querySelector('#auth').style.display = 'none';
  document.querySelector('#app').style.display = 'flex';
  renderAccount(); updatePermBtn(); render(); scheduleReminders();
}
document.querySelector('#renameBtn').onclick = document.querySelector('#pwdBtn').onclick = () => toast('单文件版为本地存储，无多账号功能');
document.querySelector('#logoutBtn').onclick = () => toast('单文件版无需登录，数据存在本浏览器');
document.querySelector('#adminBtn').onclick = () => toast('单文件版没有管理员功能');
document.querySelector('#acctSave').onclick = () => toast('单文件版不支持账号修改');
  // 单人离线版：隐藏账号卡，改成 App 口吻
  const acct = document.querySelector('.acct'); if (acct) acct.style.display = 'none';
  const bver = document.querySelector('.bver'); if (bver) bver.textContent = '本地离线版 · 数据存本机';
  document.title = '智能待办';
  const bk = document.querySelector('#backupBtn'); if (bk) bk.textContent = '导出备份文件';
  const rs = document.querySelector('#restoreBtn'); if (rs) rs.textContent = '导入备份文件';
  const subtitle = document.querySelector('.brand-sub'); if (subtitle) subtitle.textContent = '离线 · 无需登录';
boot();
setInterval(() => { scheduleReminders(); }, 60000);
`;

// 注意：替换串里的 $$ 会被 String.replace 当作转义，必须用函数式替换
const out = html
  .replace(/<link rel="stylesheet" href="style.css[^"]*">/, () => '<style>\n' + css + '\n</style>')
  .replace(/<script src="app\.js[^"]*"><\/script>/, () => '<script>\n' + head + localBoot + '\n</script>')
  .replace(/<link rel="manifest"[^>]*>s*/, '')
  .replace('<div class="auth" id="auth">', '<div class="auth" id="auth" style="display:none">');

const dir = path.join(ROOT, 'dist');
fs.mkdirSync(dir, { recursive: true });
const target = path.join(dir, '智能待办-单文件版.html');
fs.writeFileSync(target, out);
console.log('已生成：' + target + '（' + Math.round(Buffer.byteLength(out) / 1024) + ' KB）');
