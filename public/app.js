/* ============ 基础工具 ============ */
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const pad = n => String(n).padStart(2, '0');
const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const fmtInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const fmtDay = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2600); }

/* ============ 自然语言时间解析 ============ */
const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function cnNum(s) { if (CN_NUM[s]) return CN_NUM[s]; if (s[0] === '十') return 10 + (CN_NUM[s[1]] || 0); if (s.includes('十')) { const [a, b] = s.split('十'); return (CN_NUM[a] || 1) * 10 + (CN_NUM[b] || 0); } return null; }
function parseAmount(str) {
  if (!str) return null;
  str = str.trim();
  if (/^半\s*(分钟|小时|天|周|星期)$/.test(str)) return { n: 0.5, u: str.replace(/\s+/g, '').slice(1) };
  const m = str.match(/^(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*(分钟|小时|天|周|星期)$/);
  if (!m) return null;
  const n = /^\d/.test(m[1]) ? parseFloat(m[1]) : cnNum(m[1]);
  return n == null ? null : { n, u: m[2] };
}
function weekNum(c) { if (/^\d$/.test(c)) return +c === 7 ? 0 : +c; return { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0 }[c] ?? 1; }
function parseNaturalTime(input, base) {
  if (!input || !input.trim()) return null;
  const raw = input.trim(), now = new Date();
  let d = base ? new Date(base) : new Date(now), matched = false;
  let m = raw.match(/^(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?:\s*[T\s]\s*(\d{1,2})\s*:?\s*(\d{2})?)?$/);
  if (m) { d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 18), +(m[5] || 0), 0, 0); return { date: d, matched: true }; }
  m = raw.match(/^(\d{1,2})\s*[-/.]\s*(\d{1,2})(?:\s*[T\s]\s*(\d{1,2})\s*:?\s*(\d{2})?)?$/);
  if (m) { d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +(m[4] ?? 18), +(m[5] || 0), 0, 0); if (d < now) d.setFullYear(d.getFullYear() + 1); return { date: d, matched: true }; }
  m = raw.match(/^(推迟|延后|延迟|提前)\s*(.+)$/);
  if (m) { const amt = parseAmount(m[2]); if (amt) { const sign = m[1] === '提前' ? -1 : 1, b = base ? new Date(base) : new Date(now); const ms = { 分钟: 60000, 小时: 3600000, 天: 86400000, 周: 604800000, 星期: 604800000 }[amt.u]; b.setTime(b.getTime() + sign * amt.n * ms); return { date: b, matched: true }; } }
  let period = null;
  const kw = raw.replace(/[\s　]+/g, '');
  if (/凌晨/.test(kw)) period = '凌晨'; else if (/晚上|晚|夜里|夜晚/.test(kw)) period = '晚上'; else if (/傍晚/.test(kw)) period = '傍晚';
  else if (/下午/.test(kw)) period = '下午'; else if (/中午/.test(kw)) period = '中午'; else if (/早上|早晨|上午|早/.test(kw)) period = '早上';
  if (/大后天/.test(kw)) { d.setDate(d.getDate() + 3); matched = true; }
  else if (/后天/.test(kw)) { d.setDate(d.getDate() + 2); matched = true; }
  else if (/明晚|明早|明天|明日|明儿/.test(kw)) { d.setDate(d.getDate() + 1); matched = true; }
  else if (/今晚|今早|今天|今日|当日|当天/.test(kw)) { matched = true; }
  else if (/下下周/.test(kw) && /(周|星期)\s*[一二三四五六日天1-7]/.test(kw)) {
    const c = kw.match(/(周|星期)\s*([一二三四五六日天1-7])/), target = weekNum(c[2]);
    const ws = new Date(now); ws.setDate(now.getDate() - ((now.getDay() + 6) % 7)); d = new Date(ws); d.setDate(ws.getDate() + 7 + (target - 1)); matched = true;
  } else if (/(下|本|这)?\s*(周|星期)\s*[一二三四五六日天1-7]/.test(kw)) {
    const c = kw.match(/(下|本|这)?\s*(周|星期)\s*([一二三四五六日天1-7])/), target = weekNum(c[3]);
    const ws = new Date(now); ws.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    if (c[1] === '下') { d = new Date(ws); d.setDate(ws.getDate() + 7 + (target - 1)); }
    else if (c[1] === '本' || c[1] === '这') { d = new Date(ws); d.setDate(ws.getDate() + (target - 1)); }
    else { const delta = (target - now.getDay() + 7) % 7; d = new Date(now); d.setDate(now.getDate() + delta); }
    matched = true;
  } else {
    let x = raw.match(/(\d+)\s*天后/); if (x) { d.setDate(d.getDate() + parseInt(x[1])); matched = true; }
    if (!matched) { x = raw.match(/(\d+)\s*(个)?\s*(周|星期)\s*后/); if (x) { d.setDate(d.getDate() + parseInt(x[1]) * 7); matched = true; } }
    if (!matched) { x = raw.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]/); if (x) { d = new Date(now.getFullYear(), +x[1] - 1, +x[2], 18, 0, 0, 0); if (d < now) d.setFullYear(d.getFullYear() + 1); matched = true; } }
  }
  let hour = null, minute = 0, hasTime = false;
  const colon = raw.match(/^(\d{1,2})\s*:\s*(\d{2})$/);
  if (colon) { hour = +colon[1]; minute = +colon[2]; hasTime = true; }
  let hm = hasTime ? null : raw.match(/(\d{1,2})\s*[点时有](\d{1,2})?\s*分?/);
  if (hm) { hour = +hm[1]; minute = hm[2] ? +hm[2] : 0; hasTime = true; }
  if (hour === null) { const ch = raw.match(/([一二两三四五六七八九十]+)\s*[点时有]/); if (ch) { hour = cnNum(ch[1]); hasTime = true; } }
  if (hasTime && /半/.test(kw)) minute = 30;
  if (hour !== null && ['下午', '晚上', '傍晚'].includes(period) && hour < 12) hour += 12;
  if (hour === null && period) { hour = { 凌晨: 2, 早上: 9, 中午: 12, 下午: 14, 傍晚: 18, 晚上: 20 }[period]; hasTime = true; }
  if (hour === null) hour = 18;
  d.setHours(hour, minute, 0, 0);
  if (!matched && !hasTime) return null;
  return { date: d, matched: true };
}

/* ============ 从文字中提取标题与时间 ============ */
function extractFromText(text) {
  const pats = [/\d{4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}(?:\s+\d{1,2}:\s*\d{2})?/g, /(?:大后天|后天|明天|明晚|明早|今日|今天|今晚|今早|当日|当天)/g, /(?:下\s*下\s*周|下\s*周|本\s*周|这\s*周)?(?:周|星期)\s*[一二两三四五六日天1-7]/g, /\d+\s*天后/g, /\d+\s*个?\s*(?:周|星期)\s*后/g, /\d{1,2}\s*月\s*\d{1,2}\s*[日号]/g, /(?:凌晨|早上|上午|中午|下午|傍晚|晚上|今晚|明晚)/g, /\d{1,2}\s*:\s*\d{2}/g, /[一二两三四五六七八九十]+\s*[点半]|\d{1,2}\s*[点半]/g];
  let work = String(text || ''), found = [];
  pats.forEach(re => { const mm = work.match(re); if (mm) mm.forEach(x => { found.push(x); work = work.replace(x, ' '); }); });
  const title = work.replace(/[，,。！!？?、；;：:\s]+/g, ' ').trim() || String(text).trim();
  const timeText = found.join(' ').trim();
  return { title, timeText, parsed: timeText ? parseNaturalTime(timeText, null) : null };
}

/* ============ 提醒 / 冲突 ============ */
const PL = { high: '高', mid: '中', low: '低' };
function remindAt(t) { return (t.due && t.remindLead !== null && t.remindLead !== undefined && t.remindLead !== '') ? new Date(new Date(t.due).getTime() - Number(t.remindLead) * 60000) : null; }
function relativeDue(text) {
  if (!text) return { label: '无截止日期', cls: '' };
  const d = new Date(text), days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const rel = days < 0 ? '已逾期' + Math.abs(days) + '天' : (days === 0 ? '今天截止' : (days === 1 ? '明天截止' : '剩余' + days + '天'));
  return { label: fmt(d) + ' · ' + rel, cls: days < 0 ? 'late' : (days === 0 ? 'today' : '') };
}
function nextDue(due, repeat) {
  const d = new Date(due);
  if (repeat === 'daily') d.setDate(d.getDate() + 1);
  else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
  else if (repeat === 'monthly') {
    const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
  }
  return fmtInput(d);
}
function findConflicts(list) {
  const byDay = {};
  list.filter(t => !t.completed && t.due).forEach(t => { const k = fmtDay(new Date(t.due)); (byDay[k] = byDay[k] || []).push(t); });
  const res = [];
  for (const [k, arr] of Object.entries(byDay)) {
    let reason = null;
    if (arr.length >= 3) reason = arr.length + ' 项任务集中在同一天';
    else { const ts = arr.map(t => new Date(t.due).getTime()).sort((a, b) => a - b); for (let i = 1; i < ts.length; i++) { if (ts[i] - ts[i - 1] < 3600000) { reason = '两项任务间隔不足 1 小时'; break; } } }
    if (reason) res.push({ day: k, reason, count: arr.length });
  }
  return res;
}

/* ============ 日历（ICS）导出 ============ */
const icsTs = d => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z';
const icsEsc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function buildICS(list) {
  const stamp = icsTs(new Date());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SmartTodo//zh-CN', 'CALSCALE:GREGORIAN'];
  list.forEach(t => {
    if (!t.due) return;
    const start = new Date(t.due), end = new Date(start.getTime() + 30 * 60000);
    lines.push('BEGIN:VEVENT', 'UID:' + t.id + '@smart-todo', 'DTSTAMP:' + stamp, 'DTSTART:' + icsTs(start), 'DTEND:' + icsTs(end), 'SUMMARY:' + icsEsc(t.title));
    if (t.desc) lines.push('DESCRIPTION:' + icsEsc(t.desc));
    if (t.repeat && t.repeat !== 'none') lines.push('RRULE:FREQ:' + ({ daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' }[t.repeat]));
    const lead = (t.remindLead !== null && t.remindLead !== undefined) ? Number(t.remindLead) : 10;
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT' + lead + 'M', 'DESCRIPTION:' + icsEsc('待办提醒：' + t.title), 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
function downloadICS(list, name) {
  const valid = list.filter(t => t.due);
  if (!valid.length) { toast('所选任务都没有截止时间，无法加入日历'); return; }
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '_');
  const blob = new Blob([buildICS(valid)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = safe + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('日历文件已生成，请在手机上打开它添加到系统日历');
}

/* ============ 登录态 / API ============ */
let me = null, tasks = [], fired = {}, timers = [];

async function api(url, opts = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  let data = {};
  try { data = await res.json(); } catch (e) { }
  if (res.status === 401 && url !== '/api/login') { showAuth('登录状态已失效，请重新登录'); throw new Error('未登录'); }
  if (!res.ok) { const err = new Error(data.error || ('请求失败 ' + res.status)); err.status = res.status; err.data = data; throw err; }
  return data;
}
function showAuth(msg) {
  $('#app').style.display = 'none';
  $('#auth').style.display = 'flex';
  if (msg) authError(msg);
}
function authError(msg) {
  const el = $('#authError');
  if (!msg) { el.classList.remove('show'); el.textContent = ''; return; }
  el.textContent = msg; el.classList.add('show');
}

function normalize(t) { return { remindLead: null, repeat: 'none', source: 'text', nextGenerated: false, tags: [], completed: false, ...t, tags: Array.isArray(t.tags) ? t.tags : [] }; }

let saveTimer = null, saving = false;
function saveTasks() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (saving) { saveTasks(); return; }
    saving = true;
    try {
      await api('/api/tasks', { method: 'PUT', body: JSON.stringify({ tasks }) });
    } catch (e) {
      if (e.status !== 401) toast('保存失败：' + e.message);
    } finally { saving = false; }
    scheduleReminders();
  }, 250);
  scheduleReminders();
}

/* ============ 真实提醒（浏览器通知） ============ */
function updatePermBtn() {
  const ok = 'Notification' in window && Notification.permission === 'granted';
  $('#permBtn').textContent = ok ? '✅ 提醒已开启' : '🔔 开启浏览器提醒';
}
function scheduleReminders() {
  timers.forEach(clearTimeout); timers = [];
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const missed = [];
  tasks.forEach(t => {
    if (t.completed) return;
    const ra = remindAt(t); if (!ra) return;
    const key = t.id + '|' + t.due, ms = ra.getTime() - Date.now();
    if (fired[key]) return;
    if (ms <= 0) {
      if (Date.now() - ra.getTime() < 7 * 86400000) { missed.push(t.title + '（原提醒 ' + fmt(ra) + '）'); fired[key] = Date.now(); }
      return;
    }
    if (ms > 2147483647) return;
    timers.push(setTimeout(() => {
      try { new Notification('⏰ 待办提醒：' + t.title, { body: '截止时间：' + (t.due ? fmt(new Date(t.due)) : '未设置') + '　优先级：' + (PL[t.priority] || '中') }); }
      catch (e) { toast('⏰ 提醒：' + t.title); }
      fired[key] = Date.now(); render();
    }, ms));
  });
  if (missed.length) {
    $('#missedList').innerHTML = '<ul>' + missed.map(x => '<li>' + escapeHtml(x) + '</li>').join('') + '</ul><div class="hint">页面关闭期间到点的提醒不会自动补发，这里列出供你核对。</div>';
    $('#missedBanner').classList.add('show');
  }
}
$('#permBtn').onclick = async () => {
  if (!('Notification' in window)) { toast('当前浏览器不支持通知（iOS 需先“添加到主屏幕”）'); return; }
  const p = await Notification.requestPermission();
  updatePermBtn();
  if (p === 'granted') { toast('提醒已开启，将为未完成任务安排通知'); scheduleReminders(); }
  else toast('未获得通知权限，提醒将以页面内提示显示');
};

/* ============ 账户 UI ============ */
function renderAccount() {
  $('#acctName').textContent = me.username;
  $('#acctUid').textContent = me.uid;
  $('#adminBadge').style.display = me.isAdmin ? 'inline-flex' : 'none';
  $('#adminBtn').style.display = me.isAdmin ? 'inline' : 'none';
}
let acctMode = 'rename';
function openAcct(mode) {
  acctMode = mode;
  $('#renamePane').style.display = mode === 'rename' ? 'block' : 'none';
  $('#pwdPane').style.display = mode === 'pwd' ? 'block' : 'none';
  $('#adminPane').style.display = mode === 'admin' ? 'block' : 'none';
  $('#acctSave').style.display = mode === 'admin' ? 'none' : 'inline-block';
  $('#acctTitle').textContent = mode === 'rename' ? '修改用户名' : (mode === 'pwd' ? '修改密码' : '全部用户');
  if (mode === 'rename') {
    $('#curName').value = me.username;
    $('#newName').value = '';
    const t = new Date(me.canRenameAt);
    const ok = me.canRenameNow;
    $('#renameHint').textContent = ok ? '用户名每 30 天只能修改一次，本次保存后将从今天重新计时。'
      : '用户名每 30 天只能修改一次，下次可修改时间：' + fmtDay(t) + '。';
    $('#newName').disabled = !ok;
    $('#acctSave').disabled = !ok;
  }
  if (mode === 'pwd') { $('#oldPass').value = ''; $('#newPass').value = ''; }
  $('#acctOverlay').classList.add('show');
  if (mode === 'admin') loadAdminUsers();
}
async function loadAdminUsers() {
  const box = $('#userList');
  box.innerHTML = '<div class="urow"><span class="u1">加载中…</span></div>';
  try {
    const d = await api('/api/admin/users');
    box.innerHTML = d.users.map(u =>
      '<div class="urow"><div><div class="u1">' + escapeHtml(u.username) + (u.isAdmin ? ' <span class="adm">管理员</span>' : '') + '</div>' +
      '<div class="u2">' + escapeHtml(u.uid) + '</div></div><div class="u2">' + u.taskCount + ' 项任务</div></div>'
    ).join('');
  } catch (e) { box.innerHTML = '<div class="urow"><span class="u1">' + escapeHtml(e.message) + '</span></div>'; }
}
$('#acctClose').onclick = $('#acctCancel').onclick = () => $('#acctOverlay').classList.remove('show');
$('#acctOverlay').onclick = e => { if (e.target === $('#acctOverlay')) $('#acctOverlay').classList.remove('show'); };
$('#renameBtn').onclick = () => openAcct('rename');
$('#pwdBtn').onclick = () => openAcct('pwd');
$('#adminBtn').onclick = () => openAcct('admin');

$('#acctSave').onclick = async () => {
  try {
    if (acctMode === 'rename') {
      const name = $('#newName').value.trim();
      if (!name) return toast('请填写新用户名');
      const d = await api('/api/me/username', { method: 'POST', body: JSON.stringify({ username: name }) });
      me = d.user; renderAccount(); $('#acctOverlay').classList.remove('show');
      toast('用户名已更新为「' + me.username + '」，30 天后可再次修改');
    } else if (acctMode === 'pwd') {
      const oldPassword = $('#oldPass').value, newPassword = $('#newPass').value;
      if (!oldPassword || !newPassword) return toast('请填写原密码与新密码');
      await api('/api/me/password', { method: 'POST', body: JSON.stringify({ oldPassword, newPassword }) });
      $('#acctOverlay').classList.remove('show');
      toast('密码已修改，其他设备需重新登录');
    }
  } catch (e) {
    if (e.status === 429 && e.data && e.data.canRenameAt) {
      toast('用户名每 30 天只能修改一次，下次可修改：' + fmtDay(new Date(e.data.canRenameAt)));
    } else toast(e.message);
  }
};
$('#logoutBtn').onclick = async () => {
  if (!confirm('确定退出登录吗？')) return;
  await fetch('/api/logout', { method: 'POST' });
  location.reload();
};

/* ============ 视图状态与渲染 ============ */
const state = { status: 'all', tag: 'all', search: '', sort: 'deadline', view: 'list', dateFilter: null };
let calMonth = new Date();

function filteredList() {
  const now = Date.now();
  return tasks.filter(t => {
    if (state.status === 'pending' && t.completed) return false;
    if (state.status === 'completed' && !t.completed) return false;
    if (state.status === 'overdue' && !(!t.completed && t.due && new Date(t.due).getTime() < now)) return false;
    if (state.tag !== 'all' && !(t.tags || []).includes(state.tag)) return false;
    if (state.dateFilter) { if (!t.due || fmtDay(new Date(t.due)) !== state.dateFilter) return false; }
    if (state.search) { const q = state.search.toLowerCase(); if (!(t.title + ' ' + t.desc + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q)) return false; }
    return true;
  });
}
function sortedList(list) {
  const PW = { high: 2, mid: 1, low: 0 };
  const cmp = (a, b) => {
    if (state.sort === 'priority') return (PW[b.priority] || 0) - (PW[a.priority] || 0);
    if (state.sort === 'created') return (b.created || 0) - (a.created || 0);
    // 默认（含 deadline）：按截止时间升序，无截止时间的排最后
    return (a.due ? new Date(a.due).getTime() : Infinity) - (b.due ? new Date(b.due).getTime() : Infinity);
  };
  return list.sort((a, b) => a.completed !== b.completed ? (a.completed ? 1 : -1) : cmp(a, b));
}
function render() {
  const now = Date.now();
  $('#statAll').textContent = tasks.length;
  $('#statPending').textContent = tasks.filter(t => !t.completed).length;
  $('#statOverdue').textContent = tasks.filter(t => !t.completed && t.due && new Date(t.due).getTime() < now).length;
  $('#statDone').textContent = tasks.filter(t => t.completed).length;

  const tagbar = $('#tagbar'); tagbar.innerHTML = '<span class="tagtitle">标签筛选：</span>';
  const chip = (v, label, active, fn) => { const b = document.createElement('button'); b.className = 'chip' + (active ? ' active' : ''); b.textContent = label; b.onclick = fn; tagbar.appendChild(b); };
  chip('all', '全部', state.tag === 'all', () => { state.tag = 'all'; render(); });
  [...new Set(tasks.flatMap(t => t.tags || []))].sort().forEach(t => chip(t, '#' + t, state.tag === t, () => { state.tag = t; render(); }));

  const df = $('#dateFilter');
  if (state.dateFilter) { df.classList.add('show'); $('#dateFilterText').textContent = '📅 仅显示 ' + state.dateFilter + ' 的任务　点击清除 ✕'; }
  else df.classList.remove('show');

  const conflict = findConflicts(tasks);
  if (conflict.length) { $('#conflictList').innerHTML = '<ul>' + conflict.map(c => '<li>' + escapeHtml(c.day) + '：' + escapeHtml(c.reason) + '</li>').join('') + '</ul>'; $('#conflictBanner').classList.add('show'); }
  else $('#conflictBanner').classList.remove('show');

  const list = sortedList(filteredList());
  $('#list').style.display = state.view === 'list' ? 'flex' : 'none';
  $('#calendar').classList.toggle('show', state.view === 'calendar');
  if (state.view === 'list') renderList(list); else renderCalendar(conflict);
}
function renderList(list) {
  const box = $('#list');
  if (!tasks.length) {
    box.innerHTML = '<div class="empty"><div class="big">📋</div><div>这是 ' + escapeHtml(me.username) + ' 的私人日程，目前还没有任务</div><div class="hint">点击右上角「＋ 新建任务」开始记录吧，只有你自己能看到这些内容</div></div>';
    return;
  }
  if (!list.length) { box.innerHTML = '<div class="empty"><div class="big">🗂️</div><div>没有符合条件的任务</div><div class="hint">调整筛选条件，或点击「新建任务」添加一个吧</div></div>'; return; }
  const now = Date.now();
  box.innerHTML = list.map(t => {
    const due = relativeDue(t.due);
    const late = !t.completed && t.due && new Date(t.due).getTime() < now;
    const pc = t.priority === 'high' ? 'b-high' : (t.priority === 'mid' ? 'b-mid' : 'b-low');
    const lead = t.remindLead !== null && t.remindLead !== undefined && t.remindLead !== '';
    return `<div class="task ${t.completed ? 'completed' : ''} ${late ? 'overdue' : ''}">
      <div class="check ${t.completed ? 'done' : ''}" data-act="toggle" data-id="${t.id}" title="标记完成/未完成">${t.completed ? '✓' : ''}</div>
      <div class="t-body">
        <h3 class="t-title">${escapeHtml(t.title)}</h3>
        ${t.desc ? `<p class="t-desc">${escapeHtml(t.desc)}</p>` : ''}
        <div class="badges">
          <span class="badge ${pc}">优先级 · ${PL[t.priority] || '中'}</span>
          <span class="badge b-date ${due.cls}">📅 ${escapeHtml(due.label)}</span>
          ${lead ? `<span class="badge b-remind">🔔 ${Number(t.remindLead) === 0 ? '截止时' : (Number(t.remindLead) >= 1440 ? '提前' + (t.remindLead / 1440) + '天' : (Number(t.remindLead) >= 60 ? '提前' + (t.remindLead / 60) + '小时' : '提前' + t.remindLead + '分钟'))}</span>` : ''}
          ${t.repeat !== 'none' ? `<span class="badge b-repeat">🔁 ${({ daily: '每天', weekly: '每周', monthly: '每月' }[t.repeat] || '')}</span>` : ''}
          ${t.source && t.source !== 'text' ? `<span class="badge b-src">${t.source === 'voice' ? '🎤 语音' : '🖼️ 图片'}</span>` : ''}
        </div>
        ${(t.tags || []).length ? `<div class="t-tags">${t.tags.map(x => `<span class="t-tag">#${escapeHtml(x)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="t-actions"><button class="iconbtn" data-act="ics" data-id="${t.id}" title="加入手机日历">📅</button><button class="iconbtn" data-act="edit" data-id="${t.id}" title="编辑">✎</button><button class="iconbtn del" data-act="delete" data-id="${t.id}" title="删除">🗑</button></div>
    </div>`;
  }).join('');
}
function renderCalendar(conflict) {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const conflictDays = new Set(conflict.map(c => c.day));
  let html = `<div class="cal-head"><h2>${y} 年 ${m + 1} 月</h2><div class="nav"><button class="cal-nav" id="calPrev">‹ 上月</button><button class="cal-nav" id="calToday">今天</button><button class="cal-nav" id="calNext">下月 ›</button></div></div><div class="cal-grid">`;
  ['一', '二', '三', '四', '五', '六', '日'].forEach(w => html += `<div class="cal-wd">周${w}</div>`);
  for (let i = 0; i < offset; i++) html += '<div class="cal-cell blank"></div>';
  const todayKey = fmtDay(new Date());
  for (let d = 1; d <= days; d++) {
    const key = fmtDay(new Date(y, m, d));
    const dayTasks = sortedList(tasks.filter(t => t.due && fmtDay(new Date(t.due)) === key));
    html += `<div class="cal-cell ${key === todayKey ? 'today' : ''}" data-day="${key}">
      <div class="dnum">${d}${conflictDays.has(key) ? '<span class="cdot" title="安排冲突"></span>' : ''}</div>
      ${dayTasks.slice(0, 3).map(t => `<div class="cal-item ${t.completed ? 'done' : ''}" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</div>`).join('')}
      ${dayTasks.length > 3 ? `<div class="cal-more">+${dayTasks.length - 3} 项</div>` : ''}
    </div>`;
  }
  html += '</div>'; $('#calendar').innerHTML = html;
  $('#calPrev').onclick = () => { calMonth = new Date(y, m - 1, 1); render(); };
  $('#calNext').onclick = () => { calMonth = new Date(y, m + 1, 1); render(); };
  $('#calToday').onclick = () => { calMonth = new Date(); render(); };
  $$('#calendar .cal-cell[data-day]').forEach(c => c.onclick = () => { state.dateFilter = c.dataset.day; state.view = 'list'; $$('.viewtoggle button').forEach(b => b.classList.toggle('active', b.dataset.view === 'list')); render(); });
}

/* ============ 弹窗与表单 ============ */
function openModal(task) {
  $('#modalTitle').textContent = task ? '编辑任务' : '新建任务';
  $('#editId').value = task ? task.id : '';
  $('#fTitle').value = task ? task.title : '';
  $('#fDesc').value = task ? task.desc : '';
  $('#fTags').value = task ? (task.tags || []).join(', ') : '';
  $('#fDueText').value = ''; $('#fDuePicker').value = task && task.due ? task.due : '';
  $('#fRemind').value = task && task.remindLead !== null && task.remindLead !== undefined ? String(task.remindLead) : '';
  $('#fRepeat').value = task && task.repeat ? task.repeat : 'none';
  const p = task ? task.priority : 'mid'; $$('input[name=priority]').forEach(r => r.checked = r.value === p); syncPriority(); updatePreview();
  $('#recog').classList.remove('show'); $('#overlay').classList.add('show'); setTimeout(() => $('#fTitle').focus(), 50);
}
function closeModal() { $('#overlay').classList.remove('show'); }
function syncPriority() { $$('#segPriority label').forEach(l => { const r = l.querySelector('input'); l.classList.toggle('sel-high', r.value === 'high' && r.checked); l.classList.toggle('sel-mid', r.value === 'mid' && r.checked); l.classList.toggle('sel-low', r.value === 'low' && r.checked); }); }
function updatePreview() {
  const txt = $('#fDueText').value.trim(), pv = $('#duePreview');
  const t = tasks.find(x => x.id === $('#editId').value);
  if (!txt) { pv.className = 'preview'; pv.textContent = ''; return; }
  const r = parseNaturalTime(txt, t ? t.due : null);
  if (r) { pv.className = 'preview ok'; pv.textContent = '✓ 解析为：' + fmt(r.date) + '（' + WD[r.date.getDay()] + '）'; $('#fDuePicker').value = fmtInput(r.date); }
  else { pv.className = 'preview err'; pv.textContent = '✗ 无法识别，请使用“明天 18:00”这类表达，或用右侧日期选择器'; }
}

/* ============ 语音 / 图片识别 ============ */
function showRecognition(text, source, loading) {
  const box = $('#recog'); box.classList.add('show');
  $('#recogTitle').textContent = loading ? '识别中…' : (source === 'voice' ? '🎤 语音识别结果 · 请确认' : '🖼️ 图片文字识别结果 · 请确认');
  $('#recogRaw').textContent = text;
  if (loading) { $('#recogTask').value = ''; $('#recogTime').value = ''; $('#recogPreview').className = 'preview'; $('#recogPreview').textContent = ''; return; }
  const ex = extractFromText(text);
  $('#recogTask').value = ex.title; $('#recogTime').value = ex.timeText;
  const pv = $('#recogPreview');
  if (ex.parsed) { pv.className = 'preview ok'; pv.textContent = '✓ 时间解析：' + fmt(ex.parsed.date) + '（' + WD[ex.parsed.date.getDay()] + '）'; }
  else { pv.className = 'preview err'; pv.textContent = '⚠ 未识别到时间，可手动输入时间表达'; }
}
$('#voiceBtn').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('当前浏览器不支持语音识别，请使用 Chrome / Edge'); return; }
  const rec = new SR(); rec.lang = 'zh-CN'; rec.interimResults = false;
  rec.onresult = e => showRecognition(e.results[0][0].transcript, 'voice', false);
  rec.onerror = e => toast('语音识别失败：' + e.error);
  rec.onstart = () => toast('请开始说出任务…');
  rec.start();
};
$('#imageBtn').onclick = () => $('#imageFile').click();
$('#imageFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  showRecognition('正在加载图片识别组件并识别文字，请稍候…', 'image', true);
  try {
    if (!window.Tesseract) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('CDN 加载失败')); document.head.appendChild(s); });
    const worker = await Tesseract.createWorker('chi_sim');
    const { data } = await worker.recognize(file); await worker.terminate();
    showRecognition(data.text || '（未识别到文字）', 'image', false);
  } catch (err) { $('#recog').classList.remove('show'); toast('图片识别需要联网加载组件，当前失败，请手动填写'); }
  e.target.value = '';
};
$('#recogCancel').onclick = () => $('#recog').classList.remove('show');
$('#recogFill').onclick = () => {
  $('#fTitle').value = $('#recogTask').value.trim() || $('#fTitle').value;
  $('#fDueText').value = $('#recogTime').value.trim();
  updatePreview();
  $('#recog').classList.remove('show');
  toast('已填入表单，请核对后保存');
};

/* ============ 事件绑定 ============ */
$('#addBtn').onclick = () => openModal(null);
$('#closeModal').onclick = closeModal; $('#cancelModal').onclick = closeModal;
$('#overlay').onclick = e => { if (e.target === $('#overlay')) closeModal(); };
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  closeModal(); $('#acctOverlay').classList.remove('show');
});
$$('input[name=priority]').forEach(r => r.onchange = syncPriority);
$('#fDueText').addEventListener('input', updatePreview);
$('#fDuePicker').addEventListener('change', () => { $('#fDueText').value = ''; $('#duePreview').className = 'preview'; });
$('#tagSuggest').onclick = e => { if (e.target.tagName === 'SPAN') { const inp = $('#fTags'), cur = inp.value.split(/[,，]/).map(x => x.trim()).filter(Boolean), tag = e.target.textContent; if (!cur.includes(tag)) cur.push(tag); inp.value = cur.join(', '); } };

$('#saveBtn').onclick = () => {
  const title = $('#fTitle').value.trim(); if (!title) { toast('请填写任务标题'); $('#fTitle').focus(); return; }
  const txt = $('#fDueText').value.trim(), editId = $('#editId').value;
  const old = tasks.find(x => x.id === editId);
  let due = $('#fDuePicker').value || null;
  if (txt) { const r = parseNaturalTime(txt, old ? old.due : null); if (!r) { toast('时间格式无法识别，请检查或清空后重新选择'); return; } due = fmtInput(r.date); }
  const data = {
    title, desc: $('#fDesc').value.trim(), due, priority: ($('input[name=priority]:checked') || {}).value || 'mid',
    tags: $('#fTags').value.split(/[,，]/).map(x => x.trim()).filter(Boolean),
    remindLead: $('#fRemind').value === '' ? null : Number($('#fRemind').value),
    repeat: $('#fRepeat').value || 'none'
  };
  if (old) Object.assign(old, data);
  else tasks.push({ id: uid(), ...data, completed: false, created: Date.now(), source: 'text', nextGenerated: false });
  saveTasks(); closeModal(); render(); toast(old ? '任务已更新，提醒已按新时间重新安排' : '任务已创建（仅自己可见）');
};

$('#list').addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const id = el.dataset.id, act = el.dataset.act, t = tasks.find(x => x.id === id); if (!t) return;
  if (act === 'toggle') {
    t.completed = !t.completed;
    if (t.completed && t.repeat && t.repeat !== 'none' && !t.nextGenerated) {
      if (t.due) {
        tasks.push({ ...t, id: uid(), due: nextDue(t.due, t.repeat), completed: false, created: Date.now(), nextGenerated: false, source: t.source });
        t.nextGenerated = true; toast('已完成，并自动生成下一次任务');
      } else toast('已标记完成（未设置截止时间，无法生成下一次）');
    } else toast(t.completed ? '已标记完成' : '已恢复为进行中');
  }
  if (act === 'edit') { openModal(t); return; }
  if (act === 'ics') {
    if (!t.due) { toast('该任务没有截止时间，请先编辑设置时间'); return; }
    downloadICS([t], t.title); return;
  }
  if (act === 'delete') {
    if (!confirm('确定删除任务「' + t.title + '」吗？此操作不可撤销。')) return;
    tasks = tasks.filter(x => x.id !== id); toast('任务已删除');
  }
  saveTasks(); render();
});

$('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; $$('.tab').forEach(x => x.classList.remove('active')); b.classList.add('active'); state.status = b.dataset.status; render(); });
$$('.viewtoggle button').forEach(b => b.onclick = () => { $$('.viewtoggle button').forEach(x => x.classList.remove('active')); b.classList.add('active'); state.view = b.dataset.view; render(); });
$('#dateFilter').onclick = () => { state.dateFilter = null; render(); };
$('#search').addEventListener('input', e => { state.search = e.target.value.trim(); render(); });
$('#sortBy').addEventListener('change', e => { state.sort = e.target.value; render(); });
$('#exportIcs').onclick = () => downloadICS(sortedList(filteredList()), 'smart-todo-日历');

/* ============ 数据备份 / 恢复 ============ */
$('#backupBtn').onclick = () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'smart-todo-backup.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('备份文件已下载');
};
$('#restoreBtn').onclick = () => $('#restoreFile').click();
$('#restoreFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const arr = JSON.parse(r.result);
      if (!Array.isArray(arr)) throw new Error('bad');
      tasks = arr.map(normalize); saveTasks(); render();
      toast('已导入 ' + tasks.length + ' 条任务到当前账户');
    } catch (err) { toast('备份文件格式不正确'); }
  };
  r.readAsText(f); e.target.value = '';
};

/* ============ 登录 / 注册交互 ============ */
$$('.atab').forEach(b => b.onclick = () => {
  $$('.atab').forEach(x => x.classList.remove('active')); b.classList.add('active');
  const isLogin = b.dataset.mode === 'login';
  $('#loginForm').style.display = isLogin ? 'block' : 'none';
  $('#registerForm').style.display = isLogin ? 'none' : 'block';
  authError('');
});
$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  authError('');
  try {
    await api('/api/login', { method: 'POST', body: JSON.stringify({ username: $('#loginName').value.trim(), password: $('#loginPass').value }) });
    await boot();
  } catch (err) { authError(err.message); }
};
$('#registerForm').onsubmit = async e => {
  e.preventDefault();
  authError('');
  const name = $('#regName').value.trim(), p1 = $('#regPass').value, p2 = $('#regPass2').value;
  if (p1 !== p2) return authError('两次输入的密码不一致');
  try {
    const d = await api('/api/register', { method: 'POST', body: JSON.stringify({ username: name, password: p1 }) });
    const tip = d.isFirstAdmin ? '注册成功，你是首个用户，已自动获得管理员身份' : '注册成功，已为你分配 UID';
    await boot();
    toast(tip + '：' + d.user.uid);
  } catch (err) { authError(err.message); }
};

/* ============ 启动 ============ */
async function boot() {
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (!r.ok) { showAuth(); return; }
    const d = await r.json();
    me = d.user;
    const tr = await fetch('/api/tasks', { credentials: 'same-origin' });
    const td = await tr.json();
    tasks = (td.tasks || []).map(normalize);
    $('#auth').style.display = 'none';
    $('#app').style.display = 'block';
    renderAccount();
    updatePermBtn();
    render();
    scheduleReminders();
  } catch (e) { showAuth(); }
}

boot();
setInterval(() => { if (me) scheduleReminders(); }, 60000);
