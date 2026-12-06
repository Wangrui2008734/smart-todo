/* ================= 基础工具 ================= */
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const pad = n => String(n).padStart(2, '0');
const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const fmtInput = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
const fmtDay = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 2600); }

/* 内联图标（避免 emoji 字体缺失时出现方块） */
const ICO = {
  cal: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20h4L20 8l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
  doc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h6M10 16h6"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
};

/* ================= 自然语言时间解析 ================= */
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
/* 周 / 星期 / 礼拜 解析：支持 下下周、下下下周一、上周五、本周日、周三、礼拜天 */
function parseWeekExpr(text, now) {
  const m = String(text || '').match(/(下{1,10}|上{1,10}|本|这)?\s*(?:周|星期|礼拜)\s*([一二两三四五六日天1-7])?/);
  if (!m) return null;
  const prefix = m[1] || '', dayChar = m[2];
  if (!prefix && !dayChar) return null;   // 只有「周」字，可能是“周末/周报”，不当时间
  const base = new Date(now); base.setHours(0, 0, 0, 0);
  const monday = new Date(base); monday.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  const wd = dayChar ? (weekNum(dayChar) === 0 ? 6 : weekNum(dayChar) - 1) : null; // 周一=0 … 周日=6
  if (prefix.startsWith('下') || prefix.startsWith('上')) {
    const weeks = prefix.length * (prefix.startsWith('上') ? -1 : 1);
    if (wd === null) { const t = new Date(base); t.setDate(base.getDate() + 7 * weeks); return t; }
    const t = new Date(monday); t.setDate(monday.getDate() + 7 * weeks + wd); return t;
  }
  if (prefix === '本' || prefix === '这') {
    if (wd === null) return new Date(base);
    const t = new Date(monday); t.setDate(monday.getDate() + wd); return t;
  }
  const t = new Date(base);
  t.setDate(base.getDate() + ((wd - ((base.getDay() + 6) % 7) + 7) % 7));
  return t;
}

function parseNaturalTime(input, base) {
  if (!input || !input.trim()) return null;
  const raw = input.trim(), now = new Date();
  let d = base ? new Date(base) : new Date(now), matched = false, keepClock = false;
  let m = raw.match(/^(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?:\s*[T\s]\s*(\d{1,2})\s*:?\s*(\d{2})?)?$/);
  if (m) { d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 18), +(m[5] || 0), 0, 0); return { date: d }; }
  m = raw.match(/^(\d{1,2})\s*[-/.]\s*(\d{1,2})(?:\s*[T\s]\s*(\d{1,2})\s*:?\s*(\d{2})?)?$/);
  if (m) { d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +(m[4] ?? 18), +(m[5] || 0), 0, 0); if (d < now) d.setFullYear(d.getFullYear() + 1); return { date: d }; }
  m = raw.match(/^(推迟|延后|延迟|提前)\s*(.+)$/);
  if (m) { const amt = parseAmount(m[2]); if (amt) { const sign = m[1] === '提前' ? -1 : 1, b = base ? new Date(base) : new Date(now); const ms = { 分钟: 60000, 小时: 3600000, 天: 86400000, 周: 604800000, 星期: 604800000 }[amt.u]; b.setTime(b.getTime() + sign * amt.n * ms); return { date: b }; } }
  let period = null;
  const kw = raw.replace(/[\s　]+/g, '');
  if (/凌晨/.test(kw)) period = '凌晨'; else if (/晚上|晚|夜里|夜晚/.test(kw)) period = '晚上'; else if (/傍晚/.test(kw)) period = '傍晚';
  else if (/下午/.test(kw)) period = '下午'; else if (/中午/.test(kw)) period = '中午'; else if (/早上|早晨|上午|早/.test(kw)) period = '早上';
  if (/大后天/.test(kw)) { d.setDate(d.getDate() + 3); matched = true; }
  else if (/后天/.test(kw)) { d.setDate(d.getDate() + 2); matched = true; }
  else if (/明晚|明早|明天|明日|明儿/.test(kw)) { d.setDate(d.getDate() + 1); matched = true; }
  else if (/今晚|今早|今天|今日|当日|当天/.test(kw)) { matched = true; }
  else if (parseWeekExpr(kw, now)) { d = parseWeekExpr(kw, now); matched = true; }
  else {
    let x = raw.match(/(\d+)\s*天后/); if (x) { d.setDate(d.getDate() + parseInt(x[1])); matched = true; }
    // 「20分钟后 / 半小时后 / 两个小时后」
    if (!matched) {
      x = raw.match(/(\d+(?:\.\d+)?|半)\s*个?\s*(分钟|小时)\s*(?:后|以后|之后)/);
      if (x) {
        const n = x[1] === '半' ? 0.5 : parseFloat(x[1]);
        const unit = x[2] === '分钟' ? 60000 : 3600000;
        d = new Date(now.getTime() + n * unit); matched = true; keepClock = true;
      }
    }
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
  if (hour !== null) d.setHours(hour, minute, 0, 0);
  else if (!keepClock) d.setHours(18, 0, 0, 0); // 只有日期没有钟点时默认 18:00
  if (!matched && !hasTime) return null;
  return { date: d };
}

/* ================= 从自然语言里提取「标题」与「时间」 ================= */
// 时间片段的匹配规则（顺序从具体到宽泛；长表达式在前，避免被短规则截断）
const TIME_RES = [
  /\d{4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}(?:\s*[T\s]\s*\d{1,2}\s*:?\s*\d{2})?/g,
  /\d{1,2}\s*[-/.]\s*\d{1,2}(?:\s*[T\s]\s*\d{1,2}\s*:?\s*\d{2})?/g,
  /(?:大后天|后天|明天|明晚|明早|今日|今天|今晚|今早|当日|当天)/g,
  // 「下下周 / 下下周六 / 上周五 / 本周日 / 周三 / 礼拜天」整体匹配（下可重复多次）
  /(?:(?:下{1,10}|上{1,10}|本|这)\s*(?:周|星期|礼拜)(?:\s*[一二两三四五六日天1-7])?)|(?:(?:周|星期|礼拜)\s*[一二两三四五六日天1-7])/g,
  /\d{1,2}\s*月\s*\d{1,2}\s*[日号]/g,
  /\d+\s*个?\s*(?:天|日|周|星期|月)\s*(?:后|以后|之后)/g,
  /(?:\d+(?:\.\d+)?|半)\s*个?\s*(?:小时|分钟)\s*(?:后|以后|之后)/g,
  /(?:凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|夜里|夜晚)/g,
  /\d{1,2}\s*[:：]\s*\d{2}/g,
  /\d{1,2}\s*[点時时](?:\s*\d{1,2}\s*分?|\s*半)?/g,
  /[一二两三四五六七八九十]+\s*[点時时](?:\s*\d{1,2}\s*分?|\s*半)?/g
];

/* 语音识别常把「下下周三」念成「下，下周三」「下 下周三」，先合并再解析 */
function normalizeSpokenText(s) {
  let t = String(s || '');
  for (let i = 0; i < 4; i++) {
    t = t.replace(/(下)[\s，,、。·．；;]+(?=下|周|星期|礼拜)/g, '$1');
    t = t.replace(/(下)[\s，,、。·．；;]+(?=下)/g, '$1');
  }
  t = t.replace(/(周|星期|礼拜)\s+(?=[一二两三四五六日天1-7])/g, '$1');
  t = t.replace(/([下本这上])\s+(?=(?:周|星期|礼拜))/g, '$1');
  return t;
}

function extractFromText(text) {
  const raw = normalizeSpokenText(text);
  // 1) 收集所有时间片段及其位置
  const hits = [];
  TIME_RES.forEach(re => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0] && m[0].trim()) hits.push({ s: m.index, e: m.index + m[0].length });
      if (m.index === re.lastIndex) re.lastIndex++; // 防止零长度死循环
    }
  });
  // 2) 按位置排序，合并重叠/相邻片段（"下周六" + "下午" + "3点" → 一整串）
  hits.sort((a, b) => a.s - b.s || b.e - a.e);
  const merged = [];
  hits.forEach(h => {
    const last = merged[merged.length - 1];
    if (last && h.s <= last.e) last.e = Math.max(last.e, h.e);
    else merged.push({ s: h.s, e: h.e });
  });
  // 3) 时间串整体拼接（中文不需要空格），原文中这些片段一并剔除
  const timeText = merged.map(h => raw.slice(h.s, h.e).trim()).join('').replace(/\s+/g, '');
  let rest = '', cursor = 0;
  merged.forEach(h => { rest += raw.slice(cursor, h.s) + ' '; cursor = h.e; });
  rest += raw.slice(cursor);
  // 4) 清理标题里的残留虚词与标点
  let title = rest.replace(/[，,。！!？?、；;：:\s　]+/g, ' ').trim();
  title = title.replace(/^(?:的|在|于)\s*/, '').replace(/\s*(?:的|吧|呢|啊)$/, '').trim();
  if (!title) title = raw.trim();
  // 5) 统计「下」的个数，用于向用户解释「几个下 = 几周后」
  const downMatch = timeText.match(/(下{1,10})\s*(?:周|星期|礼拜)/);
  const weeksAhead = downMatch ? downMatch[1].length : 0;
  return { title, timeText, weeksAhead, parsed: timeText ? parseNaturalTime(timeText, null) : null };
}

/* ================= 时间与重复 ================= */
const PL = { high: '高', mid: '中', low: '低' };
function reminderText(m) {
  if (m === null || m === undefined || m === '') return '';
  let n = Number(m);
  if (n === 0) return '截止时';
  const d = Math.floor(n / 1440), h = Math.floor((n % 1440) / 60), mi = n % 60;
  const parts = [];
  if (d) parts.push(d + ' 天');
  if (h) parts.push(h + ' 小时');
  if (mi) parts.push(mi + ' 分钟');
  return '提前 ' + parts.join(' ');
}
function remindAt(t) { return (t.due && t.remindLead !== null && t.remindLead !== undefined && t.remindLead !== '') ? new Date(new Date(t.due).getTime() - Number(t.remindLead) * 60000) : null; }
function relativeDue(text) {
  if (!text) return { label: '未设置时间', cls: '' };
  const d = new Date(text), days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  const rel = days < 0 ? '已逾期 ' + Math.abs(days) + ' 天' : (days === 0 ? '今天截止' : (days === 1 ? '明天截止' : '剩余 ' + days + ' 天'));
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

/* ================= 日历 ICS 导出 ================= */
const icsTs = d => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + '00Z';
const icsEsc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ICS_FREQ = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY' };

// 生成日历文件：一个事件挂两个闹钟（提前 N 分钟 + 截止时刻），交给系统日历负责提醒
function buildICS(list, calName) {
  const stamp = icsTs(new Date());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SmartTodo//zh-CN',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (calName) lines.push('X-WR-CALNAME:' + icsEsc(calName));
  list.forEach(t => {
    if (!t.due) return;
    const start = new Date(t.due), end = new Date(start.getTime() + 30 * 60000);
    const lead = (t.remindLead !== null && t.remindLead !== undefined) ? Number(t.remindLead) : 10;
    lines.push('BEGIN:VEVENT',
      'UID:' + t.id + '@smart-todo',
      'DTSTAMP:' + stamp,
      'DTSTART:' + icsTs(start),
      'DTEND:' + icsTs(end),
      'SUMMARY:' + icsEsc(t.title),
      'STATUS:CONFIRMED',
      'SEQUENCE:0',
      'TRANSP:OPAQUE');
    if (t.desc) lines.push('DESCRIPTION:' + icsEsc(t.desc));
    if (t.tags && t.tags.length) lines.push('CATEGORIES:' + t.tags.map(icsEsc).join(','));
    if (t.priority === 'high') lines.push('PRIORITY:1');
    if (t.repeat && t.repeat !== 'none') lines.push('RRULE:FREQ=' + ICS_FREQ[t.repeat] + ';INTERVAL=1');
    // 预提醒：一次性任务用「绝对时刻」，避免部分日历把 -PT30M 显示成「30 分钟后」
    if (lead > 0) {
      if (t.repeat && t.repeat !== 'none') {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER;RELATED=START:-PT' + lead + 'M',
          'DESCRIPTION:' + icsEsc('还有 ' + lead + ' 分钟：' + t.title), 'END:VALARM');
      } else {
        const alarmAt = new Date(start.getTime() - lead * 60000);
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER;VALUE=DATE-TIME:' + icsTs(alarmAt),
          'DESCRIPTION:' + icsEsc('还有 ' + lead + ' 分钟：' + t.title), 'END:VALARM');
      }
    }
    // 截止时刻：显式声明相对开始时间，避免被当成「相对结束时间」
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER;RELATED=START:PT0M',
      'DESCRIPTION:' + icsEsc('日程提醒：' + t.title), 'END:VALARM');
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
// 下载后给出导入指引：各平台入口不同，用户最容易卡在这一步
function icsGuideTip() {
  toast('已下载 .ics：iPhone 用「文件」打开→添加到日历；安卓用日历 App 打开；电脑双击导入');
}
function downloadICS(list, name) {
  const valid = list.filter(t => t.due);
  if (!valid.length) { toast('所选日程都没有截止时间，无法加入日历'); return; }
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '_');
  const blob = new Blob([buildICS(valid, name)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = safe + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  icsGuideTip();
}
function downloadJSON(data, name) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ================= 登录态 / API ================= */
let me = null, tasks = [], fired = {}, timers = [];
const FIRED_KEY = 'smart-todo-fired';
const ASKED_KEY = 'smart-todo-asked-perm';
try {
  const saved = JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
  const cut = Date.now() - 7 * 86400000;
  Object.keys(saved).forEach(k => { if (saved[k] > cut) fired[k] = saved[k]; });
} catch (e) {}
function saveFired() { try { localStorage.setItem(FIRED_KEY, JSON.stringify(fired)); } catch (e) {} }

async function api(url, opts = {}) {
  const res = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
  let data = {};
  try { data = await res.json(); } catch (e) { }
  if (res.status === 401 && url !== '/api/login') { showAuth('登录状态已失效，请重新登录'); throw new Error('未登录'); }
  if (!res.ok) { const err = new Error(data.error || ('请求失败 ' + res.status)); err.status = res.status; err.data = data; throw err; }
  return data;
}
function showAuth(msg) { $('#app').style.display = 'none'; $('#auth').style.display = 'flex'; if (msg) authError(msg); }
function authError(msg) { const el = $('#authError'); if (!msg) { el.classList.remove('show'); el.textContent = ''; return; } el.textContent = msg; el.classList.add('show'); }

function normalize(t) { return { remindLead: null, repeat: 'none', source: 'text', nextGenerated: false, tags: [], completed: false, deleted: false, ...t, tags: Array.isArray(t.tags) ? t.tags : [] }; }

let saveTimer = null, saving = false;
function saveTasks() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (saving) { saveTasks(); return; }
    saving = true;
    try { await api('/api/tasks', { method: 'PUT', body: JSON.stringify({ tasks }) }); }
    catch (e) { if (e.status !== 401) toast('保存失败：' + e.message); }
    finally { saving = false; }
    scheduleReminders();
  }, 260);
  scheduleReminders();
}

/* ================= 浏览器提醒 ================= */
function updatePermBtn() {
  const ok = 'Notification' in window && Notification.permission === 'granted';
  $('#permBtn').textContent = ok ? '提醒已开启' : '开启浏览器提醒';
}
async function notifyUser(title, body) {
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    if (reg && reg.showNotification) {
      reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', lang: 'zh-CN', tag: title + body });
      return;
    }
  } catch (e) {}
  try { new Notification(title, { body, icon: 'icon-192.png' }); }
  catch (e) { toast(title + '　' + body); }
}

function scheduleReminders() {
  timers.forEach(clearTimeout); timers = [];
  // 权限请求时机：等用户真的创建了带时间的日程再问，通过率最高
  if ('Notification' in window && Notification.permission === 'default' && !localStorage.getItem(ASKED_KEY)) {
    const upcoming = tasks.some(t => !t.completed && !t.deleted && remindAt(t) && remindAt(t).getTime() > Date.now());
    if (upcoming) {
      localStorage.setItem(ASKED_KEY, '1');
      Notification.requestPermission().then(() => { updatePermBtn(); scheduleReminders(); });
    }
  }
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  tasks.forEach(t => {
    if (t.completed || t.deleted) return;
    const ra = remindAt(t); if (!ra) return;
    const key = t.id + '|' + t.due, ms = ra.getTime() - Date.now();
    if (fired[key] || ms <= 0 || ms > 2147483647) return;
    timers.push(setTimeout(() => {
      notifyUser('⏰ 日程提醒：' + t.title, '截止：' + fmt(new Date(t.due)) + '　优先级：' + (PL[t.priority] || '中'));
      fired[key] = Date.now(); saveFired(); render();
    }, ms));
  });
}

// 错过补偿：页面关着时到点的提醒，打开后 24 小时内补报一次
function compensateMissed() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const now = Date.now(), day = 86400000;
  const missed = tasks.filter(t => {
    if (t.completed || t.deleted) return false;
    const ra = remindAt(t); if (!ra) return false;
    const key = t.id + '|' + t.due;
    return ra.getTime() <= now && now - ra.getTime() < day && !fired[key];
  });
  if (!missed.length) return;
  missed.forEach(t => { fired[t.id + '|' + t.due] = now; });
  saveFired();
  const names = missed.slice(0, 3).map(t => t.title).join('、') + (missed.length > 3 ? ' 等' : '');
  notifyUser('⏰ 有 ' + missed.length + ' 条提醒已错过', names + '（截止时间已过）');
  toast('有 ' + missed.length + ' 条提醒已错过，可在列表按「已逾期」查看');
}

setTimeout(() => { if (me) compensateMissed(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && me) compensateMissed(); });
$('#permBtn').onclick = async () => {
  if (!('Notification' in window)) { toast('当前浏览器不支持通知（iOS 请先“添加到主屏幕”）'); return; }
  const p = await Notification.requestPermission();
  updatePermBtn();
  if (p === 'granted') { toast('提醒已开启'); scheduleReminders(); } else toast('未获得通知权限');
};

/* ================= 账户 ================= */
function renderAccount() {
  $('#acctName').textContent = me.username;
  $('#acctUid').textContent = me.uid;
  $('#adminBadge').style.display = me.isAdmin ? 'inline-flex' : 'none';
  $('#adminBtn').style.display = me.isAdmin ? 'inline-block' : 'none';
}
let acctMode = 'rename';
function openAcct(mode) {
  acctMode = mode;
  $('#renamePane').style.display = mode === 'rename' ? 'block' : 'none';
  $('#pwdPane').style.display = mode === 'pwd' ? 'block' : 'none';
  $('#adminPane').style.display = mode === 'admin' ? 'block' : 'none';
  $('#acctSave').style.display = mode === 'admin' ? 'none' : 'inline-flex';
  $('#acctTitle').textContent = mode === 'rename' ? '修改用户名' : (mode === 'pwd' ? '修改密码' : '全部用户');
  if (mode === 'rename') {
    $('#curName').value = me.username;
    $('#newName').value = '';
    const ok = me.canRenameNow;
    $('#renameHint').textContent = ok ? '用户名每 30 天只能修改一次，保存后从今天重新计时。'
      : '用户名每 30 天只能修改一次，下次可修改：' + fmtDay(new Date(me.canRenameAt)) + '。';
    $('#newName').disabled = !ok;
    $('#acctSave').disabled = !ok;
  }
  if (mode === 'pwd') { $('#oldPass').value = ''; $('#newPass').value = ''; }
  $('#acctOverlay').classList.add('show');
  if (mode === 'admin') loadAdminUsers();
}
async function loadAdminUsers() {
  const box = $('#userList');
  box.innerHTML = '<div class="urow"><span>加载中…</span></div>';
  try {
    const d = await api('/api/admin/users');
    box.innerHTML = d.users.map(u =>
      '<div class="urow"><div><div>' + escapeHtml(u.username) + (u.isAdmin ? ' <span class="adm">管理员</span>' : '') + '</div>' +
      '<div class="u2">' + escapeHtml(u.uid) + '</div></div><div class="u2">' + u.taskCount + ' 项</div></div>'
    ).join('');
  } catch (e) { box.innerHTML = '<div class="urow"><span>' + escapeHtml(e.message) + '</span></div>'; }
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
      toast('用户名已更新，30 天后可再次修改');
    } else if (acctMode === 'pwd') {
      const oldPassword = $('#oldPass').value, newPassword = $('#newPass').value;
      if (!oldPassword || !newPassword) return toast('请填写原密码与新密码');
      await api('/api/me/password', { method: 'POST', body: JSON.stringify({ oldPassword, newPassword }) });
      $('#acctOverlay').classList.remove('show'); toast('密码已修改');
    }
  } catch (e) {
    if (e.status === 429 && e.data && e.data.canRenameAt) toast('下次可修改：' + fmtDay(new Date(e.data.canRenameAt)));
    else toast(e.message);
  }
};
$('#logoutBtn').onclick = async () => {
  if (!confirm('确定退出登录吗？')) return;
  await fetch('/api/logout', { method: 'POST' });
  location.reload();
};

/* ================= 状态 ================= */
const state = { view: 'list', status: 'all', priority: 'all', tag: 'all', search: '', sort: 'deadline', batch: false, sel: new Set(), dateFilter: null };
let calMonth = new Date();

const activeTasks = () => tasks.filter(t => !t.deleted);
const trashed = () => tasks.filter(t => t.deleted);

function statusMatch(t, st) {
  if (st === 'done') return !!t.completed;
  if (st === 'todo') return !t.completed;
  if (st === 'doing') {
    if (t.completed || !t.due) return false;
    return new Date(t.due).getTime() - Date.now() < 72 * 3600 * 1000;
  }
  return true;
}
function filteredList() {
  return activeTasks().filter(t => {
    if (!statusMatch(t, state.status)) return false;
    if (state.priority !== 'all' && t.priority !== state.priority) return false;
    if (state.tag !== 'all' && !(t.tags || []).includes(state.tag)) return false;
    if (state.dateFilter && (!t.due || fmtDay(new Date(t.due)) !== state.dateFilter)) return false;
    if (state.search) {
      const q = state.search.toLowerCase();
      if (!(t.title + ' ' + (t.desc || '') + ' ' + (t.tags || []).join(' ')).toLowerCase().includes(q)) return false;
    }
    return true;
  });
}
function sortedList(list) {
  const PW = { high: 2, mid: 1, low: 0 };
  const cmp = (a, b) => {
    if (state.sort === 'priority') return (PW[b.priority] || 0) - (PW[a.priority] || 0) || dueVal(a) - dueVal(b);
    if (state.sort === 'created') return (b.created || 0) - (a.created || 0);
    return dueVal(a) - dueVal(b);
  };
  const dueVal = t => t.due ? new Date(t.due).getTime() : Infinity;
  return list.slice().sort((a, b) => a.completed !== b.completed ? (a.completed ? 1 : -1) : cmp(a, b));
}

/* ================= 渲染 ================= */
function render() {
  const act = activeTasks();
  const undone = act.filter(t => !t.completed);
  $('#cntList').textContent = undone.length;
  $('#cntCal').textContent = act.filter(t => t.due && fmtDay(new Date(t.due)).slice(0, 7) === fmtDay(new Date(calMonth)).slice(0, 7)).length;
  $('#cntKanban').textContent = undone.length;
  $('#cntTrash').textContent = trashed().length;

  $$('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === state.view));

  const titles = {
    list: ['你还有 ' + undone.length + ' 项待办', '让 AI 帮你拆解、排序，或一句话批量添加。'],
    calendar: ['日历视图', '点击某一天，查看当天的日程安排。'],
    kanban: ['看板', '按优先级分列，一眼看清轻重缓急。'],
    stats: ['完成统计', '看看最近的进度与完成率。'],
    trash: ['垃圾箱', '删除的日程先放这里，可随时恢复。']
  };
  const t0 = titles[state.view] || titles.list;
  $('#headTitle').textContent = t0[0];
  $('#headSub').textContent = t0[1];

  // 标签下拉
  const tags = [...new Set(act.flatMap(t => t.tags || []))].sort();
  const tf = $('#tagFilter');
  if (tf.dataset.sig !== tags.join('|')) {
    tf.dataset.sig = tags.join('|');
    tf.innerHTML = '<option value="all">全部标签</option>' + tags.map(x => '<option value="' + escapeHtml(x) + '">#' + escapeHtml(x) + '</option>').join('');
  }
  tf.value = tags.includes(state.tag) ? state.tag : 'all';
  if (!tags.includes(state.tag)) state.tag = 'all';
  $('#priorityFilter').value = state.priority;
  $('#sortBy').value = state.sort;

  const showFilter = state.view === 'list' || state.view === 'kanban';
  document.querySelector('.filters').style.display = showFilter ? 'flex' : 'none';
  $('#batchBtn').style.display = state.view === 'list' ? 'inline-block' : 'none';
  $('#batchBar').classList.toggle('show', state.view === 'list' && state.batch);
  $('#batchBtn').classList.toggle('on', state.batch);
  if (state.batch) updateBatchBar();

  const view = $('#view');
  if (state.view === 'list') renderList(view);
  else if (state.view === 'kanban') renderKanban(view);
  else if (state.view === 'calendar') renderCalendar(view);
  else if (state.view === 'stats') renderStats(view);
  else renderTrash(view);
}

function emptyBox(icon, title, desc, btnId, btnText) {
  return '<div class="empty"><div class="ico">' + icon + '</div><h3>' + title + '</h3><p>' + desc + '</p>' +
    (btnId ? '<button class="btn btn-primary" id="' + btnId + '">' + btnText + '</button>' : '') + '</div>';
}
function renderList(box) {
  const list = sortedList(filteredList());
  if (!activeTasks().length) {
    box.innerHTML = emptyBox(ICO.doc, '还没有待办', '点右下角「新建日程」，或直接对我说一句话批量添加。', 'emptyAdd', '＋ 新建日程');
    $('#emptyAdd').onclick = () => openModal(null);
    return;
  }
  if (!list.length) {
    box.innerHTML = emptyBox(ICO.search, '没有符合条件的日程', '换个筛选条件试试，或者新建一条。', 'emptyAdd', '＋ 新建日程');
    $('#emptyAdd').onclick = () => openModal(null);
    return;
  }
  const now = Date.now();
  box.innerHTML = list.map(t => {
    const due = relativeDue(t.due);
    const late = !t.completed && t.due && new Date(t.due).getTime() < now;
    const pc = t.priority === 'high' ? 'b-high' : (t.priority === 'mid' ? 'b-mid' : 'b-low');
    const lead = t.remindLead !== null && t.remindLead !== undefined && t.remindLead !== '';
    const sel = state.sel.has(t.id);
    return `<div class="task ${t.completed ? 'completed' : ''} ${late ? 'overdue' : ''}">
      <button class="check ${state.batch ? (sel ? 'done' : '') : (t.completed ? 'done' : '')}" data-act="check" data-id="${t.id}" title="${state.batch ? '选择' : '标记完成'}">${state.batch ? (sel ? '✓' : '') : (t.completed ? '✓' : '')}</button>
      <div class="t-body">
        <h3 class="t-title">${escapeHtml(t.title)}</h3>
        ${t.desc ? `<p class="t-desc">${escapeHtml(t.desc)}</p>` : ''}
        <div class="meta">
          <span class="badge ${pc}">${PL[t.priority] || '中'}优先级</span>
          <span class="badge b-date ${due.cls}">${escapeHtml(due.label)}</span>
          ${lead ? `<span class="badge b-remind">${escapeHtml(reminderText(t.remindLead))}</span>` : ''}
          ${t.repeat !== 'none' ? `<span class="badge b-repeat">重复 · ${({ daily: '每天', weekly: '每周', monthly: '每月' }[t.repeat] || '')}</span>` : ''}
          ${t.source && t.source !== 'text' ? `<span class="badge b-src">${t.source === 'voice' ? '语音创建' : '图片创建'}</span>` : ''}
          ${(t.tags || []).map(x => `<span class="t-tag">#${escapeHtml(x)}</span>`).join('')}
        </div>
      </div>
      ${state.batch ? '' : `<div class="t-side"><div class="acts">
        <button class="iconbtn" data-act="ics" data-id="${t.id}" title="加入手机日历">${ICO.cal}</button>
        <button class="iconbtn" data-act="edit" data-id="${t.id}" title="编辑">${ICO.edit}</button>
        <button class="iconbtn del" data-act="delete" data-id="${t.id}" title="移入垃圾箱">${ICO.trash}</button>
      </div></div>`}
    </div>`;
  }).join('');
}

function renderKanban(box) {
  const cols = [
    { key: 'high', label: '高优先级', color: '#ff6b81' },
    { key: 'mid', label: '中优先级', color: '#ffb020' },
    { key: 'low', label: '低优先级', color: '#3ddc97' }
  ];
  const list = filteredList();
  box.innerHTML = '<div class="kanban">' + cols.map(c => {
    const items = sortedList(list.filter(t => (t.priority || 'mid') === c.key));
    return `<div class="kcol"><h4><span class="dot" style="background:${c.color}"></span>${c.label}<span class="cnt">${items.length}</span></h4>
      ${items.map(t => `<div class="kcard" data-edit="${t.id}">
        <p class="kt" style="${t.completed ? 'text-decoration:line-through;opacity:.6' : ''}">${escapeHtml(t.title)}</p>
        ${t.desc ? `<p class="kd">${escapeHtml(t.desc.slice(0, 40))}</p>` : ''}
        <div class="kdue">📅 ${escapeHtml(relativeDue(t.due).label)}</div>
      </div>`).join('') || '<div style="font-size:11.5px;color:#6f6f8a;padding:6px 2px">暂无</div>'}
    </div>`;
  }).join('') + '</div>';
  $$('#view .kcard').forEach(c => c.onclick = () => {
    const t = tasks.find(x => x.id === c.dataset.edit); if (t) openModal(t);
  });
}

function renderCalendar(box) {
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  const first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const todayKey = fmtDay(new Date());
  let html = `<div class="cal"><div class="cal-head"><h2>${y} 年 ${m + 1} 月</h2>
    <div style="display:flex;gap:6px"><button class="cal-nav" id="calPrev">‹ 上月</button><button class="cal-nav" id="calToday">今天</button><button class="cal-nav" id="calNext">下月 ›</button></div></div>
    <div class="cal-grid">`;
  ['一', '二', '三', '四', '五', '六', '日'].forEach(w => html += `<div class="cal-wd">周${w}</div>`);
  for (let i = 0; i < offset; i++) html += '<div class="cal-cell blank"></div>';
  for (let d = 1; d <= days; d++) {
    const key = fmtDay(new Date(y, m, d));
    const dayTasks = sortedList(activeTasks().filter(t => t.due && fmtDay(new Date(t.due)) === key));
    const late = dayTasks.some(t => !t.completed && new Date(t.due).getTime() < Date.now());
    html += `<div class="cal-cell ${key === todayKey ? 'today' : ''}" data-day="${key}">
      <div class="dnum">${d}${late ? '<span class="cdot"></span>' : ''}</div>
      ${dayTasks.slice(0, 3).map(t => `<div class="cal-item ${t.completed ? 'done' : ''}" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</div>`).join('')}
      ${dayTasks.length > 3 ? `<div class="cal-more">+${dayTasks.length - 3} 项</div>` : ''}
    </div>`;
  }
  html += '</div></div>';
  box.innerHTML = html;
  $('#calPrev').onclick = () => { calMonth = new Date(y, m - 1, 1); render(); };
  $('#calNext').onclick = () => { calMonth = new Date(y, m + 1, 1); render(); };
  $('#calToday').onclick = () => { calMonth = new Date(); render(); };
  $$('#view .cal-cell[data-day]').forEach(c => c.onclick = () => {
    state.dateFilter = state.dateFilter === c.dataset.day ? null : c.dataset.day;
    if (state.dateFilter) { state.view = 'list'; }
    render();
  });
}

function renderStats(box) {
  const act = activeTasks(), now = Date.now();
  const total = act.length, done = act.filter(t => t.completed).length;
  const rate = total ? Math.round(done / total * 100) : 0;
  const overdue = act.filter(t => !t.completed && t.due && new Date(t.due).getTime() < now).length;
  const todayDue = act.filter(t => !t.completed && t.due && fmtDay(new Date(t.due)) === fmtDay(new Date())).length;
  const undone = total - done;
  const C = 339.292, off = C * (1 - rate / 100);
  const pr = ['high', 'mid', 'low'].map(k => ({ k, label: PL[k], n: act.filter(t => !t.completed && (t.priority || 'mid') === k).length }));
  const maxPr = Math.max(1, ...pr.map(x => x.n));
  const tagCount = {};
  act.forEach(t => (t.tags || []).forEach(x => tagCount[x] = (tagCount[x] || 0) + 1));
  const tags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 10);

  box.innerHTML = `<div class="stats">
    <div class="stat-top">
      <div class="ring-wrap">
        <div class="ring">
          <svg width="132" height="132" viewBox="0 0 132 132">
            <circle cx="66" cy="66" r="54" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="12"></circle>
            <circle cx="66" cy="66" r="54" fill="none" stroke="url(#g1)" stroke-width="12" stroke-linecap="round"
              stroke-dasharray="${C}" stroke-dashoffset="${off}"></circle>
            <defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#5b8cfa"/>
            </linearGradient></defs>
          </svg>
          <div class="val"><b>${rate}%</b><span>完成率</span></div>
        </div>
        <div class="stat-nums">
          <div class="sn"><b>${total}</b><span>全部日程</span></div>
          <div class="sn"><b>${undone}</b><span>未完成</span></div>
          <div class="sn"><b style="color:#5ee3a9">${done}</b><span>已完成</span></div>
          <div class="sn"><b style="color:#ff8d9c">${overdue}</b><span>已逾期</span></div>
          <div class="sn"><b style="color:#ffc45c">${todayDue}</b><span>今天截止</span></div>
          <div class="sn"><b>${trashed().length}</b><span>垃圾箱</span></div>
        </div>
      </div>
    </div>

    <div>
      <p class="sec-title">未完成 · 优先级分布</p>
      <div class="bars">
        ${pr.map(x => `<div class="barrow"><span>${x.label}优先级</span>
          <div class="bartrack"><div class="barfill" style="width:${Math.round(x.n / maxPr * 100)}%;background:${x.k === 'high' ? '#ff6b81' : (x.k === 'mid' ? '#ffb020' : '#3ddc97')}"></div></div>
          <span style="text-align:right">${x.n}</span></div>`).join('')}
      </div>
    </div>

    <div>
      <p class="sec-title">标签分布</p>
      <div class="tagcloud">${tags.length ? tags.map(([k, v]) => `<span>#${escapeHtml(k)} · ${v}</span>`).join('') : '<span>还没有使用标签</span>'}</div>
    </div>
  </div>`;
}

function renderTrash(box) {
  const list = trashed().sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  if (!list.length) {
    box.innerHTML = emptyBox(ICO.trash, '垃圾箱是空的', '删除的日程会先存放在这里，可随时恢复。');
    return;
  }
  box.innerHTML = `<div style="padding:12px 18px;border-bottom:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:12px;color:#8b8ba6">共 ${list.length} 项 · 可恢复</span>
      <button class="btn btn-ghost" id="emptyTrash" style="padding:6px 12px;font-size:12px">清空垃圾箱</button>
    </div>` + list.map(t => {
      const d = t.deletedAt ? new Date(t.deletedAt) : null;
      return `<div class="task">
        <div style="width:19px;flex:0 0 19px;display:grid;place-items:center;opacity:.45">${ICO.trash}</div>
        <div class="t-body">
          <h3 class="t-title" style="color:#a9a9c2">${escapeHtml(t.title)}</h3>
          <div class="meta">
            <span class="badge b-date">${PL[t.priority] || '中'}优先级</span>
            ${d ? `<span class="badge b-src">删除于 ${fmt(d)}</span>` : ''}
            ${(t.tags || []).map(x => `<span class="t-tag">#${escapeHtml(x)}</span>`).join('')}
          </div>
        </div>
        <div class="t-side"><div class="acts">
          <button class="btn btn-ghost" style="padding:5px 10px;font-size:11.5px" data-act="restore" data-id="${t.id}">恢复</button>
          <button class="iconbtn del" data-act="purge" data-id="${t.id}" title="彻底删除">✕</button>
        </div></div>
      </div>`;
    }).join('');
  $('#emptyTrash').onclick = () => {
    if (!confirm('确定清空垃圾箱？此操作不可恢复。')) return;
    tasks = tasks.filter(t => !t.deleted);
    saveTasks(); render(); toast('垃圾箱已清空');
  };
}

/* ================= 批量 ================= */
function updateBatchBar() {
  $('#batchInfo').textContent = '已选 ' + state.sel.size + ' 项';
}
$('#batchBtn').onclick = () => {
  state.batch = !state.batch;
  if (!state.batch) state.sel.clear();
  render();
};
$('#batchCancel').onclick = () => { state.batch = false; state.sel.clear(); render(); };
$('#batchAll').onclick = () => {
  const list = filteredList();
  if (state.sel.size === list.length) state.sel.clear();
  else list.forEach(t => state.sel.add(t.id));
  render();
};
$('#batchDone').onclick = () => {
  if (!state.sel.size) return toast('请先选择日程');
  tasks.forEach(t => { if (state.sel.has(t.id)) t.completed = true; });
  saveTasks(); const n = state.sel.size; state.sel.clear(); render(); toast('已将 ' + n + ' 项标记为完成');
};
$('#batchDelete').onclick = () => {
  if (!state.sel.size) return toast('请先选择日程');
  const n = state.sel.size;
  tasks.forEach(t => { if (state.sel.has(t.id)) { t.deleted = true; t.deletedAt = Date.now(); } });
  saveTasks(); state.sel.clear(); render(); toast('已将 ' + n + ' 项移入垃圾箱');
};

/* ================= 弹窗与表单 ================= */
function openModal(task) {
  $('#modalTitle').textContent = task ? '编辑日程' : '新建日程';
  $('#editId').value = task ? task.id : '';
  $('#fTitle').value = task ? task.title : '';
  $('#fDesc').value = task ? (task.desc || '') : '';
  $('#fTags').value = task ? (task.tags || []).join(', ') : '';
  $('#fDueText').value = ''; $('#fDuePicker').value = task && task.due ? task.due : '';
  // 提醒：支持预设 + 自定义
  const lead = task ? task.remindLead : null;
  const known = ['0', '10', '60', '1440'];
  const hasLead = lead !== null && lead !== undefined && lead !== '';
  if (!hasLead) { $('#fRemind').value = ''; toggleRemindCustom(false); }
  else if (known.includes(String(lead))) { $('#fRemind').value = String(lead); toggleRemindCustom(false); }
  else {
    $('#fRemind').value = 'custom'; toggleRemindCustom(true);
    const n = Number(lead);
    if (n % 1440 === 0) { $('#fRemindNum').value = n / 1440; $('#fRemindUnit').value = '1440'; }
    else if (n % 60 === 0) { $('#fRemindNum').value = n / 60; $('#fRemindUnit').value = '60'; }
    else { $('#fRemindNum').value = n; $('#fRemindUnit').value = '1'; }
  }
  $('#fRepeat').value = task && task.repeat ? task.repeat : 'none';
  const p = task ? task.priority : 'mid'; $$('input[name=priority]').forEach(r => r.checked = r.value === p);
  syncPriority(); updatePreview();
  $('#recog').classList.remove('show'); $('#overlay').classList.add('show');
  setTimeout(() => $('#fTitle').focus(), 60);
}
function closeModal() { $('#overlay').classList.remove('show'); }
function toggleRemindCustom(show) {
  const box = $('#customRemind');
  box.classList.toggle('show', !!show);
  if (show && !$('#fRemindNum').value) $('#fRemindNum').value = 30;
}
function syncPriority() {
  $$('#segPriority label').forEach(l => {
    const r = l.querySelector('input');
    l.classList.toggle('sel-high', r.value === 'high' && r.checked);
    l.classList.toggle('sel-mid', r.value === 'mid' && r.checked);
    l.classList.toggle('sel-low', r.value === 'low' && r.checked);
  });
}
function updatePreview() {
  const txt = $('#fDueText').value.trim(), pv = $('#duePreview');
  if (!txt) { pv.className = 'preview'; pv.textContent = ''; return; }
  const t = tasks.find(x => x.id === $('#editId').value);
  const r = parseNaturalTime(txt, t ? t.due : null);
  if (r) { pv.className = 'preview ok'; pv.textContent = '✓ 解析为：' + fmt(r.date) + '（' + WD[r.date.getDay()] + '）'; $('#fDuePicker').value = fmtInput(r.date); }
  else { pv.className = 'preview err'; pv.textContent = '✗ 无法识别，试试“明天 18:00”这类表达'; }
}

/* 语音 / 图片 */
function showRecognition(text, source, loading) {
  const box = $('#recog'); box.classList.add('show');
  $('#recogTitle').textContent = loading ? '识别中…' : (source === 'voice' ? '🎤 语音识别结果 · 请确认' : '🖼️ 图片文字识别结果 · 请确认');
  $('#recogRaw').textContent = text;
  if (loading) { $('#recogTask').value = ''; $('#recogTime').value = ''; $('#recogPreview').className = 'preview'; $('#recogPreview').textContent = ''; return; }
  const ex = extractFromText(text);
  $('#recogTask').value = ex.title; $('#recogTime').value = ex.timeText;
  const pv = $('#recogPreview');
  if (ex.parsed) {
    pv.className = 'preview ok';
    const extra = ex.weeksAhead ? '（' + ex.weeksAhead + ' 个「下」→ ' + ex.weeksAhead + ' 周后）' : '';
    pv.textContent = '✓ 时间解析：' + fmt(ex.parsed.date) + ' ' + WD[ex.parsed.date.getDay()] + extra;
  }
  else { pv.className = 'preview err'; pv.textContent = '⚠ 未识别到时间，可手动填写'; }
}
$('#voiceBtn').onclick = () => {
  if (!window.isSecureContext) {
    toast('语音输入需要 HTTPS：请用 https:// 开头的地址打开（局域网 IP 不行）');
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast('当前浏览器不支持语音识别：请用 Android 的 Chrome，或直接用键盘上的麦克风听写');
    return;
  }
  const rec = new SR(); rec.lang = 'zh-CN'; rec.interimResults = false;
  rec.onresult = e => showRecognition(e.results[0][0].transcript, 'voice', false);
  rec.onerror = e => {
    const map = {
      'not-allowed': '麦克风被拒绝：请在浏览器设置里允许本站使用麦克风（微信内置浏览器不支持，请用系统浏览器打开）',
      'service-not-allowed': '浏览器限制了语音服务：请用系统 Chrome/Safari 打开，不要用微信/QQ 内置浏览器',
      'no-speech': '没听到声音，靠近麦克风再试一次',
      'audio-capture': '找不到麦克风，请检查设备',
      'network': '语音识别需要联网，当前网络异常'
    };
    toast(map[e.error] || ('语音识别失败：' + e.error));
  };
  rec.onstart = () => toast('请开始说出日程…');
  try { rec.start(); } catch (err) { toast('无法启动语音，请改用键盘听写'); }
};
$('#imageBtn').onclick = () => $('#imageFile').click();
$('#imageFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  showRecognition('正在加载识别组件并识别文字…', 'image', true);
  try {
    if (!window.Tesseract) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('CDN 失败')); document.head.appendChild(s); });
    const worker = await Tesseract.createWorker('chi_sim');
    const { data } = await worker.recognize(file); await worker.terminate();
    showRecognition(data.text || '（未识别到文字）', 'image', false);
  } catch (err) { $('#recog').classList.remove('show'); toast('图片识别需要联网，当前失败，请手动填写'); }
  e.target.value = '';
};
$('#recogCancel').onclick = () => $('#recog').classList.remove('show');
$('#recogFill').onclick = () => {
  $('#fTitle').value = $('#recogTask').value.trim() || $('#fTitle').value;
  $('#fDueText').value = $('#recogTime').value.trim();
  updatePreview(); $('#recog').classList.remove('show'); toast('已填入，请核对后保存');
};

/* ================= 事件 ================= */
$('#addBtn').onclick = $('#addBtn2').onclick = () => openModal(null);
$('#closeModal').onclick = $('#cancelModal').onclick = closeModal;
$('#overlay').onclick = e => { if (e.target === $('#overlay')) closeModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); $('#acctOverlay').classList.remove('show'); } });
$$('input[name=priority]').forEach(r => r.onchange = syncPriority);
$('#fDueText').addEventListener('input', updatePreview);
$('#fDuePicker').addEventListener('change', () => { $('#fDueText').value = ''; $('#duePreview').className = 'preview'; });
$('#fRemind').addEventListener('change', e => toggleRemindCustom(e.target.value === 'custom'));
$('#tagSuggest').onclick = e => {
  if (e.target.tagName !== 'SPAN') return;
  const inp = $('#fTags'), cur = inp.value.split(/[,，]/).map(x => x.trim()).filter(Boolean), tag = e.target.textContent;
  if (!cur.includes(tag)) cur.push(tag);
  inp.value = cur.join(', ');
};

$('#saveBtn').onclick = () => {
  const title = $('#fTitle').value.trim();
  if (!title) { toast('请填写日程标题'); $('#fTitle').focus(); return; }
  const txt = $('#fDueText').value.trim(), editId = $('#editId').value;
  const old = tasks.find(x => x.id === editId);
  let due = $('#fDuePicker').value || null;
  if (txt) { const r = parseNaturalTime(txt, old ? old.due : null); if (!r) { toast('时间无法识别，请检查'); return; } due = fmtInput(r.date); }

  // 提醒：numeric 或 自定义（数字 × 单位）
  const rv = $('#fRemind').value;
  let remindLead = null;
  if (rv === 'custom') {
    const n = Math.floor(Number($('#fRemindNum').value));
    const unit = Number($('#fRemindUnit').value) || 1;
    if (!n || n < 1) { toast('请填写自定义提醒时间（至少 1）'); $('#fRemindNum').focus(); return; }
    remindLead = n * unit;
  } else if (rv !== '') {
    remindLead = Number(rv);
  }

  const data = {
    title, desc: $('#fDesc').value.trim(), due,
    priority: ($('input[name=priority]:checked') || {}).value || 'mid',
    tags: $('#fTags').value.split(/[,，]/).map(x => x.trim()).filter(Boolean),
    remindLead,
    repeat: $('#fRepeat').value || 'none'
  };
  if (old) Object.assign(old, data);
  else tasks.push({ id: uid(), ...data, completed: false, created: Date.now(), source: 'text', nextGenerated: false, deleted: false });
  saveTasks(); closeModal(); render(); toast(old ? '日程已更新' : '日程已创建');
};

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const id = el.dataset.id, act = el.dataset.act, t = tasks.find(x => x.id === id); if (!t) return;

  if (act === 'check') {
    if (state.batch) {
      if (state.sel.has(id)) state.sel.delete(id); else state.sel.add(id);
      render(); return;
    }
    t.completed = !t.completed;
    t.completedAt = t.completed ? Date.now() : null;
    if (t.completed && t.repeat && t.repeat !== 'none' && !t.nextGenerated && t.due) {
      tasks.push({ ...t, id: uid(), due: nextDue(t.due, t.repeat), completed: false, completedAt: null, created: Date.now(), nextGenerated: false, deleted: false });
      t.nextGenerated = true;
      toast('已完成，并生成下一次');
    } else toast(t.completed ? '已标记完成' : '已恢复为待办');
    saveTasks(); render(); return;
  }
  if (act === 'edit') { openModal(t); return; }
  if (act === 'ics') { if (!t.due) { toast('该日程没有时间，请先设置'); return; } downloadICS([t], t.title); return; }
  if (act === 'delete') {
    if (!confirm('将「' + t.title + '」移入垃圾箱？')) return;
    t.deleted = true; t.deletedAt = Date.now();
    saveTasks(); render(); toast('已移入垃圾箱，可在垃圾箱恢复');
    return;
  }
  if (act === 'restore') { t.deleted = false; t.deletedAt = null; saveTasks(); render(); toast('已恢复'); return; }
  if (act === 'purge') {
    if (!confirm('彻底删除「' + t.title + '」？不可恢复。')) return;
    tasks = tasks.filter(x => x.id !== id); saveTasks(); render(); toast('已彻底删除');
  }
});

$('#nav').addEventListener('click', e => {
  const b = e.target.closest('button[data-view]'); if (!b) return;
  state.view = b.dataset.view; state.batch = false; state.sel.clear();
  if (state.view !== 'list') state.dateFilter = null;
  render();
});
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('.tab'); if (!b) return;
  $$('.tab').forEach(x => x.classList.remove('active')); b.classList.add('active');
  state.status = b.dataset.status; render();
});
$('#priorityFilter').onchange = e => { state.priority = e.target.value; render(); };
$('#tagFilter').onchange = e => { state.tag = e.target.value; render(); };
$('#sortBy').onchange = e => { state.sort = e.target.value; render(); };
$('#search').addEventListener('input', e => { state.search = e.target.value.trim(); render(); });
$('#searchBtn').onclick = () => { state.search = $('#search').value.trim(); render(); };

/* 侧栏功能按钮 */
$('#planBtn').onclick = () => toast('当前为标准版 · 数据存于你自己的服务器');
$('#backupBtn').onclick = () => { downloadJSON(tasks, 'smart-todo-backup.json'); toast('已导出全部数据（含垃圾箱）'); };
$('#restoreBtn').onclick = () => $('#restoreFile').click();
$('#restoreFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const arr = JSON.parse(r.result);
      if (!Array.isArray(arr)) throw new Error('bad');
      tasks = arr.map(normalize); saveTasks(); render(); toast('已导入 ' + tasks.length + ' 条日程');
    } catch (err) { toast('文件格式不正确'); }
  };
  r.readAsText(f); e.target.value = '';
};
$('#exportIcs').onclick = () => downloadICS(sortedList(filteredList()), 'smart-todo-日历');
$('#exportWeekBtn').onclick = () => {
  const now = new Date(), day = (now.getDay() + 6) % 7;
  const start = new Date(now); start.setDate(now.getDate() - day); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(start.getDate() + 7);
  const week = activeTasks().filter(t => t.due && new Date(t.due) >= start && new Date(t.due) < end);
  if (!week.length) { toast('本周没有日程'); return; }
  downloadJSON(week, '本周日程.json');
  toast('已导出本周 ' + week.length + ' 条日程');
};

/* ================= 登录 / 注册 ================= */
$$('.auth-tabs button').forEach(b => b.onclick = () => {
  $$('.auth-tabs button').forEach(x => x.classList.remove('active')); b.classList.add('active');
  const isLogin = b.dataset.mode === 'login';
  $('#loginForm').style.display = isLogin ? 'block' : 'none';
  $('#registerForm').style.display = isLogin ? 'none' : 'block';
  authError('');
});
$('#loginForm').onsubmit = async e => {
  e.preventDefault(); authError('');
  try {
    await api('/api/login', { method: 'POST', body: JSON.stringify({ username: $('#loginName').value.trim(), password: $('#loginPass').value }) });
    await boot();
  } catch (err) { authError(err.message); }
};
$('#registerForm').onsubmit = async e => {
  e.preventDefault(); authError('');
  const name = $('#regName').value.trim(), p1 = $('#regPass').value, p2 = $('#regPass2').value;
  if (p1 !== p2) return authError('两次输入的密码不一致');
  try {
    const d = await api('/api/register', { method: 'POST', body: JSON.stringify({ username: name, password: p1 }) });
    await boot();
    toast((d.isFirstAdmin ? '注册成功，你是首位用户，已获得管理员身份' : '注册成功') + '：' + d.user.uid);
  } catch (err) { authError(err.message); }
};

/* ================= 启动 ================= */
async function boot() {
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (!r.ok) { showAuth(); return; }
    me = (await r.json()).user;
    const tr = await fetch('/api/tasks', { credentials: 'same-origin' });
    tasks = ((await tr.json()).tasks || []).map(normalize);
    $('#auth').style.display = 'none';
    $('#app').style.display = 'flex';
    renderAccount(); updatePermBtn(); render(); scheduleReminders();
  } catch (e) { showAuth(); }
}
boot();
setInterval(() => { if (me) scheduleReminders(); }, 60000);

/* ================= PWA：离线缓存与「安装到主屏」 ================= */
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); installPrompt = e;
  const b = document.querySelector('#installBtn'); if (b) b.style.display = '';
});
document.addEventListener('click', (e) => {
  if (!e.target || e.target.id !== 'installBtn') return;
  if (installPrompt) {
    installPrompt.prompt(); installPrompt = null;
    const b = document.querySelector('#installBtn'); if (b) b.style.display = 'none';
  } else {
    toast('安卓 Chrome：右上菜单 → 添加到主屏幕；iPhone Safari：分享 → 添加到主屏幕');
  }
});
if (new URLSearchParams(location.search).get('action') === 'new') {
  setTimeout(() => {
    const app = document.querySelector('#app');
    if (app && app.style.display !== 'none') { try { openModal(null); } catch (err) {} }
  }, 700);
}
