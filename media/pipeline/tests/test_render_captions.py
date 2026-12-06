"""Tests for the cue times in render.py's captions (stdlib unittest). Nothing is rendered: ffmpeg is
replaced by a fake.

Run from the repo root:  python media/pipeline/tests/test_render_captions.py

A cue stays up CUE_TAIL (0.15 s) after its last word, but never past the next cue's start: the cues
split off by the 5.5 s or 84-character rule (no pause in the speech) used to run 0.15 s into the next
one, and the player drew both for that moment (1,127 of the 1,485 cue changes in the lesson files).
The last cue ends by the rendered video's length.
"""

from __future__ import annotations

import io
import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
sys.path.insert(0, str(PIPELINE))
import render  # noqa: E402


def stamp(s: str) -> float:
    h, m, rest = s.split(':')
    return int(h) * 3600 + int(m) * 60 + float(rest)


def cue_times(vtt: str) -> list[tuple[float, float]]:
    """(start, end) of every cue, in file order."""
    out = []
    for line in vtt.split('\n'):
        if '-->' in line:
            left, _, right = line.partition('-->')
            out.append((stamp(left.strip()), stamp(right.strip())))
    return out


def said(*runs: tuple[float, list[str]], step: float = 0.3, length: float = 0.2) -> list[dict]:
    """Whisper words: each run starts at its time, one word every `step` s, each `length` s long."""
    words = []
    for at, run in runs:
        for k, w in enumerate(run):
            words.append({'start': round(at + step * k, 3), 'end': round(at + step * k + length, 3), 'word': f' {w}', 'p': 0.9})
    return words


class CueTimes(unittest.TestCase):
    def captions(self, words: list[dict], length: float | None = None, clip_len: float = 60.0) -> str:
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            (work / 'clip').mkdir()
            (work / 'clip' / 'transcript.json').write_text(json.dumps({'duration': clip_len, 'segments': [
                {'start': words[0]['start'], 'end': words[-1]['end'], 'text': 'x', 'words': words}]}), encoding='utf-8')
            edl = {'id': 'v', 'segments': [{'clip': 'clip', 'in': 0.0, 'out': clip_len}]}
            with mock.patch.object(render, 'WORK', work):
                return render.captions(edl) if length is None else render.captions(edl, length)

    def test_a_cue_cut_by_the_time_rule_ends_where_the_next_starts(self) -> None:
        # 30 short words with no pause: the first cue is cut after 5.5 s (word 18 would end past 6.0 s)
        vtt = self.captions(said((0.5, ['go'] * 30)))
        times = cue_times(vtt)
        self.assertEqual(len(times), 2)
        # its last word ends at 5.8 s: 5.95 s with the tail, but the next cue starts at 5.9 s
        self.assertEqual(times[0], (0.5, 5.9))
        self.assertEqual(times[1][0], 5.9)

    def test_a_cue_cut_by_the_length_rule_ends_where_the_next_starts(self) -> None:
        # 15-letter words: the sixth would take the cue past 84 characters, 1.8 s in
        vtt = self.captions(said((0.5, ['differentiation'] * 8)))
        times = cue_times(vtt)
        self.assertEqual(len(times), 2)
        self.assertEqual(times[0], (0.5, 2.0))
        self.assertEqual(times[1][0], 2.0)

    def test_a_cue_before_a_pause_keeps_its_tail(self) -> None:
        # a pause of 0.9 s (over 0.8 s) between the runs ends the first cue on its own
        vtt = self.captions(said((0.5, ['one', 'two', 'three', 'four', 'five', 'six']), (3.1, ['seven', 'eight'])))
        times = cue_times(vtt)
        self.assertEqual(len(times), 2)
        self.assertEqual(times[0], (0.5, 2.35))  # the last word ends at 2.2 s
        self.assertEqual(times[1][0], 3.1)

    def test_the_last_cue_ends_by_the_video_length(self) -> None:
        words = said((0.5, ['one', 'two', 'three', 'four', 'five', 'six']))  # the last word ends at 2.2 s
        self.assertEqual(cue_times(self.captions(words, 2.3))[-1], (0.5, 2.3))
        self.assertEqual(cue_times(self.captions(words, 9.0))[-1], (0.5, 2.35))
        # without a length (as before): the tail as it is
        self.assertEqual(cue_times(self.captions(words))[-1], (0.5, 2.35))
        # a length before the cue's start never makes its end come first
        self.assertEqual(cue_times(self.captions(words, 0.2))[-1], (0.5, 0.5))

    def test_no_cue_runs_into_the_next_or_past_the_end(self) -> None:
        # speech with and without pauses, long and short words: every kind of cut
        runs = []
        at = 0.4
        for k in range(12):
            run = (['derivative', 'of', 'the', 'function'] * (k % 4 + 2))[: 6 + 3 * (k % 5)]
            runs.append((at, run))
            at += 0.3 * len(run) + (1.2 if k % 3 == 0 else 0.1)
        words = said(*runs)
        length = words[-1]['end'] + 0.05
        times = cue_times(self.captions(words, length, clip_len=at + 5))
        self.assertGreaterEqual(len(times), 10)
        for (s1, e1), (s2, _) in zip(times, times[1:]):
            self.assertLessEqual(e1, s2)
            self.assertLess(s1, e1)
        self.assertLessEqual(times[-1][1], round(length, 3))
        # the cut in speech with no pause is where most cues met, and those now meet exactly
        self.assertGreater(sum(1 for (_, e1), (s2, _) in zip(times, times[1:]) if e1 == s2), 3)


class MainPassesTheLength(unittest.TestCase):
    """main() hands captions() the rendered length that ffprobe reports."""

    def test_the_rendered_captions_end_by_the_video_length(self) -> None:
        words = said((0.5, ['one', 'two', 'three', 'four', 'five', 'six']))  # the last word ends at 2.2 s
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / 'work' / 'clip').mkdir(parents=True)
            (root / 'work' / 'clip' / 'probe.json').write_text(json.dumps({'file': str(root / 'raw.mov'), 'duration': 3.0}), encoding='utf-8')
            (root / 'work' / 'clip' / 'transcript.json').write_text(json.dumps({'duration': 3.0, 'segments': [
                {'start': 0.5, 'end': 2.2, 'text': 'x', 'words': words}]}), encoding='utf-8')
            edl = root / 'v.json'
            edl.write_text(json.dumps({'id': 'v', 'title': 'T', 'segments': [{'clip': 'clip', 'in': 0.0, 'out': 2.25}], 'marks': [],
                                       'poster_t': 1.0}), encoding='utf-8')

            def run(cmd: list[str], **kw):
                if cmd[0] == 'ffprobe':
                    return subprocess.CompletedProcess(cmd, 0, stdout='2.25\n', stderr='')
                Path(cmd[-1]).write_bytes(b'video')
                return subprocess.CompletedProcess(cmd, 0, stdout='', stderr='')

            fake_ffmpeg = mock.patch.object(render.subprocess, 'run', side_effect=run)
            with mock.patch.object(render, 'WORK', root / 'work'), fake_ffmpeg, redirect_stdout(io.StringIO()):
                render.main([str(edl), '--out-dir', str(root / 'out'), '--encoder', 'libx264'])
            vtt = (root / 'out' / 'v.vtt').read_text(encoding='utf-8')
        # 2.35 s with the tail; the video is 2.25 s long
        self.assertEqual(cue_times(vtt), [(0.5, 2.25)])


if __name__ == '__main__':
    unittest.main()
