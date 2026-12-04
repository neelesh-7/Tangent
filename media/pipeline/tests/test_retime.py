"""Tests for media/pipeline/retime.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_retime.py
Most captions and transcripts are made up here: made-up words at known times. fixtures/retime/ is a
real case: the quotient rule's video with exactly 2.0 s cut from its start (both captions, the cut
video's own transcript, the live video's render map, its two clips' transcripts and probe.json
lengths, the moments).
"""

from __future__ import annotations

import json
import os
import random
import statistics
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
FIXTURE = HERE / 'fixtures' / 'retime'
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


def transcript(words: list[tuple[float, str]]) -> dict:
    """A Whisper transcript.json saying these words at these times (0.3 s each)."""
    return {'duration': words[-1][0] + 1 if words else 0,
            'segments': [{'start': t, 'end': t + 0.3, 'text': w, 'words': [{'start': t, 'end': t + 0.3, 'word': f' {w}'}]} for t, w in words]}


def write_json(path: Path, data: object) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding='utf-8')
    return path


def load(name: str) -> object:
    return json.loads((FIXTURE / name).read_text(encoding='utf-8'))


def fixture_old_words() -> list:
    """The fixture's live video's words through its render map, its clips' transcripts and lengths."""
    work = FIXTURE / 'work'
    return retime.words_of_render(load('old-render.json'), retime.clip_transcripts(work), retime.clip_lengths(work))


class Captions(unittest.TestCase):
    def test_words_are_spread_over_their_cue_and_editorial_text_is_dropped(self) -> None:
        words = retime.words_of(vtt([(1.0, 3.0, 'So the <b>derivative</b>\n[inaudible] is, "two x".')]))
        self.assertEqual([w.tok for w in words], ['so', 'the', 'derivative', 'is', 'two', 'x'])
        self.assertEqual([round(w.t, 3) for w in words], [1.0, 1.333, 1.667, 2.0, 2.333, 2.667])
        self.assertEqual(words[4].raw, '"two')
        # only a cue's first word has its own time (render.py starts a cue at its first word)
        self.assertEqual([w.exact for w in words], [True, False, False, False, False, False])

    def test_a_transcripts_us_spelling_matches_the_captions_canadian_spelling(self) -> None:
        # render.py writes the captions in Canadian spelling, but the transcripts keep Whisper's US words
        self.assertEqual(retime.token('Kilometers,'), 'kilometres')
        self.assertEqual(retime.token('30-kilometer'), retime.token('30-kilometre'))
        self.assertEqual(retime.token("meter's"), retime.token("metre's"))
        self.assertEqual([retime.token(w) for w in ('parameters', 'diameter', 'recognize', 'practice')],
                         ['parameters', 'diameter', 'recognize', 'practice'])
        captions = retime.words_of(vtt([(1.0, 3.0, 'it travelled 30 kilometres, as labelled, in the grey'),
                                        (3.0, 5.0, 'centre of my favourite colour')]))
        heard = retime.words_of_transcript(transcript([(1.0 + 0.25 * k, w) for k, w in enumerate(
            'it traveled 30 kilometers, as labeled, in the gray center of my favorite color'.split())]))
        self.assertEqual([w.tok for w in heard], [w.tok for w in captions])
        self.assertEqual(heard[1].raw, 'traveled')  # the words themselves are kept as written

    def test_times_with_and_without_hours(self) -> None:
        self.assertEqual(retime.parse_time('01:02.5'), 62.5)
        self.assertEqual(retime.parse_time('01:00:02,250'), 3602.25)
        self.assertIsNone(retime.parse_time('soon'))

    def test_a_weighted_median(self) -> None:
        for values in ([3.0], [1.0, 5.0], [4.0, 1.0, 2.0], [1.0, 2.0, 3.0, 10.0]):
            self.assertEqual(retime.weighted_median([(v, 1) for v in values]), statistics.median(values))
        self.assertEqual(retime.weighted_median([(1.0, 1), (2.0, 1), (9.0, 8)]), 9.0)
        self.assertEqual(retime.weighted_median([(1.0, 8), (2.0, 1), (9.0, 1)]), 1.0)


class WordTimes(unittest.TestCase):
    def test_a_render_map_moves_each_word_as_render_py_does(self) -> None:
        clips = {
            # kept from 2 to 6 s: a word may start 0.05 s early, and one that runs past 6.05 s is cut off
            'IMG_0001_10MB': transcript([(1.9, 'before'), (1.96, 'edge'), (3.0, 'one'), (5.9, 'tail')]),
            # kept from 10 to 14 s at double speed
            'IMG_0002_10MB': transcript([(9.0, 'early'), (10.0, 'two'), (12.0, 'three'), (13.0, 'four')]),
        }
        segments = [{'clip': 'IMG_0001_10MB', 'in': 2.0, 'out': 6.0, 'final_start': 0.0},
                    {'clip': 'IMG_0002_10MB', 'in': 10.0, 'out': 14.0, 'speed': 2, 'final_start': 4.0}]
        # whole frames, so no drift; render.py's denoiser delays all the sound by SOUND_LAG
        lag = retime.SOUND_LAG
        want = [(round(t + lag, 3), w) for t, w in [(-0.04, 'edge'), (1.0, 'one'), (4.0, 'two'), (5.0, 'three'), (5.5, 'four')]]
        words = retime.words_of_render({'segments': segments}, clips.__getitem__)
        self.assertEqual([(round(w.t, 3), w.tok) for w in words], want)
        self.assertTrue(all(w.exact for w in words))
        # without final_start (an older render map), the segments follow each other
        bare = [{k: v for k, v in s.items() if k != 'final_start'} for s in segments]
        self.assertEqual([(round(w.t, 3), w.tok) for w in retime.words_of_render({'segments': bare}, clips.__getitem__)], want)

    def test_missing_word_times_are_said(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            transcripts = retime.clip_transcripts(Path(tmp))
            with self.assertRaisesRegex(retime.NoWordTimes, 'IMG_0001_10MB'):
                retime.words_of_render({'segments': [{'clip': 'IMG_0001_10MB', 'in': 0, 'out': 5}]}, transcripts)
        for bad in ({}, {'segments': []}, {'segments': [{'clip': '../x', 'in': 0, 'out': 5}]},
                    {'segments': [{'clip': 'IMG_0001_10MB', 'in': 0, 'out': 5, 'speed': 0}]}):
            with self.subTest(bad=bad), self.assertRaises(retime.NoWordTimes):
                retime.words_of_render(bad, lambda clip: transcript([(1.0, 'a')]))
        with self.assertRaises(retime.NoWordTimes):
            retime.words_of_transcript({'segments': [{'words': [{'word': ' a'}]}]})  # no times
        with self.assertRaises(retime.NoWordTimes):
            retime.check_length({'duration': 120.0}, 188.9)
        retime.check_length({'duration': 188.4}, 188.9)
        retime.check_length({'duration': 120.0}, 0.0)  # an unknown length is no reason to refuse

    def test_the_quotient_rule_video_cut_by_2_seconds(self) -> None:
        # the truth: every moment 2.0 s earlier (one inside the cut start lands at 0). Caption cues
        # alone gave proposals from 1.2 to 2.1 s earlier, some marked high.
        moments, live, new = retime.read_moments(load('moments.json'))
        out = retime.retime(None, None, moments, live, new, old_words=fixture_old_words(),
                            new_words=retime.words_of_transcript(load('new-transcript.json')))
        self.assertEqual(len(out['moments']), 28)
        for m in out['moments']:
            with self.subTest(m=m['key']):
                self.assertIsNotNone(m['proposed'])
                self.assertLessEqual(abs(m['proposed'] - max(m['live'] - 2.0, 0.0)), 0.15)
        self.assertEqual(out['moments'][0]['key'], 'chapter:0')
        self.assertEqual(out['moments'][0]['proposed'], 0.0)
        self.assertGreater(sum(m['confidence'] == 'high' for m in out['moments']), 14)
        self.assertGreater(out['coverage'], 0.95)


class Drift(unittest.TestCase):
    """render.py's video is whole frames at 30 fps, so a segment runs up to a frame longer than its
    render map says, and its denoiser delays the sound by SOUND_LAG (retime.seg_length)."""

    # the real videos' frame counts (ffprobe nb_frames of site/media/videos/<id>.mp4) and their render
    # maps' duration, measured Nov 17; a lesson re-rendered since (another duration) is skipped
    REAL_FRAMES = {
        'chain-rule': (553.7, 16609), 'derivative-of-a-to-the-x': (286.7, 8598), 'derivative-of-log-a': (396.0, 11879),
        'first-principles': (863.5, 25904), 'higher-order-derivatives': (446.5, 13393),
        'implicit-differentiation': (501.7, 15050), 'natural-logarithm': (341.4, 10240), 'power-rule': (692.0, 20758),
        'product-rule': (391.3, 11737), 'quotient-rule': (188.9, 5666), 'related-rates-cartesian': (739.9, 22196),
        'related-rates-cones': (687.1, 20611), 'related-rates-spheres': (597.4, 17922), 'the-number-e': (369.233008, 11077),
    }

    def test_a_segment_runs_whole_frames(self) -> None:
        # (in, out, speed, clip length) -> frames, each the real count render.py's own chain gave
        for a, b, speed, length, frames in [
            (2.0, 6.0, 1, None, 120),             # whole frames: no drift
            (3.3, 9.12, 1, None, 175),            # 174.6 frames, rounded up
            (9.7, 118.4, 1, None, 3262),          # 3261 frames plus one the clip gains over 108.7 s
            (331.75, 516.95, 1, None, 5557),      # 5556 frames plus one the clip gains over 185.2 s
            (50.45, 355.01, 1, None, 9137),       # 9136.8, and fps=30 drops the frame the clip gained
            (224.65, 228.3, 2.0, None, 55),       # 110 frames at double speed
            (326.85, 337.56, 2.0, None, 161),     # 322 frames at double speed
            (0.2, 171.68, 1, 171.683333, 5144),   # runs into the clip's end
        ]:
            with self.subTest(a=a, b=b):
                self.assertAlmostEqual(retime.seg_length(a, b, speed, length), max(frames / 30, (b - a) / speed), places=6)
        # a cut past the clip's end stops at its last whole frame; its sound at the clip's end
        self.assertAlmostEqual(retime.seg_length(9.72, 11.69), 2.0, places=6)
        self.assertAlmostEqual(retime.seg_length(9.72, 11.69, 1, 11.696667), 1.97, places=6)
        self.assertAlmostEqual(retime.seg_length(0.0, 1.01, 1, 1.0), 1.0, places=6)
        # the sound is longer than the video: the sound decides (a cut at double speed, rounded down)
        self.assertAlmostEqual(retime.seg_length(0.0, 1.01, 2), 0.505, places=6)

    def test_later_segments_start_where_the_video_has_them(self) -> None:
        clips = {'IMG_0001_10MB': transcript([(0.5, 'first'), (5.5, 'second')])}
        # the first segment is 1.01 s by the map but 31 frames (1.0333 s) in the video
        segments = [{'clip': 'IMG_0001_10MB', 'in': 0.0, 'out': 1.01, 'final_start': 0.0},
                    {'clip': 'IMG_0001_10MB', 'in': 5.0, 'out': 7.0, 'final_start': 1.01}]
        lag = retime.SOUND_LAG
        want = [(round(0.5 + lag, 3), 'first'), (round(31 / 30 + 0.5 + lag, 3), 'second')]
        for render in ({'segments': segments}, {'segments': [{k: v for k, v in s.items() if k != 'final_start'} for s in segments]}):
            words = retime.words_of_render(render, clips.__getitem__)
            self.assertEqual([(round(w.t, 3), w.tok) for w in words], want)
        # a clip that ends at 1.0 s: the first segment is 30 frames
        words = retime.words_of_render({'segments': segments}, clips.__getitem__, lambda clip: 1.0)
        self.assertEqual(round(words[1].t, 3), round(1.0 + 0.5 + lag, 3))
        with tempfile.TemporaryDirectory() as tmp:
            length_of = retime.clip_lengths(Path(tmp))
            self.assertIsNone(length_of('IMG_0001_10MB'))  # no probe.json
            write_json(Path(tmp) / 'IMG_0001_10MB' / 'probe.json', {'duration': 1.0})
            self.assertEqual(length_of('IMG_0001_10MB'), 1.0)
            write_json(Path(tmp) / 'IMG_0002_10MB' / 'probe.json', {'duration': 'long'})
            self.assertIsNone(length_of('IMG_0002_10MB'))

    def test_the_lessons_render_maps_end_where_their_videos_end(self) -> None:
        maps = sorted((PIPELINE.parent / 'edl').glob('*.render.json'))
        self.assertTrue(maps)
        for path in maps:
            render = json.loads(path.read_text(encoding='utf-8'))
            if render['id'] not in self.REAL_FRAMES:
                continue
            duration, frames = self.REAL_FRAMES[render['id']]
            if abs(render['duration'] - duration) > 1e-6:
                continue
            with self.subTest(lesson=render['id']):
                segments = render['segments']
                end = sum(retime.seg_length(s['in'], s['out'], float(s.get('speed', 1))) for s in segments)
                # within two frames of the real video, without the clips' lengths (within one with them);
                # the map alone is up to 0.29 s short
                self.assertLessEqual(abs(end - frames / 30), 0.068)

    def test_the_fixture_shifts_are_2_seconds_to_a_few_hundredths(self) -> None:
        # unrounded: the median shift of the words at each moment, against the true -2.0 s (the new
        # transcript is Whisper's on the real cut video, so it hears the real sound's times)
        moments, _, _ = retime.read_moments(load('moments.json'))
        r = retime.Retimer(fixture_old_words(), retime.words_of_transcript(load('new-transcript.json')))
        for m in moments:
            if m['live'] < 2.0:
                continue
            with self.subTest(m=m['key']):
                live, target = m['live'], r.context_shift(m['live'])
                found = r.best_shifts(r.window(live + retime.NARROW[0], live + retime.NARROW[1]), target)  # as propose() does
                ds = [d for d, _ in found]
                if not (len(found) >= retime.HIGH_MATCHES and max(ds) - min(ds) < retime.HIGH_SPREAD):
                    found = r.best_shifts(r.window(live + retime.WIDE[0], live + retime.WIDE[1]), target)
                self.assertLessEqual(abs(retime.weighted_median(found) + 2.0), 0.03)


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
            no_map = self.run_cli('--new', str(d / 'new.vtt'), '--moments', str(d / 'moments.json'), '--out', str(d / 'x.json'),
                                  '--old-render', str(d / 'nope.render.json'))
            self.assertEqual(no_map.returncode, 2)
            both = self.run_cli('--new', str(d / 'new.vtt'), '--moments', str(d / 'moments.json'), '--out', str(d / 'x.json'),
                                '--new-render', str(d / 'a.json'), '--new-transcript', str(d / 'b.json'))
            self.assertEqual(both.returncode, 2)
            self.assertFalse((d / 'x.json').exists())

    def fixture_args(self, out: Path) -> list[str]:
        return ['--old', str(FIXTURE / 'old.vtt'), '--new', str(FIXTURE / 'new.vtt'), '--moments', str(FIXTURE / 'moments.json'),
                '--out', str(out)]

    def test_the_fixture_with_and_without_word_times(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'retime.json'
            done = self.run_cli(*self.fixture_args(out), '--old-render', str(FIXTURE / 'old-render.json'),
                                '--new-transcript', str(FIXTURE / 'new-transcript.json'), '--work', str(FIXTURE / 'work'))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn('(live word times, new word times)', done.stdout)
            for m in json.loads(out.read_text(encoding='utf-8'))['moments']:
                with self.subTest(m=m['key']):
                    self.assertLessEqual(abs(m['proposed'] - max(m['live'] - 2.0, 0.0)), 0.15)
            # the old way still works: captions only
            done = self.run_cli(*self.fixture_args(out))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn('(live captions, new captions)', done.stdout)
            self.assertTrue(all(m['proposed'] is not None for m in json.loads(out.read_text(encoding='utf-8'))['moments']))

    def test_a_side_without_word_times_uses_its_captions(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'retime.json'
            captions = self.run_cli(*self.fixture_args(out))
            self.assertEqual(captions.returncode, 0, captions.stderr)
            want = json.loads(out.read_text(encoding='utf-8'))
            # the live clips' transcripts aren't in this folder, and the new map is not the new video's length
            short = write_json(Path(tmp) / 'short.render.json', {'duration': 60.0, 'segments': [{'clip': 'IMG_0001_10MB', 'in': 0, 'out': 60}]})
            done = self.run_cli(*self.fixture_args(out), '--old-render', str(FIXTURE / 'old-render.json'), '--new-render', str(short),
                                '--work', tmp)
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn('(live captions, new captions)', done.stdout)
            self.assertIn('retime: live: no readable transcript for the clip IMG_7684_20MB; using the captions', done.stdout)
            self.assertIn('retime: new: the render map is 60.0 s long, not 187.0 s; using the captions', done.stdout)
            self.assertEqual(json.loads(out.read_text(encoding='utf-8')), want)

    def test_a_raw_recording_through_its_render_map(self) -> None:
        # the live video says a word every 0.5 s for 60 s; the new recording says the same 5 s into its
        # clip, and its edit keeps 5-25 s and 35-65 s of the clip: live 0-20 s stays, 20-30 s is cut,
        # and 30-60 s comes 10 s earlier
        said = [(0.5 * k, f'w{k}') for k in range(120)]
        with tempfile.TemporaryDirectory() as tmp:
            d = Path(tmp)
            write_json(d / 'work' / 'IMG_0001_10MB' / 'transcript.json', transcript(said))
            write_json(d / 'work' / 'IMG_0002_10MB' / 'transcript.json', transcript([(t + 5, w) for t, w in said]))
            old = write_json(d / 'old.render.json', {'duration': 60.0, 'segments': [{'clip': 'IMG_0001_10MB', 'in': 0, 'out': 60, 'final_start': 0}]})
            new = write_json(d / 'new.render.json', {'duration': 50.0, 'segments': [
                {'clip': 'IMG_0002_10MB', 'in': 5, 'out': 25, 'final_start': 0}, {'clip': 'IMG_0002_10MB', 'in': 35, 'out': 65, 'final_start': 20}]})
            (d / 'new.vtt').write_text('WEBVTT\n', encoding='utf-8')
            write_json(d / 'moments.json', {'liveDurationSec': 60.0, 'newDurationSec': 50.0,
                                            'moments': [{'key': 'a', 'live': 10.0}, {'key': 'b', 'live': 41.3}]})
            done = self.run_cli('--new', str(d / 'new.vtt'), '--moments', str(d / 'moments.json'), '--out', str(d / 'retime.json'),
                                '--old-render', str(old), '--new-render', str(new), '--work', str(d / 'work'))
            self.assertEqual(done.returncode, 0, done.stderr)
            data = json.loads((d / 'retime.json').read_text(encoding='utf-8'))
            self.assertEqual([(m['proposed'], m['confidence']) for m in data['moments']], [(10.0, 'high'), (31.3, 'high')])
            self.assertAlmostEqual(data['coverage'], 100 / 120, places=2)


if __name__ == '__main__':
    unittest.main()
