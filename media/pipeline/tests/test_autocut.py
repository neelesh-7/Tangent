"""Tests for media/pipeline/autocut.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_autocut.py
Synthetic clips are written to a temporary work folder; the real-clip test reads media/work (read-only)
and is skipped when that clip isn't on this machine.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
sys.path.insert(0, str(PIPELINE))
import autocut  # noqa: E402
import verify_cuts  # noqa: E402

SCRIPT = PIPELINE / 'autocut.py'
REAL_CLIP = 'IMG_7674_243MB'  # the power rule intro: 12 takes, the last one used


def say(text: str, start: float, step: float = 0.32, length: float = 0.26) -> list[dict]:
    """Words spoken one after another from `start`."""
    return [{'start': round(start + k * step, 2), 'end': round(start + k * step + length, 2), 'word': f' {w}', 'p': 0.9}
            for k, w in enumerate(text.split())]


def end_of(words: list[dict]) -> float:
    return words[-1]['end']


def make_clip(work: Path, clip: str, words: list[dict], duration: float, silences: list[dict] | None = None) -> None:
    d = work / clip
    d.mkdir(parents=True)
    segs = [{'start': words[0]['start'], 'end': words[-1]['end'], 'text': ' '.join(w['word'].strip() for w in words), 'words': words}] if words else []
    (d / 'transcript.json').write_text(json.dumps({'duration': duration, 'segments': segs}), encoding='utf-8')
    (d / 'silence.json').write_text(json.dumps(silences or []), encoding='utf-8')
    (d / 'probe.json').write_text(json.dumps({'duration': duration, 'file': 'none.mov'}), encoding='utf-8')


def assert_every_second_accounted(tc: unittest.TestCase, edl: dict, report: dict, duration: float) -> None:
    """Every second of the source is kept (a segment) or removed by a decision with a reason; only the
    pads around a cut (under 0.3 s) may fall between them."""
    spans = [(s['in'], s['out']) for s in edl['segments']]
    spans += [(d['from'], d['to']) for d in report['decisions'] if d['kind'] in ('trim-start', 'trim-end', 'drop-retake')]
    t = 0.0
    for lo, hi in sorted(spans):
        tc.assertLess(lo - t, 0.3, f'{t:.2f}-{lo:.2f} s is removed without a reason')
        t = max(t, hi)
    tc.assertLess(duration - t, 0.3, f'{t:.2f}-{duration:.2f} s is removed without a reason')
    for d in report['decisions']:
        if d['kind'] == 'drop-retake':
            tc.assertAlmostEqual(d['seconds'], d['to'] - d['from'], places=1)


def assert_no_long_silence_dropped(tc: unittest.TestCase, edl: dict, silences: list[dict], first: float, last: float) -> None:
    """Silent board writing is never dropped: every silence of FAST_MIN_SILENCE s or more between the first
    word (at `first`) and the last (ending at `last`) is kept, as recorded or sped up, all but the pads."""
    for s in silences:
        if s['end'] - s['start'] < autocut.FAST_MIN_SILENCE or s['start'] < first or s['end'] > last:
            continue
        kept = sum(max(0.0, min(s['end'], g['out']) - max(s['start'], g['in'])) for g in edl['segments'])
        tc.assertLessEqual(s['end'] - s['start'] - kept, verify_cuts.PAD_IN + verify_cuts.PAD_OUT,
                           f"silence {s['start']:.2f}-{s['end']:.2f} s: only {kept:.2f} s of it is kept")


R = 'today we will be taking derivatives using the power rule on every single term'  # 14 words
TAKE_1 = R + ' oops sorry'
NEXT = 'and here is the first example on the board'


class Synthetic(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.work = Path(self.tmp.name)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def cut(self, words: list[dict], duration: float, silences: list[dict] | None = None, clip: str = 'clip') -> tuple[dict, dict]:
        make_clip(self.work, clip, words, duration, silences)
        return autocut.autocut(clip, 'test-lesson', 'Test lesson', self.work)

    def assert_no_word_clipped(self, edl: dict, words: list[dict]) -> None:
        for seg in edl['segments']:
            _, m1 = verify_cuts.snap_in(seg['in'], words)
            _, m2 = verify_cuts.snap_out(seg['out'], words)
            self.assertEqual((m1, m2), ('', ''), seg)

    def kinds(self, report: dict) -> list[str]:
        return [d['kind'] for d in report['decisions']]

    def assert_accounted(self, edl: dict, report: dict, duration: float) -> None:
        assert_every_second_accounted(self, edl, report, duration)

    def test_trims_dead_air_at_both_ends(self) -> None:
        words = say(R, 4.0)
        edl, report = self.cut(words, 20.0)
        self.assertEqual(len(edl['segments']), 1)
        seg = edl['segments'][0]
        self.assertAlmostEqual(seg['in'], 4.0 - verify_cuts.PAD_IN, places=2)
        self.assertAlmostEqual(seg['out'], end_of(words) + verify_cuts.PAD_OUT, places=2)
        self.assertEqual(self.kinds(report)[:1], ['trim-start'])
        self.assertIn('trim-end', self.kinds(report))
        self.assertIn('dead air before the first word', seg['note'])
        self.assertIn('dead air after the last word', seg['note'])
        self.assert_no_word_clipped(edl, words)

    def test_a_quiet_stretch_just_before_the_first_word_moves_the_cut_earlier(self) -> None:
        words = say(R, 4.0)
        edl, _ = self.cut(words, 20.0, [{'start': 0.0, 'end': 3.6}])  # sound starts 0.4 s before Whisper's first word
        self.assertAlmostEqual(edl['segments'][0]['in'], 3.6 - verify_cuts.PAD_IN, places=2)

    def test_drops_the_earlier_take_and_keeps_the_later_one_whole(self) -> None:
        take1 = say(TAKE_1, 2.0)
        take2 = say(R + ' ' + NEXT, end_of(take1) + 2.5)
        words = take1 + take2
        edl, report = self.cut(words, end_of(take2) + 1.0)
        self.assertEqual(len(edl['segments']), 1)
        seg = edl['segments'][0]
        self.assertAlmostEqual(seg['in'], take2[0]['start'] - verify_cuts.PAD_IN, places=2)
        drop = next(d for d in report['decisions'] if d['kind'] == 'drop-retake')
        self.assertEqual((drop['from'], drop['to']), (take1[0]['start'], take2[0]['start']))
        self.assertGreaterEqual(drop['repeatedWords'], 12)
        self.assertTrue(drop['review'])
        self.assertIn('later take is kept', drop['reason'])
        self.assertIn('Earlier take', seg['note'])
        self.assert_no_word_clipped(edl, words)
        self.assert_accounted(edl, report, end_of(take2) + 1.0)

    def test_twelve_takes_keep_only_the_last(self) -> None:
        words, t = [], 1.0
        for _ in range(12):
            take = say(R, t)
            words += take
            t = end_of(take) + 2.0
        edl, report = self.cut(words, t)
        self.assertEqual(len(edl['segments']), 1)
        self.assertAlmostEqual(edl['segments'][0]['in'], words[-14]['start'] - verify_cuts.PAD_IN, places=2)
        self.assertEqual(self.kinds(report).count('drop-retake'), 11)
        self.assert_accounted(edl, report, t)

    def test_a_long_silence_before_a_dropped_take_plays_at_2x(self) -> None:
        # he finishes the intro, writes the example in silence, starts explaining it, then starts again
        intro = say('welcome back everyone this is the second lesson', 1.0)
        take1 = say(TAKE_1, end_of(intro) + 5.0)
        take2 = say(R + ' ' + NEXT, end_of(take1) + 2.0)
        silences = [{'start': end_of(intro) + 0.2, 'end': take1[0]['start'] - 0.1}]
        words = intro + take1 + take2
        duration = end_of(take2) + 0.5
        edl, report = self.cut(words, duration, silences)
        fast = [s for s in edl['segments'] if s.get('speed')]
        self.assertEqual(len(fast), 1)
        self.assertAlmostEqual(fast[0]['in'], end_of(intro) + verify_cuts.PAD_OUT, places=2)
        self.assertAlmostEqual(fast[0]['out'], take1[0]['start'] - verify_cuts.PAD_IN, places=2)
        self.assertIn('before an earlier take that is dropped', fast[0]['note'])
        self.assertEqual(edl['segments'][0]['out'], fast[0]['in'])  # the intro runs straight into it
        self.assertAlmostEqual(edl['segments'][-1]['in'], take2[0]['start'] - verify_cuts.PAD_IN, places=2)
        drop = next(d for d in report['decisions'] if d['kind'] == 'drop-retake')
        self.assertEqual(drop['from'], take1[0]['start'])  # only the pad lies between the 2x silence and the take
        self.assertNotIn('pauseBefore', drop)
        ff = next(d for d in report['decisions'] if d['kind'] == 'fast-forward')
        self.assertIn('before an earlier take that is dropped', ff['reason'])
        for w in take1:  # nothing of the earlier take is kept
            for s in edl['segments']:
                self.assertFalse(s['in'] < w['end'] and w['start'] < s['out'], (w, s))
        self.assert_no_word_clipped(edl, words)
        self.assert_accounted(edl, report, duration)
        assert_no_long_silence_dropped(self, edl, silences, words[0]['start'], end_of(words))

    def test_a_long_silence_between_two_takes_keeps_both_for_review(self) -> None:
        # he says the intro, writes on the board in silence, then says it again: the drop would cut the
        # writing out whole, so nothing is dropped, the silence plays at 2x and the pair is listed for review.
        # lag: when the later take's first word starts after the silence ends. Whisper often puts it early,
        # inside the silence (0.2 to 1 s on the owner's footage): the silence still counts at its full length.
        for length, lag in ((9.6, 0.2), (3.1, 0.2), (3.4, -0.5)):
            with self.subTest(silence=length, lag=lag):
                intro = say('welcome back everyone this is the second lesson', 1.0)
                take1 = say(TAKE_1, end_of(intro) + 1.0)
                silence = {'start': round(end_of(take1) + 0.2, 2), 'end': round(end_of(take1) + 0.2 + length, 2)}
                take2 = say(R + ' ' + NEXT, round(silence['end'] + lag, 2))
                words = intro + take1 + take2
                duration = end_of(take2) + 0.5
                edl, report = self.cut(words, duration, [silence], clip=f'clip-{length}')
                self.assertNotIn('drop-retake', self.kinds(report))
                keep = next(d for d in report['decisions'] if d['kind'] == 'keep-retake')
                self.assertIn(f'there is a {length:.1f} s silent stretch before the later take (maybe board writing)', keep['reason'])
                self.assertIn('both takes are kept', keep['reason'])
                self.assertTrue(keep['review'])
                for w in words:  # every word of both takes is kept
                    self.assertTrue(any(s['in'] <= w['start'] and w['end'] <= s['out'] for s in edl['segments']), w)
                [fast] = [s for s in edl['segments'] if s.get('speed')]
                self.assertEqual(fast['speed'], autocut.FAST_SPEED)
                self.assertAlmostEqual(fast['in'], max(silence['start'], end_of(take1) + verify_cuts.PAD_OUT), places=2)
                self.assertAlmostEqual(fast['out'], min(silence['end'], take2[0]['start'] - verify_cuts.PAD_IN), places=2)
                segs = edl['segments']
                for x, y in zip(segs, segs[1:]):
                    self.assertEqual(x['out'], y['in'])  # nothing between the takes is dropped
                assert_no_long_silence_dropped(self, edl, [silence], words[0]['start'], end_of(words))
                self.assert_no_word_clipped(edl, words)
                self.assert_accounted(edl, report, duration)

    def test_a_short_silence_between_two_takes_is_cut_with_the_earlier_take(self) -> None:
        # under FAST_MIN_SILENCE it is a pause, not board writing: the earlier take is still dropped
        take1 = say(TAKE_1, 2.0)
        take2 = say(R + ' ' + NEXT, end_of(take1) + 3.0)
        silence = {'start': round(end_of(take1) + 0.2, 2), 'end': round(end_of(take1) + 2.8, 2)}  # 2.6 s
        words = take1 + take2
        edl, report = self.cut(words, end_of(take2) + 0.5, [silence])
        drop = next(d for d in report['decisions'] if d['kind'] == 'drop-retake')
        self.assertEqual((drop['from'], drop['to']), (take1[0]['start'], take2[0]['start']))
        self.assertNotIn('keep-retake', self.kinds(report))
        self.assertFalse(any(s.get('speed') for s in edl['segments']))
        self.assert_accounted(edl, report, end_of(take2) + 0.5)

    def test_the_pause_before_a_dropped_take_is_in_its_reason(self) -> None:
        # 3 s with no words but no long silence either (he moves, erases): cut with the take, and said so
        intro = say('welcome back everyone this is the second lesson', 1.0)
        take1 = say(TAKE_1, end_of(intro) + 3.0)
        take2 = say(R + ' ' + NEXT, end_of(take1) + 2.0)
        duration = end_of(take2) + 0.5
        edl, report = self.cut(intro + take1 + take2, duration)
        self.assertFalse(any(s.get('speed') for s in edl['segments']))
        drop = next(d for d in report['decisions'] if d['kind'] == 'drop-retake')
        intro_out = edl['segments'][0]['out']
        self.assertAlmostEqual(intro_out, end_of(intro) + verify_cuts.PAD_OUT, places=2)
        self.assertEqual(drop['from'], intro_out)
        self.assertAlmostEqual(drop['pauseBefore'], take1[0]['start'] - intro_out, places=2)
        self.assertIn(f'Earlier take {take1[0]["start"]:.2f}-', drop['reason'])
        self.assertIn('s before it', drop['reason'])
        self.assertIn(drop['reason'], edl['segments'][1]['note'])  # the later take's IN note gives the same reason
        self.assert_accounted(edl, report, duration)

    def test_a_repeated_sentence_with_new_content_between_is_kept(self) -> None:
        # a template sentence used for two different examples: nothing may be dropped
        first = say(R + ' so three x squared becomes six x and we write it down here', 1.0)
        second = say(R + ' so five x cubed becomes fifteen x squared and that is it', end_of(first) + 2.0)
        words = first + second
        edl, report = self.cut(words, end_of(second) + 0.5)
        self.assertEqual(len(edl['segments']), 1)
        self.assertNotIn('drop-retake', self.kinds(report))
        keep = next(d for d in report['decisions'] if d['kind'] == 'keep-retake')
        self.assertIn('not repeated', keep['reason'])

    def test_an_earlier_take_with_silent_board_writing_is_kept(self) -> None:
        half = R.split()
        part1 = say(' '.join(half[:7]), 1.0)
        part2 = say(' '.join(half[7:]) + ' oops', end_of(part1) + 5.0)  # 5 s of silent writing inside the take
        take2 = say(R + ' ' + NEXT, end_of(part2) + 2.0)
        silences = [{'start': end_of(part1) + 0.3, 'end': part2[0]['start'] - 0.3}]
        edl, report = self.cut(part1 + part2 + take2, end_of(take2) + 0.5, silences)
        self.assertNotIn('drop-retake', self.kinds(report))
        keep = next(d for d in report['decisions'] if d['kind'] == 'keep-retake')
        self.assertIn('the earlier take has a', keep['reason'])
        self.assertIn('board writing', keep['reason'])
        self.assertEqual(edl['segments'][0]['in'], round(1.0 - verify_cuts.PAD_IN, 2))
        assert_no_long_silence_dropped(self, edl, silences, part1[0]['start'], end_of(take2))

    def test_a_repeat_more_than_90_seconds_later_is_not_a_retake(self) -> None:
        take1 = say(TAKE_1, 1.0)
        take2 = say(R, take1[0]['start'] + autocut.WINDOW + 5)
        edl, report = self.cut(take1 + take2, end_of(take2) + 0.5)
        self.assertNotIn('drop-retake', self.kinds(report))
        self.assertNotIn('keep-retake', self.kinds(report))

    def test_long_silences_play_at_2x_and_short_ones_as_recorded(self) -> None:
        a = say('first we write the function on the board', 1.0)
        b = say('then we take the derivative of each term', end_of(a) + 6.0)
        c = say('and that gives the answer', end_of(b) + 2.0)
        silences = [{'start': end_of(a) + 0.2, 'end': b[0]['start'] - 0.1}, {'start': end_of(b) + 0.1, 'end': c[0]['start'] - 0.1}]
        words = a + b + c
        edl, report = self.cut(words, end_of(c) + 0.5, silences)
        fast = [s for s in edl['segments'] if s.get('speed')]
        self.assertEqual(len(fast), 1)
        self.assertEqual(fast[0]['speed'], 2)
        self.assertAlmostEqual(fast[0]['in'], end_of(a) + verify_cuts.PAD_OUT, places=2)
        self.assertAlmostEqual(fast[0]['out'], b[0]['start'] - verify_cuts.PAD_IN, places=2)
        self.assertIn('2x', fast[0]['note'])
        segs = edl['segments']
        for x, y in zip(segs, segs[1:]):
            self.assertEqual(x['out'], y['in'])  # nothing between them is dropped
        for w in words:  # no word inside the sped-up part
            self.assertFalse(fast[0]['in'] < w['end'] and w['start'] < fast[0]['out'], w)
        self.assertEqual(self.kinds(report).count('fast-forward'), 1)
        final = sum((s['out'] - s['in']) / s.get('speed', 1) for s in segs)
        self.assertAlmostEqual(edl['est_duration'], round(final, 1))
        self.assert_no_word_clipped(edl, words)
        self.assert_accounted(edl, report, end_of(c) + 0.5)
        assert_no_long_silence_dropped(self, edl, silences, words[0]['start'], end_of(words))

    def test_no_speech_keeps_everything(self) -> None:
        edl, report = self.cut([], 12.5)
        self.assertEqual(edl['segments'], [{'clip': 'clip', 'in': 0.0, 'out': 12.5, 'note': edl['segments'][0]['note']}])
        self.assertEqual(self.kinds(report)[0], 'keep-all')

    def test_decisions_have_reasons_and_final_times(self) -> None:
        take1 = say(TAKE_1, 2.0)
        take2 = say(R, end_of(take1) + 2.5)
        _, report = self.cut(take1 + take2, end_of(take2) + 3.0)
        for d in report['decisions']:
            self.assertTrue(d['reason'])
            self.assertIn('finalT', d)
        self.assertEqual(report['decisions'][-1]['kind'], 'poster')
        self.assertIn('earlier take(s) dropped', report['summary'])


class Cli(unittest.TestCase):
    def test_writes_edl_and_report_and_never_overwrites_without_force(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp) / 'work'
            take1 = say(TAKE_1, 2.0)
            take2 = say(R + ' zebra', end_of(take1) + 2.5)
            make_clip(work, 'clip', take1 + take2, end_of(take2) + 1.0)
            out, report = Path(tmp) / 'edl' / 'my-lesson.json', Path(tmp) / 'report.json'
            args = [sys.executable, str(SCRIPT), 'clip', '--id', 'my-lesson', '--title', 'My lesson', '--work', str(work),
                    '--out', str(out), '--report', str(report)]
            env = {**os.environ, 'PYTHONIOENCODING': 'utf-8'}
            first = subprocess.run(args, capture_output=True, text=True, env=env)
            self.assertEqual(first.returncode, 0, first.stderr)
            edl = json.loads(out.read_text(encoding='utf-8'))
            self.assertEqual(set(edl), {'id', 'title', 'segments', 'marks', 'poster_t', 'est_duration'})
            self.assertEqual(edl['id'], 'my-lesson')
            self.assertNotIn('zebra', out.read_text(encoding='utf-8') + report.read_text(encoding='utf-8'))  # no transcript quotes
            again = subprocess.run(args, capture_output=True, text=True, env=env)
            self.assertEqual(again.returncode, 1)
            self.assertIn('refusing', again.stderr)
            forced = subprocess.run(args + ['--force'], capture_output=True, text=True, env=env)
            self.assertEqual(forced.returncode, 0, forced.stderr)
            bad = subprocess.run(args[:4] + ['Not A Slug'] + args[5:], capture_output=True, text=True, env=env)
            self.assertEqual(bad.returncode, 2)


@unittest.skipUnless((autocut.WORK / REAL_CLIP / 'transcript.json').exists(), f'{REAL_CLIP} is not in media/work')
class RealClip(unittest.TestCase):
    """Read-only: the clip's prepared files are read, the outputs go to a temporary folder."""

    def test_keeps_only_the_last_take_of_the_power_rule_intro(self) -> None:
        edl, report = autocut.autocut(REAL_CLIP, 'power-intro', 'Power rule intro')
        words, silences, _ = autocut.load_clip(autocut.WORK, REAL_CLIP)
        last = edl['segments'][-1]
        # the hand edit used take 12 from 118.85 s (its first word is at 119.29 s)
        self.assertTrue(118.8 <= last['in'] <= 119.29, last)
        self.assertGreaterEqual([d['kind'] for d in report['decisions']].count('drop-retake'), 6)
        # the 3.9 s silence after take 1 (20.38-24.27 s) may be board writing: take 1 stays for review and
        # the silence plays at 2x, where dropping take 1 would have cut it out whole
        self.assertTrue(any(d['kind'] == 'keep-retake' and 'before the later take' in d['reason'] for d in report['decisions']))
        self.assertTrue(any(s.get('speed') == autocut.FAST_SPEED and s['in'] <= 20.5 and s['out'] >= 23.9 for s in edl['segments']))
        assert_no_long_silence_dropped(self, edl, silences, words[0].start, words[-1].end)
        raw = [{'start': w.start, 'end': w.end, 'word': w.tok} for w in words]
        for seg in edl['segments']:
            self.assertEqual(verify_cuts.snap_in(seg['in'], raw)[1], '')
            self.assertEqual(verify_cuts.snap_out(seg['out'], raw)[1], '')
        assert_every_second_accounted(self, edl, report, report['sourceDuration'])
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'power-intro.json'
            code = autocut.main([REAL_CLIP, '--id', 'power-intro', '--title', 'Power rule intro', '--out', str(out),
                                 '--report', str(Path(tmp) / 'report.json')])
            self.assertEqual(code, 0)
            self.assertTrue(out.exists())


if __name__ == '__main__':
    unittest.main()
