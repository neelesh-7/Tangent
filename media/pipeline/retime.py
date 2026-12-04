"""Propose new times for the moments of a lesson video replaced from the admin dashboard (docs/REUPLOAD.md).

Usage (from anywhere; plain `python`, standard library only):
  python media/pipeline/retime.py --old <live.vtt> --new <new.vtt> --moments <moments.json> --out <retime.json>
      [--old-render <live.render.json>] [--new-render <new.render.json> | --new-transcript <transcript.json>]
      [--work <dir>]

<live.vtt> is the captions of the video the site plays now, <new.vtt> the new video's (render.py's).
--old may be left out when the lesson has no captions now.

Word times. Captions only give a time to the first word of each cue, so when it can, retime.py takes
every word's own time from the Whisper transcripts the videos were made from instead:
- --old-render: the render map of the video the site plays now (media/edl/<id>.render.json); its
  words are the transcripts of its clips (<work>/<clip>/transcript.json) mapped onto the video the way
  render.py maps them for the captions (a word inside a kept segment, give or take 0.05 s, moves by
  the segment's final start, divided by its speed), except that each word goes where it is heard:
  render.py's video is whole frames, so every segment runs up to a frame longer than the map says
  and the map falls behind the video, by 0.07 to 0.36 s at the end of a lesson (seg_length; it reads
  the clips' lengths from <work>/<clip>/probe.json when it can), and its denoiser delays all the
  sound by 0.025 s (SOUND_LAG);
- --new-render: the same for the new video (the job's render map); or --new-transcript: a transcript
  already on the new video's timeline (a finished video used as uploaded).
--work is where the clips' folders are (default media/work). A side whose render map or a clip's
transcript is missing or unusable, or whose render map is more than 1 s off that video's length
(from moments.json), falls back to its captions, and the run says so.

<moments.json> is what worker.py writes from the job:
  {"liveDurationSec": 188.9, "newDurationSec": 201.4, "moments": [{"key": "notes:qr-ex", "live": 7.8}, ...]}
(a bare list of moments works too; the two lengths are then 0).

How: both videos become words with times (compared lower-case without punctuation and in the captions'
Canadian spelling, so a transcript's "kilometers" matches the captions' "kilometres"; from captions,
tags and [bracketed] editorial text are dropped, the first word of each cue keeps the cue's start and
the others are spread evenly over the cue), and the two word lists are aligned with
difflib.SequenceMatcher (autojunk off). For each moment the matched words in [live, live + 4 s] give
the shift, and the proposal is live + their median shift (a matched word with its own time on both
sides, from a transcript or at a cue start, counts 8 times as much as one spread over a cue):
- high confidence: 6 or more matched words whose shifts differ by under 0.3 s (from captions alone,
  words spread over a cue can agree and still be a few tenths off);
- otherwise the window widens to [live - 4 s, live + 8 s] and the proposal is low confidence;
- no matched word at all: no proposal (null), confidence none: the moment is likely gone.
When a window's words occur more than once in the new video (the teacher said it twice), the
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
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

from render import fix_word

NARROW = (0.0, 4.0)  # s around a moment: [live, live + 4)
WIDE = (-4.0, 8.0)  # s: [live - 4, live + 8)
CONTEXT = 60.0  # s each side of a moment whose shifts tell which of two occurrences is meant
HIGH_MATCHES = 6
HIGH_SPREAD = 0.3  # s
MIN_PHRASE = 3  # words a repeated phrase needs before it counts as one
EXACT_WEIGHT = 8  # a matched word with its own time on both sides, against one spread over a cue
SAME_SEC = 0.05
TEXT_MAX = 120
EDGE = 0.05  # s a word may stick out of a kept segment and still be in the video (render.py's rule)
RENDER_SLACK = 1.0  # s a render map's length may differ from its video's
FPS = 30  # render.py's video frame rate (its fps=30 filter)
CLIP_GAIN = 0.0018  # frames a second the phones' 30 fps clips run over 30 (30.0016 to 30.0020 measured)
TICKS = 20  # the clips' timestamps are in 1/600 s: 20 to a frame
SOUND_LAG = 0.025  # s render.py's denoiser (afftdn) delays all of a video's sound (0.0248 to 0.0250 measured)
WORK = Path(__file__).resolve().parents[1] / 'work'  # where prep.py and transcribe.py write

TIME_RE = re.compile(r'^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$')
TAG_RE = re.compile(r'<[^>]*>')
EDITORIAL_RE = re.compile(r'\[[^\]]*\]')
TOKEN_RE = re.compile(r'[^a-z0-9]')
CLIP_RE = re.compile(r'[A-Za-z0-9][A-Za-z0-9._-]*')


class BadInput(Exception):
    """A missing or unreadable input (exit 2)."""


class NoWordTimes(Exception):
    """A side's word times can't be had (it falls back to its captions); the message says why."""


@dataclass(frozen=True)
class Word:
    t: float
    tok: str  # lower-case letters and digits only, spelled as the captions are (token())
    raw: str  # as written (for oldText / newText)
    exact: bool = True  # its own time: a transcript word, or the first word of a caption cue


def token(raw: str) -> str:
    """A word as the two sides compare it: lower-case letters and digits only, in the captions' Canadian
    spelling (render.py's fix_word), so a transcript's "kilometers" matches the captions' "kilometres"."""
    return TOKEN_RE.sub('', fix_word(raw).lower())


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
    """The words of the captions with a time each, spread evenly over their cue (only the first word's
    is exact: render.py starts a cue at its first word)."""
    words = []
    for start, end, text in cues_of(vtt):
        text = EDITORIAL_RE.sub(' ', TAG_RE.sub(' ', text))
        raw = [w for w in text.split() if token(w)]
        for i, w in enumerate(raw):
            words.append(Word(start + (end - start) * i / len(raw), token(w), w, exact=i == 0))
    words.sort(key=lambda w: w.t)
    return words


# ---------------------------------------------------------------------------- transcripts


def _time(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        return None
    return float(value)


def transcript_words(data: Any) -> list[tuple[float, float, str]]:
    """(start, end, word) of every word of a Whisper transcript.json ({segments: [{words: [{start, end,
    word}]}]}); a word without both times is skipped."""
    if not isinstance(data, dict) or not isinstance(data.get('segments'), list):
        raise NoWordTimes('not a transcript')
    out = []
    for seg in data['segments']:
        for w in (seg.get('words') if isinstance(seg, dict) else None) or []:
            if not isinstance(w, dict) or not isinstance(w.get('word'), str):
                continue
            start, end = _time(w.get('start')), _time(w.get('end'))
            if start is not None and end is not None and token(w['word']):
                out.append((start, max(start, end), w['word'].strip()))
    return out


def words_of_transcript(data: Any) -> list[Word]:
    """A transcript already on the video's own timeline (a finished video used as uploaded)."""
    words = [Word(start, token(w), w) for start, _, w in transcript_words(data)]
    if not words:
        raise NoWordTimes('the transcript has no words with times')
    return sorted(words, key=lambda w: w.t)


def seg_length(a: float, b: float, speed: float = 1.0, clip_length: float | None = None) -> float:
    """How long the segment of a clip kept from a to b (s) at this speed really runs in render.py's
    video, where the render map gives it (b - a) / speed.

    render.py cuts it with -ss a -t (b - a), to the ms. Its sound is the cut exactly, over the speed.
    Its video keeps the clip's frames from the first one at or after a, while under the cut's length
    after that frame. At 30 fps that is the cut rounded up to whole frames, plus a frame now and
    then: the phones' clips run a 1/600 s tick ahead about every 28 s. fps=30 then makes the time
    from the first kept frame to the first one past the cut, over the speed, into whole frames. A cut
    that runs into the clip's end (clip_length, from probe.json) stops there, so its video ends with
    the clip's last whole frame after a. The concat filter starts the next segment where the longer of
    the video and the sound ends: up to a frame after the map's start for each segment before it.
    On the 14 lessons this gives every segment's start within one frame of the real video
    (the map alone is up to 0.29 s early)."""
    cut = round(b - a, 3)
    gain = cut * CLIP_GAIN  # frames the clip gains over 30 fps in the cut, a tick at a time
    clip_frames = math.ceil(round(cut * FPS + math.floor(gain * TICKS) / TICKS, 6))
    frames = math.floor((clip_frames - gain) / speed + 0.5)
    sound = cut
    if clip_length is not None and clip_length > a:
        frames = min(frames, math.floor(round((clip_length - a) * FPS / speed, 6)))
        sound = min(sound, clip_length - a)
    return max(frames / FPS, sound / speed)


def words_of_render(render: Any, transcript_of: Callable[[str], Any],
                    length_of: Callable[[str], float | None] = lambda clip: None) -> list[Word]:
    """The words of a rendered video: each segment's words from its clip's transcript, moved onto the
    video as render.py moves them for the captions, but from where the segment's sound really starts
    in the video: its final_start, plus what the segments before it run over their map length
    (seg_length), plus SOUND_LAG. transcript_of(clip) gives a clip's transcript.json data (or raises
    NoWordTimes); length_of(clip) the clip's length in seconds, or None when unknown."""
    segments = render.get('segments') if isinstance(render, dict) else None
    if not isinstance(segments, list) or not segments:
        raise NoWordTimes('the render map has no segments')
    cache: dict[str, list[tuple[float, float, str]]] = {}
    lengths: dict[str, float | None] = {}
    words, offset, late = [], 0.0, 0.0
    for seg in segments:
        if not isinstance(seg, dict):
            raise NoWordTimes('a segment of the render map is malformed')
        clip, a, b, speed = seg.get('clip'), _time(seg.get('in')), _time(seg.get('out')), _time(seg.get('speed', 1))
        if not isinstance(clip, str) or not CLIP_RE.fullmatch(clip) or a is None or b is None or speed is None or speed <= 0:
            raise NoWordTimes('a segment of the render map is malformed')
        start = _time(seg.get('final_start'))
        start = offset if start is None else start
        if clip not in cache:
            cache[clip] = transcript_words(transcript_of(clip))
            lengths[clip] = _time(length_of(clip))
        for s, e, w in cache[clip]:
            if s >= a - EDGE and e <= b + EDGE:
                words.append(Word(start + late + SOUND_LAG + (s - a) / speed, token(w), w))
        offset = start + (b - a) / speed
        late += seg_length(a, b, speed, lengths[clip]) - (b - a) / speed
    if not words:
        raise NoWordTimes("no transcript word is inside the render map's segments")
    return sorted(words, key=lambda w: w.t)


def clip_transcripts(work: Path) -> Callable[[str], Any]:
    """transcript_of for words_of_render: <work>/<clip>/transcript.json."""
    def transcript_of(clip: str) -> Any:
        path = work / clip / 'transcript.json'
        try:
            return json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError) as e:
            raise NoWordTimes(f'no readable transcript for the clip {clip}') from e
    return transcript_of


def clip_lengths(work: Path) -> Callable[[str], float | None]:
    """length_of for words_of_render: the duration in <work>/<clip>/probe.json (prep.py's), or None."""
    def length_of(clip: str) -> float | None:
        try:
            data = json.loads((work / clip / 'probe.json').read_text(encoding='utf-8'))
        except (OSError, ValueError):
            return None
        length = _time(data.get('duration')) if isinstance(data, dict) else None
        return length if length is not None and length > 0 else None
    return length_of


def check_length(render: Any, duration: float) -> None:
    """A render map is used only for a video of its length (when both lengths are known)."""
    length = _time(render.get('duration')) if isinstance(render, dict) else None
    if duration > 0 and length is not None and abs(length - duration) > RENDER_SLACK:
        raise NoWordTimes(f'the render map is {length:.1f} s long, not {duration:.1f} s')


# ---------------------------------------------------------------------------- matching


def weighted_median(pairs: list[tuple[float, float]]) -> float:
    """The median of (value, weight) pairs; with equal weights, statistics.median of the values."""
    pairs = sorted(pairs)
    half = sum(w for _, w in pairs) / 2
    acc = 0.0
    for k, (v, w) in enumerate(pairs):
        acc += w
        if abs(acc - half) <= 1e-9 and k + 1 < len(pairs):
            return (v + pairs[k + 1][0]) / 2
        if acc > half:
            return v
    return pairs[-1][0]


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

    def shift(self, i: int, j: int) -> tuple[float, float]:
        """(the shift of live word i to new word j, its weight)."""
        o, n = self.old[i], self.new[j]
        return n.t - o.t, EXACT_WEIGHT if o.exact and n.exact else 1

    def shifts(self, idx: list[int]) -> list[tuple[float, float]]:
        return [self.shift(i, self.pairs[i]) for i in idx if i in self.pairs]

    def occurrences(self, phrase: list[str]) -> list[int]:
        """Where the new video says exactly these words, in order (start indices)."""
        n = len(phrase)
        first = phrase[0]
        return [s for s in range(len(self.new_tok) - n + 1) if self.new_tok[s] == first and self.new_tok[s:s + n] == phrase]

    def best_shifts(self, idx: list[int], target: float) -> list[tuple[float, float]]:
        """The shifts of these live words. Candidates: the alignment's, and, when the words form a
        phrase of MIN_PHRASE or more that the new video says word for word, each place it says it.
        The candidate whose median shift is nearest `target` wins (the alignment's on a tie)."""
        found = self.shifts(idx)
        cands = [found] if found else []
        if len(idx) >= MIN_PHRASE:
            for s in self.occurrences([self.old[i].tok for i in idx]):
                cands.append([self.shift(i, s + k) for k, i in enumerate(idx)])
        if not cands:
            return []
        return min(cands, key=lambda ds: abs(weighted_median(ds) - target))

    def context_shift(self, live: float) -> float:
        """The usual shift of the matched words around a moment, outside its wide window (0 when none)."""
        around = self.window(live - CONTEXT, live + WIDE[0]) + self.window(live + WIDE[1], live + CONTEXT)
        found = self.shifts(around)
        return weighted_median(found) if found else 0.0

    def text_at(self, words: list[Word], times: list[float], t: float) -> str:
        lo, hi = bisect.bisect_left(times, t + NARROW[0]), bisect.bisect_left(times, t + NARROW[1])
        text = ' '.join(w.raw for w in words[lo:hi])
        return text if len(text) <= TEXT_MAX else text[:TEXT_MAX - 3].rstrip() + '...'

    def propose(self, key: str, live: float, new_duration: float) -> dict[str, Any]:
        target = self.context_shift(live)
        found = self.best_shifts(self.window(live + NARROW[0], live + NARROW[1]), target)
        confidence = 'high'
        ds = [d for d, _ in found]
        if not (len(found) >= HIGH_MATCHES and max(ds) - min(ds) < HIGH_SPREAD):
            found = self.best_shifts(self.window(live + WIDE[0], live + WIDE[1]), target)
            confidence = 'low' if found else 'none'
        proposed = None
        if found:
            t = live + weighted_median(found)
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


def retime(old_vtt: str | None, new_vtt: str | None, moments: list[dict[str, Any]], live_duration: float = 0.0,
           new_duration: float = 0.0, *, old_words: list[Word] | None = None, new_words: list[Word] | None = None) -> dict[str, Any]:
    """The retime.json object (see the module docstring). old_words / new_words (word times from the
    transcripts) are used in place of that side's captions when given."""
    old = old_words if old_words is not None else words_of(old_vtt) if old_vtt else []
    new = new_words if new_words is not None else words_of(new_vtt) if new_vtt else []
    r = Retimer(old, new)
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


def read_json(path: Path, what: str) -> Any:
    """A JSON input that was given: unreadable is bad input; not JSON means no word times."""
    text = read(path, what)
    try:
        return json.loads(text)
    except ValueError as e:
        raise NoWordTimes(f'the {what} {path.name} is not JSON') from e


def side_words(render: Path | None, transcript: Path | None, work: Path, duration: float, what: str) -> list[Word]:
    """One side's words with their own times (NoWordTimes when there are none to be had)."""
    if transcript is not None:
        return words_of_transcript(read_json(transcript, f'{what} transcript'))
    if render is None:
        raise NoWordTimes('no render map given')
    data = read_json(render, f'{what} render map')
    check_length(data, duration)
    return words_of_render(data, clip_transcripts(work), clip_lengths(work))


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
    ap.add_argument('--old-render', type=Path, help='the render map of the video that plays now (its words get their own times)')
    new_side = ap.add_mutually_exclusive_group()
    new_side.add_argument('--new-render', type=Path, help="the new video's render map (the job's)")
    new_side.add_argument('--new-transcript', type=Path, help="a transcript on the new video's own timeline")
    ap.add_argument('--work', type=Path, default=WORK,
                    help="where the clips' transcripts and lengths are (<work>/<clip>/transcript.json and probe.json)")
    args = ap.parse_args(argv)
    notes: list[str] = []
    try:
        try:
            data = json.loads(read(args.moments, 'moments'))
        except ValueError as e:
            raise BadInput(f'the moments {args.moments.name} are not JSON: {e}') from e
        moments, live, new = read_moments(data)
        words: dict[str, list[Word] | None] = {}
        for what, render, transcript, duration in (('live', args.old_render, None, live),
                                                   ('new', args.new_render, args.new_transcript, new)):
            try:
                words[what] = side_words(render, transcript, args.work, duration, what)
            except NoWordTimes as e:
                words[what] = None
                if render is not None or transcript is not None:
                    notes.append(f'{what}: {e}')
        old_vtt = read(args.old, 'live captions') if args.old else None
        new_vtt = read(args.new, 'new captions')
        result = retime(old_vtt, new_vtt, moments, live, new, old_words=words['live'], new_words=words['new'])
    except BadInput as e:
        print(f'bad input: {e}', file=sys.stderr)
        return 2
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding='utf-8')
    need = sum(m['confidence'] != 'high' for m in result['moments'])
    source = ', '.join(f"{what} {'word times' if words[what] is not None else 'captions'}" for what in ('live', 'new'))
    print(f"retime: matched {result['coverage']:.0%} of the live words ({source}); {len(result['moments'])} moment(s), "
          f'{need} need a look' + (' (same timing)' if result['sameTiming'] else ''))
    for note in notes:
        print(f'retime: {note}; using the captions')
    return 0


if __name__ == '__main__':
    sys.exit(main())
