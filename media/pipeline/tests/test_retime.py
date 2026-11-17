"""Tests for media/pipeline/retime.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_retime.py
The captions are made up here: cues of made-up words at known times.
"""

from __future__ import annotations

import json
import os
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
sys.path.insert(0, str(PIPELINE))
import retime  # noqa: E402

SCRIPT = PIPELINE / 'retime.py'
VOCAB = ('so the derivative of this is two x and then we take power rule times minus plus over square root '
         'function inside outside bring down subtract one from exponent constant goes to zero top bottom').split()


def stamp(t: float) -> str:
    h, rem = divmod(t, 3600)
    m, s = divmod(rem, 60)
    return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'


def vtt(cues: list[tuple[float, float, str]]) -> str:
    lines = ['WEBVTT', '']
    for start, end, text in cues:
        lines += [f'{stamp(start)} --> {stamp(end)}', text, '']
    return '\n'.join(lines)


def speech(start: float, seconds: float, seed: int, vocab: tuple[str, ...] | list[str] = VOCAB) -> list[tuple[float, float, str]]:
    """Cues of 6 words every 2 s (3 words a second), from a seeded draw of `vocab`."""
    rng = random.Random(seed)
    out, t = [], start
    while t < start + seconds - 1e-9:
        out.append((t, t + 2.0, ' '.join(rng.choice(vocab) for _ in range(6))))
        t += 2.0
    return out


def shifted(cues: list[tuple[float, float, str]], by: float) -> list[tuple[float, float, str]]:
    return [(s + by, e + by, text) for s, e, text in cues]


def unique_words(prefix: str, n: int) -> str:
    return ' '.join(f'{prefix}{k}' for k in range(n))


class Captions(unittest.TestCase):
    def test_words_are_spread_over_their_cue_and_editorial_text_is_dropped(self) -> None:
        words = retime.words_of(vtt([(1.0, 3.0, 'So the <b>derivative</b>\n[inaudible] is, "two x".')]))
        self.assertEqual([w.tok for w in words], ['so', 'the', 'derivative', 'is', 'two', 'x'])
        self.assertEqual([round(w.t, 3) for w in words], [1.0, 1.333, 1.667, 2.0, 2.333, 2.667])
        self.assertEqual(words[4].raw, '"two')

    def test_times_with_and_without_hours(self) -> None:
        self.assertEqual(retime.parse_time('01:02.5'), 62.5)
        self.assertEqual(retime.parse_time('01:00:02,250'), 3602.25)
        self.assertIsNone(retime.parse_time('soon'))


class Proposals(unittest.TestCase):
    def test_a_12_second_shift_gives_plus_12_proposals_marked_high(self) -> None:
        old = speech(0, 120, seed=1)
        new = [(0.0, 12.0, unique_words('intro', 20))] + shifted(old, 12)  # a new 12 s opening
        moments = [{'key': 'chapter:1', 'live': 10.0}, {'key': 'rewatch:30.9', 'live': 30.9},
                   {'key': 'notes:ex-2', 'live': 55.25}, {'key': 'callout:3', 'live': 100.0}]
        out = retime.retime(vtt(old), vtt(new), moments, 120.0, 132.0)
        self.assertEqual([m['key'] for m in out['moments']], [m['key'] for m in moments])
        for m in out['moments']:
            with self.subTest(m=m['key']):
                self.assertEqual(m['confidence'], 'high')
                self.assertAlmostEqual(m['proposed'], round(m['live'] + 12, 1), places=6)
                self.assertGreaterEqual(m['matched'], 6)
                self.assertTrue(m['oldText'] and m['newText'])
        self.assertGreater(out['coverage'], 0.95)
        self.assertFalse(out['sameTiming'])
        self.assertEqual((out['version'], out['liveDurationSec'], out['newDurationSec']), (1, 120.0, 132.0))

    def test_a_removed_stretch_gives_none(self) -> None:
        a = speech(0, 40, seed=2)
        b = speech(40, 40, seed=3, vocab=[f'gone{k}' for k in range(40)])
        c = speech(80, 40, seed=4)
        new = a + shifted(c, -40)
        out = retime.retime(vtt(a + b + c), vtt(new), [{'key': 'notes:gone', 'live': 60.0}, {'key': 'notes:kept', 'live': 100.0}],
                            120.0, 80.0)
        gone, kept = out['moments']
        self.assertEqual((gone['proposed'], gone['confidence'], gone['matched'], gone['newText']), (None, 'none', 0, ''))
        self.assertTrue(gone['oldText'].startswith('gone'))
        self.assertEqual((kept['proposed'], kept['confidence']), (60.0, 'high'))
        self.assertAlmostEqual(out['coverage'], 2 / 3, delta=0.02)

    def test_a_repeated_phrase_picks_the_nearest_match(self) -> None:
        phrase = 'the derivative of the top times the bottom'  # 8 words, said at 10 s
        before = [(0.0, 4.0, unique_words('start', 6))]
        after = [(16.0 + 2 * k, 18.0 + 2 * k, unique_words(f'later{k}x', 6)) for k in range(20)]
        old = before + [(10.0, 14.0, phrase)] + after
        # the new video says the phrase twice: once in a new opening, and in its place 20 s later than before
        new = ([(0.0, 4.0, phrase), (5.0, 9.0, unique_words('opening', 8))] + shifted(before, 20)
               + [(26.0, 28.0, unique_words('aside', 4)), (30.0, 34.0, phrase), (34.5, 35.5, unique_words('pause', 2))]
               + shifted(after, 20))
        [m] = retime.retime(vtt(old), vtt(new), [{'key': 'notes:rule', 'live': 10.0}], 56.0, 76.0)['moments']
        self.assertEqual((m['proposed'], m['confidence'], m['matched']), (30.0, 'high', 8))
        self.assertEqual(m['newText'], phrase)

    def test_sparse_matches_are_low_and_the_same_video_is_same_timing(self) -> None:
        old = speech(0, 60, seed=5)
        out = retime.retime(vtt(old), vtt(old), [{'key': 'a', 'live': 3.0}, {'key': 'b', 'live': 40.7}], 60.0, 60.0)
        self.assertTrue(out['sameTiming'])
        self.assertEqual(out['coverage'], 1.0)
        self.assertEqual([m['proposed'] for m in out['moments']], [3.0, 40.7])
        # a moment in a quiet stretch: only the words a few seconds around it match
        quiet = [(0.0, 2.0, unique_words('w', 4)), (13.0, 15.0, unique_words('v', 4))]
        [m] = retime.retime(vtt(quiet), vtt(shifted(quiet, 1.5)), [{'key': 'q', 'live': 7.0}], 15.0, 16.5)['moments']
        self.assertEqual((m['confidence'], m['proposed']), ('low', 8.5))

    def test_without_current_captions_nothing_is_proposed(self) -> None:
        out = retime.retime(None, vtt(speech(0, 20, seed=6)), [{'key': 'a', 'live': 3.0}], 20.0, 20.0)
        self.assertEqual((out['coverage'], out['sameTiming']), (0.0, False))
        self.assertEqual(out['moments'][0]['confidence'], 'none')

    def test_proposals_stay_inside_the_new_video(self) -> None:
        old = speech(0, 30, seed=7)
        [m] = retime.retime(vtt(old), vtt(shifted(old, 5)), [{'key': 'end', 'live': 26.0}], 30.0, 30.5)['moments']
        self.assertEqual(m['proposed'], 30.5)


class Cli(unittest.TestCase):
    def run_cli(self, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True,
                              env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}, encoding='utf-8')

    def test_writes_retime_json_and_refuses_bad_input(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            old = speech(0, 30, seed=8)
            (d / 'old.vtt').write_text(vtt(old), encoding='utf-8')
            (d / 'new.vtt').write_text(vtt(shifted(old, 2)), encoding='utf-8')
            (d / 'moments.json').write_text(json.dumps({'liveDurationSec': 30, 'newDurationSec': 32,
                                                        'moments': [{'key': 'x', 'live': 4.0}]}), encoding='utf-8')
            done = self.run_cli('--old', str(d / 'old.vtt'), '--new', str(d / 'new.vtt'), '--moments', str(d / 'moments.json'),
                                '--out', str(d / 'out' / 'retime.json'))
            self.assertEqual(done.returncode, 0, done.stderr)
            data = json.loads((d / 'out' / 'retime.json').read_text(encoding='utf-8'))
            self.assertEqual(data['moments'][0]['proposed'], 6.0)
            self.assertIn('need a look', done.stdout)
            (d / 'bad.json').write_text(json.dumps({'moments': [{'key': 'x', 'live': 'soon'}]}), encoding='utf-8')
            bad = self.run_cli('--new', str(d / 'new.vtt'), '--moments', str(d / 'bad.json'), '--out', str(d / 'x.json'))
            self.assertEqual(bad.returncode, 2)
            missing = self.run_cli('--new', str(d / 'nope.vtt'), '--moments', str(d / 'moments.json'), '--out', str(d / 'x.json'))
            self.assertEqual(missing.returncode, 2)
            self.assertFalse((d / 'x.json').exists())


if __name__ == '__main__':
    unittest.main()
