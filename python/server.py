"""智能待办 · Python 后端（仅用标准库）

与前端 public/ 完全兼容，接口与 Node 版一致：
  POST /api/register        注册（首个用户自动成为管理员）
  POST /api/login           登录（写入 HttpOnly 会话 Cookie）
  POST /api/logout          退出
  GET  /api/me              当前用户
  POST /api/me/username     改名（30 天一次）
  POST /api/me/password     改密码
  GET  /api/tasks           读取自己的任务
  PUT  /api/tasks           覆盖保存自己的任务
  GET  /api/admin/users     用户列表（仅管理员）

数据：data/db.json（原子写入）+ data/backups/db-YYYY-MM-DD.json（保留 7 天）
"""
import base64
import hashlib
import json
import mimetypes
import os
import re
import secrets
import shutil
import threading
import time
from datetime import date
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, '..', 'public')
DATA = os.path.join(ROOT, '..', 'data')
DB_FILE = os.path.join(DATA, 'db.json')
BACKUP_DIR = os.path.join(DATA, 'backups')
SESSION_TTL = 30 * 24 * 3600
NAME_COOLDOWN = 30 * 24 * 3600
MAX_BODY = 1024 * 1024

_lock = threading.Lock()
with _lock:
    os.makedirs(DATA, exist_ok=True)
    if os.path.exists(DB_FILE):
        with open(DB_FILE, encoding='utf-8') as f:
            db = json.load(f)
    else:
        db = {}
db.setdefault('users', [])
db.setdefault('tasks', {})
db.setdefault('sessions', {})


def save():
    """原子写入：先写临时文件再替换，避免断电损坏"""
    tmp = DB_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=2)
    os.replace(tmp, DB_FILE)


def backup_daily():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    if not os.path.exists(DB_FILE):
        return
    target = os.path.join(BACKUP_DIR, 'db-%s.json' % date.today().isoformat())
    if not os.path.exists(target):
        shutil.copyfile(DB_FILE, target)
    files = sorted(f for f in os.listdir(BACKUP_DIR) if re.match(r'^db-\d{4}-\d{2}-\d{2}\.json$', f))
    for old in files[:-7]:
        try:
            os.remove(os.path.join(BACKUP_DIR, old))
        except OSError:
            pass


backup_daily()


def hash_pw(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt),
                          n=16384, r=8, p=1, dklen=64).hex()


def public_user(u):
    return {'uid': u['uid'], 'username': u['username'], 'isAdmin': u.get('isAdmin', False)}


def find_user(username):
    for u in db['users']:
        if u['username'] == username:
            return u
    return None


def session_user(cookie_header):
    m = re.search(r'(?:^|;\s*)sid=([0-9a-f]+)', cookie_header or '')
    if not m:
        return None
    sid = m.group(1)
    s = db['sessions'].get(sid)
    if not s:
        return None
    if time.time() * 1000 - s['createdAt'] > SESSION_TTL * 1000:
        db['sessions'].pop(sid, None)
        save()
        return None
    for u in db['users']:
        if u['uid'] == s['uid']:
            return u
    return None


class Handler(BaseHTTPRequestHandler):
    server_version = 'SmartTodoPy/1.0'

    def log_message(self, fmt, *args):
        pass

    # ---------- 工具 ----------
    def json_body(self):
        length = int(self.headers.get('Content-Length') or 0)
        if length <= 0 or length > MAX_BODY:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode('utf-8'))
        except Exception:
            return {}

    def send_json(self, code, payload, extra_headers=None):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        for k, v in (extra_headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def set_session(self, sid, max_age=SESSION_TTL):
        self.send_header('Set-Cookie', 'sid=%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d' % (sid, max_age))

    def current_user(self):
        return session_user(self.headers.get('Cookie'))

    # ---------- 路由 ----------
    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == '/api/me':
            user = self.current_user()
            if not user:
                return self.send_json(401, {'error': '未登录'})
            return self.send_json(200, {'user': public_user(user)})
        if path == '/api/tasks':
            user = self.current_user()
            if not user:
                return self.send_json(401, {'error': '未登录'})
            return self.send_json(200, {'tasks': db['tasks'].get(user['uid'], [])})
        if path == '/api/admin/users':
            user = self.current_user()
            if not user or not user.get('isAdmin'):
                return self.send_json(403, {'error': '无权限'})
            rows = [{'uid': u['uid'], 'username': u['username'],
                     'isAdmin': u.get('isAdmin', False),
                     'taskCount': len(db['tasks'].get(u['uid'], []))}
                    for u in db['users']]
            return self.send_json(200, {'users': rows})
        return self.serve_static(path)

    def do_POST(self):
        path = unquote(urlparse(self.path).path)
        body = self.json_body()

        if path == '/api/register':
            name = str(body.get('username') or '').strip()
            pw = str(body.get('password') or '')
            if not re.match(r'^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$', name):
                return self.send_json(400, {'error': '用户名需 2-16 位中文、字母、数字或下划线'})
            if len(pw) < 6:
                return self.send_json(400, {'error': '密码至少 6 位'})
            if find_user(name):
                return self.send_json(409, {'error': '用户名已被占用'})
            is_admin = len(db['users']) == 0
            salt = secrets.token_hex(16)
            user = {'uid': '★ADMIN-001' if is_admin else secrets.token_hex(4).upper(),
                    'username': name, 'salt': salt,
                    'hash': hash_pw(pw, salt), 'isAdmin': is_admin,
                    'createdAt': int(time.time() * 1000)}
            db['users'].append(user)
            db['tasks'].setdefault(user['uid'], [])
            sid = secrets.token_hex(24)
            db['sessions'][sid] = {'uid': user['uid'], 'createdAt': int(time.time() * 1000)}
            save()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.set_session(sid)
            payload = json.dumps({'user': public_user(user)}, ensure_ascii=False).encode('utf-8')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            return self.wfile.write(payload)

        if path == '/api/login':
            name = str(body.get('username') or '').strip()
            pw = str(body.get('password') or '')
            user = find_user(name)
            if not user or hash_pw(pw, user['salt']) != user['hash']:
                return self.send_json(400, {'error': '用户名或密码错误'})
            sid = secrets.token_hex(24)
            db['sessions'][sid] = {'uid': user['uid'], 'createdAt': int(time.time() * 1000)}
            save()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.set_session(sid)
            payload = json.dumps({'user': public_user(user)}, ensure_ascii=False).encode('utf-8')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            return self.wfile.write(payload)

        if path == '/api/logout':
            m = re.search(r'(?:^|;\s*)sid=([0-9a-f]+)', self.headers.get('Cookie') or '')
            if m:
                db['sessions'].pop(m.group(1), None)
                save()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0')
            self.end_headers()
            return self.wfile.write(b'{"ok":true}')

        if path == '/api/me/username':
            user = self.current_user()
            if not user:
                return self.send_json(401, {'error': '未登录'})
            name = str(body.get('username') or '').strip()
            if not re.match(r'^[\u4e00-\u9fa5A-Za-z0-9_]{2,16}$', name):
                return self.send_json(400, {'error': '用户名格式不合法'})
            if find_user(name):
                return self.send_json(409, {'error': '用户名已被占用'})
            last = user.get('renamedAt') or 0
            if time.time() * 1000 - last < NAME_COOLDOWN * 1000:
                days = int((NAME_COOLDOWN * 1000 - (time.time() * 1000 - last)) / 86400000) + 1
                return self.send_json(429, {'error': '用户名 30 天只能改一次，还需 %d 天' % days})
            user['username'] = name
            user['renamedAt'] = int(time.time() * 1000)
            save()
            return self.send_json(200, {'user': public_user(user)})

        if path == '/api/me/password':
            user = self.current_user()
            if not user:
                return self.send_json(401, {'error': '未登录'})
            if hash_pw(str(body.get('oldPassword') or ''), user['salt']) != user['hash']:
                return self.send_json(400, {'error': '原密码不正确'})
            new = str(body.get('newPassword') or '')
            if len(new) < 6:
                return self.send_json(400, {'error': '新密码至少 6 位'})
            user['hash'] = hash_pw(new, user['salt'])
            save()
            return self.send_json(200, {'ok': True})

        return self.send_json(404, {'error': '接口不存在'})

    def do_PUT(self):
        path = unquote(urlparse(self.path).path)
        if path != '/api/tasks':
            return self.send_json(404, {'error': '接口不存在'})
        user = self.current_user()
        if not user:
            return self.send_json(401, {'error': '未登录'})
        body = self.json_body()
        tasks = body.get('tasks')
        if not isinstance(tasks, list):
            return self.send_json(400, {'error': '数据格式错误'})
        clean = []
        for t in tasks[:2000]:
            if not isinstance(t, dict):
                continue
            clean.append({
                'id': str(t.get('id') or secrets.token_hex(4)),
                'title': str(t.get('title') or '')[:120],
                'desc': str(t.get('desc') or '')[:1000],
                'due': t.get('due') or None,
                'priority': t.get('priority') if t.get('priority') in ('high', 'mid', 'low') else 'mid',
                'tags': [str(x)[:12] for x in (t.get('tags') or [])][:10],
                'remindLead': t.get('remindLead'),
                'repeat': t.get('repeat') if t.get('repeat') in ('none', 'daily', 'weekly', 'monthly') else 'none',
                'completed': bool(t.get('completed')),
                'completedAt': t.get('completedAt'),
                'deleted': bool(t.get('deleted')),
                'deletedAt': t.get('deletedAt'),
                'created': int(t.get('created') or time.time() * 1000),
                'source': str(t.get('source') or 'text')[:12],
                'nextGenerated': bool(t.get('nextGenerated')),
            })
        db['tasks'][user['uid']] = clean
        save()
        return self.send_json(200, {'ok': True, 'count': len(clean)})

    # ---------- 静态文件 ----------
    def serve_static(self, path):
        rel = '/index.html' if path == '/' else path
        target = os.path.normpath(os.path.join(PUBLIC, rel.lstrip('/')))
        if not target.startswith(os.path.abspath(PUBLIC)):
            self.send_error(403)
            return
        if not os.path.isfile(target):
            self.send_error(404, 'Not Found')
            return
        ctype = mimetypes.guess_type(target)[0] or 'application/octet-stream'
        if ctype.startswith('text/') or ctype in ('application/javascript', 'application/json'):
            ctype += '; charset=utf-8'
        with open(target, 'rb') as f:
            data = f.read()
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)


def main():
    port = int(os.environ.get('PORT') or 8000)
    server = ThreadingHTTPServer(('0.0.0.0', port), Handler)
    print('智能待办（Python 版）已启动')
    print('  本机访问：http://localhost:%d' % port)
    print('  首个注册的账号自动成为管理员')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == '__main__':
    main()
