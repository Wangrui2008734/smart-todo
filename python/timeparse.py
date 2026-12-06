"""自然语言时间解析（Python 版，与前端 app.js 的规则保持一致）

支持：
  今天 / 明天 / 后天 / 大后天
  下周三 / 下下周一 / 下下下周六 / 上周五 / 本周日 / 周三
  12月25日
  3天后 / 两周后 / 20分钟后 / 半小时后
  明天下午三点 / 今晚 8 点
"""
import re
from datetime import datetime, timedelta

CN_NUM = {'一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5,
          '六': 6, '七': 7, '八': 8, '九': 9, '十': 10}


def cn_num(s):
    if s.isdigit():
        return int(s)
    if s == '十':
        return 10
    if s.startswith('十'):
        return 10 + CN_NUM.get(s[1], 0)
    if s.endswith('十'):
        return CN_NUM.get(s[0], 1) * 10
    if '十' in s:
        a, b = s.split('十', 1)
        return CN_NUM.get(a, 1) * 10 + CN_NUM.get(b, 0)
    return CN_NUM.get(s, 0)


def week_num(ch):
    if ch in '天日':
        return 0
    if ch.isdigit():
        return int(ch) % 7
    return CN_NUM.get(ch, 0)


def parse_week_expr(text, now):
    """周/星期/礼拜：几个「下」就是几周后"""
    m = re.search(r'(下{1,10}|上{1,10}|本|这)?\s*(?:周|星期|礼拜)\s*([一二两三四五六日天1-7])?', text)
    if not m:
        return None
    prefix, day_ch = m.group(1) or '', m.group(2)
    if not prefix and not day_ch:
        return None
    base = now.replace(hour=0, minute=0, second=0, microsecond=0)
    monday = base - timedelta(days=(base.weekday()))  # 周一为 0
    wd = None if day_ch is None else (week_num(day_ch) + 6) % 7  # 周一=0 … 周日=6
    if prefix.startswith('下') or prefix.startswith('上'):
        weeks = len(prefix) * (-1 if prefix.startswith('上') else 1)
        if wd is None:
            return base + timedelta(days=7 * weeks)
        return monday + timedelta(days=7 * weeks + wd)
    if prefix in ('本', '这'):
        return base if wd is None else monday + timedelta(days=wd)
    delta = (wd - base.weekday()) % 7
    return base + timedelta(days=delta)


PERIOD_HOUR = {'凌晨': 2, '早上': 9, '早晨': 9, '上午': 9, '中午': 12,
               '下午': 14, '傍晚': 18, '晚上': 20, '夜里': 21, '夜晚': 21}


def parse_natural_time(text, base=None):
    """返回 datetime；无法识别返回 None；只给日期时默认 18:00"""
    raw = re.sub(r'[\s\u3000]+', '', str(text or ''))
    if not raw:
        return None
    now = datetime.now()
    d = base or now
    matched = False
    keep_clock = False

    m = re.match(r'^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):?(\d{2})?)?$', raw)
    if m:
        return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)),
                        int(m.group(4) or 18), int(m.group(5) or 0))

    period = None
    for k, v in PERIOD_HOUR.items():
        if k in raw:
            period = k
            break

    if '大后天' in raw:
        d = now + timedelta(days=3); matched = True
    elif '后天' in raw:
        d = now + timedelta(days=2); matched = True
    elif re.search(r'明晚|明早|明天|明日|明儿', raw):
        d = now + timedelta(days=1); matched = True
    elif re.search(r'今晚|今早|今天|今日|当日|当天', raw):
        d = now; matched = True
    else:
        wk = parse_week_expr(raw, now)
        if wk:
            d = wk; matched = True
        else:
            m = re.search(r'(\d+)\s*天[后以]?[后之]*后?', raw)
            if m:
                d = now + timedelta(days=int(m.group(1))); matched = True
            if not matched:
                m = re.search(r'(\d+(?:\.\d+)?|半)\s*个?\s*(分钟|小时)\s*(?:后|以后|之后)', raw)
                if m:
                    n = 0.5 if m.group(1) == '半' else float(m.group(1))
                    unit = timedelta(minutes=1) if m.group(2) == '分钟' else timedelta(hours=1)
                    d = now + unit * n; matched = True; keep_clock = True
            if not matched:
                m = re.search(r'(\d+)\s*(?:个)?\s*(?:周|星期)\s*后', raw)
                if m:
                    d = now + timedelta(days=7 * int(m.group(1))); matched = True
            if not matched:
                m = re.search(r'(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]', raw)
                if m:
                    d = datetime(now.year, int(m.group(1)), int(m.group(2)), 18, 0)
                    if d < now:
                        d = d.replace(year=d.year + 1)
                    matched = True

    hour = minute = None
    if re.search(r'(\d{1,2}):(\d{2})', raw):
        hh, mm = re.search(r'(\d{1,2}):(\d{2})', raw).groups()
        hour, minute = int(hh), int(mm)
    if hour is None:
        m = re.search(r'(\d{1,2})\s*[点時时](?:(\d{1,2})\s*分?|半)?', raw)
        if m:
            hour = int(m.group(1))
            minute = 30 if m.group(2) == '半' else int(m.group(2) or 0)
    if hour is None:
        m = re.search(r'([一二两三四五六七八九十]+)\s*[点時时](?:(\d{1,2})\s*分?|半)?', raw)
        if m:
            hour = cn_num(m.group(1))
            minute = 30 if m.group(2) == '半' else int(m.group(2) or 0)
    if hour is None and period:
        hour = PERIOD_HOUR.get(period)
    if minute is None:
        minute = 0

    if hour is not None:
        if period in ('下午', '晚上', '傍晚', '夜里', '夜晚') and hour < 12:
            hour += 12
        d = d.replace(hour=min(hour, 23), minute=minute, second=0, microsecond=0)
    elif not keep_clock:
        d = d.replace(hour=18, minute=0, second=0, microsecond=0)

    if not matched:
        return None
    return d


TIME_PATTERNS = [
    r'\d{4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}(?:[T\s]\d{1,2}:?\d{2})?',
    r'\d{1,2}\s*[-/.]\s*\d{1,2}(?:[T\s]\d{1,2}:?\d{2})?',
    r'大后天|后天|明天|明晚|明早|今日|今天|今晚|今早|当日|当天',
    r'(?:(?:下{1,10}|上{1,10}|本|这)\s*(?:周|星期|礼拜)(?:\s*[一二两三四五六日天1-7])?)'
    r'|(?:(?:周|星期|礼拜)\s*[一二两三四五六日天1-7])',
    r'\d{1,2}\s*月\s*\d{1,2}\s*[日号]',
    r'\d+\s*个?\s*(?:天|日|周|星期|月)\s*(?:后|以后|之后)',
    r'(?:\d+(?:\.\d+)?|半)\s*个?\s*(?:小时|分钟)\s*(?:后|以后|之后)',
    r'凌晨|早上|早晨|上午|中午|下午|傍晚|晚上|夜里|夜晚',
    r'\d{1,2}\s*[:：]\s*\d{2}',
    r'\d{1,2}\s*[点時时](?:\s*\d{1,2}\s*分?|\s*半)?',
    r'[一二两三四五六七八九十]+\s*[点時时](?:\s*\d{1,2}\s*分?|\s*半)?',
]


def normalize_spoken(text):
    """语音识别常把「下下周三」念成「下，下周三」，先合并分隔符"""
    t = str(text or '')
    for _ in range(4):
        t = re.sub(r'(下)[\s，,、。·．；;]+(?=下|周|星期|礼拜)', r'\1', t)
    t = re.sub(r'(周|星期|礼拜)\s+(?=[一二两三四五六日天1-7])', r'\1', t)
    t = re.sub(r'([下本这上])\s+(?=周|星期|礼拜)', r'\1', t)
    return t


def extract_from_text(text):
    """拆成「标题 + 时间串 + 解析结果」"""
    raw = normalize_spoken(text)
    spans = []
    for pat in TIME_PATTERNS:
        for m in re.finditer(pat, raw):
            if m.group(0).strip():
                spans.append((m.start(), m.end()))
    spans.sort()
    merged = []
    for s, e in spans:
        if merged and s <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))
    time_text = ''.join(raw[s:e].strip() for s, e in merged).replace(' ', '')
    rest, cursor = '', 0
    for s, e in merged:
        rest += raw[cursor:s] + ' '
        cursor = e
    rest += raw[cursor:]
    title = re.sub(r'[，,。！!？?、；;：:\s\u3000]+', ' ', rest).strip()
    title = re.sub(r'^(?:的|在|于)\s*', '', title)
    title = re.sub(r'\s*(?:的|吧|呢|啊)$', '', title).strip()
    if not title:
        title = raw.strip()
    m = re.search(r'(下{1,10})\s*(?:周|星期|礼拜)', time_text)
    weeks = len(m.group(1)) if m else 0
    return {
        'title': title,
        'time_text': time_text,
        'weeks_ahead': weeks,
        'parsed': parse_natural_time(time_text) if time_text else None,
    }
