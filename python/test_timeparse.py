"""自然语言时间解析的单元测试：python -m unittest -v test_timeparse"""
import unittest
from datetime import datetime

import timeparse as tp


class TestWeekExpr(unittest.TestCase):
    """几个「下」就是几周后"""

    def setUp(self):
        # 固定基准日：2026-12-06 是周日，所在周的周一是 2026-11-30
        self.now = datetime(2026, 12, 6, 13, 0)

    def _d(self, text):
        d = tp.parse_week_expr(text, self.now)
        return d.strftime('%Y-%m-%d %a') if d else None

    def test_one_down(self):
        self.assertEqual(self._d('下周一'), '2026-12-07 Mon')

    def test_two_down(self):
        self.assertEqual(self._d('下下周一'), '2026-12-14 Mon')

    def test_three_down(self):
        self.assertEqual(self._d('下下下周三'), '2026-12-23 Wed')

    def test_four_down(self):
        self.assertEqual(self._d('下下下下周六'), '2027-01-02 Sat')

    def test_this_week(self):
        self.assertEqual(self._d('本周日'), '2026-12-06 Sun')

    def test_last_week(self):
        self.assertEqual(self._d('上周五'), '2026-11-27 Fri')

    def test_only_week_char_not_time(self):
        self.assertIsNone(tp.parse_week_expr('周末去图书馆', self.now))


class TestParseNaturalTime(unittest.TestCase):

    def test_tomorrow_afternoon(self):
        d = tp.parse_natural_time('明天下午三点')
        self.assertIsNotNone(d)
        self.assertEqual(d.hour, 15)
        self.assertEqual(d.minute, 0)

    def test_after_20_minutes(self):
        d = tp.parse_natural_time('20分钟后')
        delta = (d - datetime.now()).total_seconds()
        self.assertTrue(1150 < delta < 1260)

    def test_half_hour(self):
        d = tp.parse_natural_time('半小时后')
        delta = (d - datetime.now()).total_seconds()
        self.assertTrue(1750 < delta < 1860)

    def test_explicit_date(self):
        d = tp.parse_natural_time('12月25日')
        self.assertEqual((d.month, d.day, d.hour), (12, 25, 18))


class TestExtract(unittest.TestCase):

    def test_split_title_and_time(self):
        r = tp.extract_from_text('下下下周三考英语四级')
        self.assertEqual(r['title'], '考英语四级')
        self.assertEqual(r['time_text'], '下下下周三')
        self.assertEqual(r['weeks_ahead'], 3)

    def test_speech_comma(self):
        r = tp.extract_from_text('下，下周三考英语四级')
        self.assertEqual(r['time_text'], '下下周三')
        self.assertEqual(r['weeks_ahead'], 2)

    def test_no_time(self):
        r = tp.extract_from_text('英语四级考试')
        self.assertEqual(r['parsed'], None)
        self.assertEqual(r['title'], '英语四级考试')


if __name__ == '__main__':
    unittest.main(verbosity=2)
