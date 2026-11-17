"""Propose new times for the moments of a lesson video replaced from the admin dashboard (docs/REUPLOAD.md).

Usage (from anywhere; plain `python`, standard library only):
  python media/pipeline/retime.py --old <live.vtt> --new <new.vtt> --moments <moments.json> --out <retime.json>

<live.vtt> is the captions of the video the site plays now, <new.vtt> the new video's (render.py's).
--old may be left out when the lesson has no captions now: nothing can be matched, so every proposal
is null. <moments.json> is what worker.py writes from the job:
  {"liveDurationSec": 188.9, "newDurationSec": 201.4, "moments": [{"key": "notes:qr-ex", "live": 7.8}, ...]}
(a bare list of moments works too; the two lengths are then 0).

How: both captions become words with times (each cue's words spread evenly over the cue; tags and
[bracketed] editorial text dropped; compared lower-case without punctuation), and the two word lists
are aligned with difflib.SequenceMatcher (autojunk off). For each moment the matched words in
[live, live + 4 s] give the shift, and the proposal is live + the median shift:
- high confidence: 6 or more matched words whose shifts differ by under 0.5 s;
- otherwise the window widens to [live - 4 s, live + 8 s] and the proposal is low confidence;
- no matched word at all: no proposal (null), confidence none: the moment is likely gone.
When a window's words occur more than once in the new captions (the teacher said it twice), the
occurrence whose shift is nearest the shift of the words around the moment is used, not just the
first one the alignment found.

Writes <retime.json> (src/admin/replaceTypes.ts, RetimeJson):
  {version: 1, liveDurationSec, newDurationSec, coverage (share of the live words matched, 0 to 1),
   sameTiming (every proposal is the live time itself), moments: [{key, live, proposed (0.1 s, inside
   the new video, or null), confidence (high, low or none), matched (words used), oldText (the live
   words at the moment), newText (the new words at the proposal)}]}
Exit 0: written. Exit 2: a missing or unreadable input.
"""

from __future__ import annotations

import argparse
import bisect
import difflib
import json
import math
import re
import statistics
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

NARROW = (0.0, 4.0)  # s around a moment: [live, live + 4)
WIDE = (-4.0, 8.0)  # s: [live - 4, live + 8)
CONTEXT = 60.0  # s each side of a moment whose shifts tell which of two occurrences is meant
HIGH_MATCHES = 6
HIGH_SPREAD = 0.5  # s
MIN_PHRASE = 3  # words a repeated phrase needs before it counts as one
SAME_SEC = 0.05
TEXT_MAX = 120

TIME_RE = re.compile(r'^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$')
TAG_RE = re.compile(r'<[^>]*>')
EDITORIAL_RE = re.compile(r'\[[^\]]*\]')
TOKEN_RE = re.compile(r'[^a-z0-9]')


class BadInput(Exception):
    """A missing or unreadable input (exit 2)."""


@dataclass(frozen=True)
class Word:
    t: float
    tok: str  # lower-case letters and digits only
    raw: str  # as written (for oldText / newText)


# ---------------------------------------------------------------------------- captions


def parse_time(text: str) -> float | None:
    m = TIME_RE.match(text.strip())
    if not m:
        return None
    h, mm, ss, frac = m.groups()
    return int(h or 0) * 3600 + int(mm) * 60 + int(ss) + int(frac.ljust(3, '0')) / 1000


def cues_of(vtt: str) -> list[tuple[float, float, str]]:
    """(start, end, text) for every cue of a WebVTT file, in file order."""
    out = []
    for block in re.split(r'\n\s*\n', vtt.replace('\r\n', '\n').replace('\r', '\n')):
        lines = block.split('\n')
        for k, line in enumerate(lines):
            if '-->' not in line:
                continue
            left, _, right = line.partition('-->')
            start, end = parse_time(left), parse_time(right.split()[0] if right.split() else '')
            if start is not None and end is not None:
                out.append((start, max(end, start), ' '.join(lines[k + 1:])))
            break
    return out


def words_of(vtt: str) -> list[Word]:
    """The words of the captions with a time each, spread evenly over their cue."""
    words = []
    for start, end, text in cues_of(vtt):
        text = EDITORIAL_RE.sub(' ', TAG_RE.sub(' ', text))
        raw = [w for w in text.split() if TOKEN_RE.sub('', w.lower())]
        for i, w in enumerate(raw):
            words.append(Word(start + (end - start) * i / len(raw), TOKEN_RE.sub('', w.lower()), w))
    words.sort(key=lambda w: w.t)
    return words


# ---------------------------------------------------------------------------- matching


class Retimer:
    def __init__(self, old: list[Word], new: list[Word]):
        self.old, self.new = old, new
        self.old_t = [w.t for w in old]
        self.new_t = [w.t for w in new]
        self.new_tok = [w.tok for w in new]
        sm = difflib.SequenceMatcher(None, [w.tok for w in old], self.new_tok, autojunk=False)
        self.pairs: dict[int, int] = {}
        for a, b, size in sm.get_matching_blocks():
            for k in range(size):
                self.pairs[a + k] = b + k

    def coverage(self) -> float:
        return len(self.pairs) / len(self.old) if self.old else 0.0

    def window(self, lo: float, hi: float) -> list[int]:
        """Indices of the live words in [lo, hi)."""
        return list(range(bisect.bisect_left(self.old_t, lo), bisect.bisect_left(self.old_t, hi)))

    def shifts(self, idx: list[int]) -> list[float]:
        return [self.new[self.pairs[i]].t - self.old[i].t for i in idx if i in self.pairs]

    def occurrences(self, phrase: list[str]) -> list[int]:
        """Where the new captions say exactly these words, in order (start indices)."""
        n = len(phrase)
        first = phrase[0]
        return [s for s in range(len(self.new_tok) - n + 1) if self.new_tok[s] == first and self.new_tok[s:s + n] == phrase]

    def best_shifts(self, idx: list[int], target: float) -> list[float]:
        """The shifts of these live words. Candidates: the alignment's, and, when the words form a
        phrase of MIN_PHRASE or more that the new captions say word for word, each place they say it.
        The candidate whose median shift is nearest `target` wins (the alignment's on a tie)."""
        found = self.shifts(idx)
        cands = [found] if found else []
        if len(idx) >= MIN_PHRASE:
            for s in self.occurrences([self.old[i].tok for i in idx]):
                cands.append([self.new[s + k].t - self.old[i].t for k, i in enumerate(idx)])
        if not cands:
            return []
        return min(cands, key=lambda ds: abs(statistics.median(ds) - target))

    def context_shift(self, live: float) -> float:
        """The usual shift of the matched words around a moment, outside its wide window (0 when none)."""
        around = self.window(live - CONTEXT, live + WIDE[0]) + self.window(live + WIDE[1], live + CONTEXT)
        found = self.shifts(around)
        return statistics.median(found) if found else 0.0

    def text_at(self, words: list[Word], times: list[float], t: float) -> str:
        lo, hi = bisect.bisect_left(times, t + NARROW[0]), bisect.bisect_left(times, t + NARROW[1])
        text = ' '.join(w.raw for w in words[lo:hi])
        return text if len(text) <= TEXT_MAX else text[:TEXT_MAX - 3].rstrip() + '...'

    def propose(self, key: str, live: float, new_duration: float) -> dict[str, Any]:
        target = self.context_shift(live)
        found = self.best_shifts(self.window(live + NARROW[0], live + NARROW[1]), target)
        confidence = 'high'
        if not (len(found) >= HIGH_MATCHES and max(found) - min(found) < HIGH_SPREAD):
            found = self.best_shifts(self.window(live + WIDE[0], live + WIDE[1]), target)
            confidence = 'low' if found else 'none'
        proposed = None
        if found:
            t = live + statistics.median(found)
            if new_duration > 0:
                t = min(t, new_duration)
            proposed = round(max(t, 0.0), 1)
        return {
            'key': key,
            'live': live,
            'proposed': proposed,
            'confidence': confidence,
            'matched': len(found),
            'oldText': self.text_at(self.old, self.old_t, live),
            'newText': self.text_at(self.new, self.new_t, proposed) if proposed is not None else '',
        }


def retime(old_vtt: str | None, new_vtt: str, moments: list[dict[str, Any]], live_duration: float = 0.0,
           new_duration: float = 0.0) -> dict[str, Any]:
    """The retime.json object (see the module docstring)."""
    r = Retimer(words_of(old_vtt) if old_vtt else [], words_of(new_vtt))
    out = [r.propose(m['key'], m['live'], new_duration) for m in moments]
    same = bool(out) and all(m['proposed'] is not None and abs(m['proposed'] - m['live']) <= SAME_SEC for m in out)
    return {
        'version': 1,
        'liveDurationSec': live_duration,
        'newDurationSec': new_duration,
        'coverage': round(r.coverage(), 3),
        'sameTiming': same,
        'moments': out,
    }


# ---------------------------------------------------------------------------- the command


def _num(value: Any, what: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise BadInput(f'{what} must be a number')
    return float(value)


def read_moments(data: Any) -> tuple[list[dict[str, Any]], float, float]:
    """(moments [{key, live}], live length, new length) from moments.json."""
    if isinstance(data, list):
        data = {'moments': data}
    if not isinstance(data, dict) or not isinstance(data.get('moments'), list):
        raise BadInput('moments.json must be {"moments": [...]} or a list')
    moments = []
    for i, m in enumerate(data['moments']):
        if not isinstance(m, dict) or not isinstance(m.get('key'), str) or not m['key']:
            raise BadInput(f'moment {i + 1} needs a key')
        moments.append({'key': m['key'], 'live': _num(m.get('live'), f'moment {i + 1} live')})
    live = _num(data.get('liveDurationSec', 0), 'liveDurationSec')
    new = _num(data.get('newDurationSec', 0), 'newDurationSec')
    return moments, live, new


def read(path: Path, what: str) -> str:
    try:
        return path.read_text(encoding='utf-8')
    except OSError as e:
        raise BadInput(f'cannot read the {what} {path.name}: {e.strerror or e}') from e


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8', errors='replace')  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description='Propose new times for a replaced video (see the module docstring).')
    ap.add_argument('--old', type=Path, help='captions of the video that plays now (leave out when there are none)')
    ap.add_argument('--new', type=Path, required=True, help="the new video's captions")
    ap.add_argument('--moments', type=Path, required=True, help='the moments to re-time (moments.json)')
    ap.add_argument('--out', type=Path, required=True, help='where to write retime.json')
    args = ap.parse_args(argv)
    try:
        try:
            data = json.loads(read(args.moments, 'moments'))
        except ValueError as e:
            raise BadInput(f'the moments {args.moments.name} are not JSON: {e}') from e
        moments, live, new = read_moments(data)
        result = retime(read(args.old, 'live captions') if args.old else None, read(args.new, 'new captions'), moments, live, new)
    except BadInput as e:
        print(f'bad input: {e}', file=sys.stderr)
        return 2
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding='utf-8')
    need = sum(m['confidence'] != 'high' for m in result['moments'])
    print(f"retime: matched {result['coverage']:.0%} of the live captions; {len(result['moments'])} moment(s), "
          f'{need} need a look' + (' (same timing)' if result['sameTiming'] else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
