"""周报生成器：读取 data/db.json，输出每个人的任务统计（Markdown + 控制台摘要）

用法：python make_report.py [--out ../data/weekly-report.md]
"""
import argparse
import json
import os
from collections import Counter
from datetime import datetime

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(ROOT, '..', 'data', 'db.json')


def load():
    if not os.path.exists(DB_FILE):
        return {'users': [], 'tasks': {}}
    with open(DB_FILE, encoding='utf-8') as f:
        return json.load(f)


def parse_due(value):
    if not value:
        return None
    for fmt in ('%Y-%m-%dT%H:%M', '%Y-%m-%d %H:%M', '%Y-%m-%d'):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return None


def stats_of(tasks):
    active = [t for t in tasks if not t.get('deleted')]
    done = [t for t in active if t.get('completed')]
    undone = [t for t in active if not t.get('completed')]
    now = datetime.now()
    overdue = [t for t in undone if parse_due(t.get('due')) and parse_due(t.get('due')) < now]
    today = [t for t in undone
             if parse_due(t.get('due')) and parse_due(t.get('due')).date() == now.date()]
    tags = Counter(tag for t in active for tag in (t.get('tags') or []))
    prio = Counter(t.get('priority', 'mid') for t in undone)
    rate = round(len(done) / len(active) * 100, 1) if active else 0.0
    return {
        'total': len(active), 'done': len(done), 'undone': len(undone),
        'overdue': len(overdue), 'today': len(today),
        'rate': rate, 'tags': tags.most_common(5),
        'prio': dict(prio),
        'deleted': len(tasks) - len(active),
    }


def render(db):
    lines = ['# 智能待办 · 周报', '', '生成时间：%s' % datetime.now().strftime('%Y-%m-%d %H:%M'), '']
    for user in db.get('users', []):
        s = stats_of(db.get('tasks', {}).get(user['uid'], []))
        lines += [
            '## %s（%s）' % (user['username'], user['uid']),
            '',
            '| 指标 | 数值 |',
            '| --- | --- |',
            '| 全部日程 | %d |' % s['total'],
            '| 已完成 | %d |' % s['done'],
            '| 未完成 | %d |' % s['undone'],
            '| 已逾期 | %d |' % s['overdue'],
            '| 今天截止 | %d |' % s['today'],
            '| 完成率 | %s%% |' % s['rate'],
            '| 垃圾箱 | %d |' % s['deleted'],
            '',
        ]
        if s['tags']:
            lines.append('热门标签：' + '、'.join('%s×%d' % (k, v) for k, v in s['tags']))
        if s['prio']:
            lines.append('未完成优先级：高 %d / 中 %d / 低 %d' % (
                s['prio'].get('high', 0), s['prio'].get('mid', 0), s['prio'].get('low', 0)))
        lines.append('')
    return '\n'.join(lines)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, '..', 'data', 'weekly-report.md'))
    args = ap.parse_args()
    db = load()
    text = render(db)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, 'w', encoding='utf-8') as f:
        f.write(text)
    print(text)
    print('已写入：', args.out)


if __name__ == '__main__':
    main()
