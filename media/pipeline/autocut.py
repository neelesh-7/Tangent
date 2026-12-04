"""First-draft edit (EDL) for one prepared clip: safe cuts only, each with its reason.

Usage: python autocut.py <clip_id> --id <media-id> --title "<title>" [--out <edl.json>]
                         [--report <report.json>] [--work <dir>] [--force]

Reads <work>/<clip_id>/transcript.json (Whisper word times), silence.json and probe.json, written by
prep.py and transcribe.py (<work> defaults to media/work). Writes:
  * an EDL shaped like media/edl/quotient-rule.json (id, title, segments [{clip, in, out, note,
    speed?}], marks, poster_t, est_duration) to --out (default media/edl/<media-id>.json; an
    existing EDL is never overwritten without --force);
  * a JSON report to --report (default <work>/<clip_id>/autocut.json): every decision with its
    reason, in source seconds and (about, before verify_cuts.py --snap) final-video seconds.
Neither quotes the transcript: the reasons give times and word counts only.

What it cuts, and nothing else:
  * dead air before the first word and after the last word, PAD_IN / PAD_OUT (verify_cuts.py) away
    from the word, and never into it (a quiet stretch in silence.json that ends just before the first
    word, or starts just after the last, moves the edge outward: Whisper sometimes starts a word late);
  * an earlier take: when a run of MIN_RUN (12) or more words is spoken again within WINDOW (90) s
    (align.py's repeat finder, word n-grams), the earlier take is dropped and the later take kept.
    Both ends move back to the start of their phrase (a pause of PHRASE_GAP s or more between words),
    so a take is dropped or kept whole, from its first word. It is dropped only when the later take
    says the earlier take's words again, in order: at least MIN_COVERAGE (60%) of them and all but
    MAX_UNMATCHED (6) (room for a stumble like "sorry, again"), and when there is no silent stretch
    of FAST_MIN_SILENCE s or more between the earlier take's words or in the pause before the later
    take (that could be board writing, and the cut would remove it whole; kept, it plays at 2x).
    A repeat that fails any test is kept and listed for review. The cut runs from where the kept
    footage before the earlier take ends to the later take, and its reason covers every second of it.
What it speeds up: silences of FAST_MIN_SILENCE (3) s or more in silence.json between kept words, and
just before an earlier take that is dropped (board writing for that passage, which the later take
needs too), play at FAST_SPEED (2x; render.py supports `speed`), so silent board writing is never
dropped. Everything else plays as recorded. The worker then runs verify_cuts.py --snap and
verify_cuts.py.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any, NamedTuple

from verify_cuts import PAD_IN, PAD_OUT, norm

MEDIA = Path(__file__).resolve().parents[1]
WORK = MEDIA / 'work'
EDL_DIR = MEDIA / 'edl'

MIN_RUN = 12  # words in a repeated run before it counts as a re-take
WINDOW = 90.0  # s between the two runs at most
MIN_COVERAGE = 0.6  # share of the earlier take's words the later take must say again
MAX_UNMATCHED = 6  # earlier-take words the later take may leave out (a stumble)
PHRASE_GAP = 0.8  # s between two words that starts a new phrase
FAST_MIN_SILENCE = 3.0  # s of silence (silence.json) before it is sped up
FAST_MIN_SPAN = 2.0  # s left after keeping the pads around the words
FAST_SPEED = 2
FAST_JOIN = 1.0  # two sped-up silences in one pause, less than this apart, become one
EDGE_SLACK = 1.5  # s: a silence edge this close to the first / last word moves the cut outward
WORD_GAP = 0.05  # s kept clear of a neighbouring word (verify_cuts.py's snapping rule)
ID_RE = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')


class Word(NamedTuple):
    tok: str
    start: float
    end: float


class Retake(NamedTuple):
    j: int  # first word of the earlier run
    i: int  # first word of the later run
    run: int  # words in the repeated run


# ---------------------------------------------------------------------------- input


def load_clip(work: Path, clip: str) -> tuple[list[Word], list[dict[str, float]], float]:
    d = work / clip
    transcript = json.loads((d / 'transcript.json').read_text(encoding='utf-8'))
    silences = json.loads((d / 'silence.json').read_text(encoding='utf-8')) if (d / 'silence.json').exists() else []
    duration = 0.0
    if (d / 'probe.json').exists():
        duration = float(json.loads((d / 'probe.json').read_text(encoding='utf-8')).get('duration') or 0)
    if duration <= 0:
        duration = float(transcript.get('duration') or 0)
    words = []
    for seg in transcript.get('segments', []):
        for w in seg.get('words') or []:
            tok = norm(str(w.get('word', '')))
            if tok:
                start = float(w['start'])
                words.append(Word(tok, start, max(start, float(w['end']))))
    words.sort(key=lambda w: w.start)
    if words and duration < words[-1].end:
        duration = words[-1].end
    spans = sorted(({'start': float(s['start']), 'end': float(s['end'])} for s in silences), key=lambda s: s['start'])
    return words, spans, duration


# ---------------------------------------------------------------------------- decisions


def find_retakes(words: list[Word], min_run: int = MIN_RUN, window: float = WINDOW) -> list[Retake]:
    """Runs of >= min_run words spoken again within `window` s (align.py's n-gram repeat finder; each
    later take is paired with the one just before it, so 12 takes of an intro give 11 pairs)."""
    toks = [w.tok for w in words]
    n = len(toks)
    last: dict[tuple[str, ...], int] = {}
    found = []
    i = 0
    while i + min_run <= n:
        key = tuple(toks[i : i + min_run])
        j = last.get(key)
        if j is not None and i >= j + min_run and 0 < words[i].start - words[j].start <= window:
            run = min_run
            while i + run < n and j + run < i and toks[j + run] == toks[i + run]:
                run += 1
            found.append(Retake(j, i, run))
            for k in range(i, i + run - min_run + 1):
                last[tuple(toks[k : k + min_run])] = k
            i += run - min_run + 1
            continue
        last[key] = i
        i += 1
    return found


def phrase_starts(words: list[Word], silences: list[dict[str, float]]) -> list[int]:
    """For each word, the index of the first word of its phrase (phrases split at pauses)."""
    starts, cur = [], 0
    for k, w in enumerate(words):
        if k > 0:
            prev = words[k - 1]
            paused = w.start - prev.end >= PHRASE_GAP or any(
                s['end'] - s['start'] >= PHRASE_GAP and prev.start < s['start'] and s['end'] <= w.start + 0.05 for s in silences)
            if paused:
                cur = k
        starts.append(cur)
    return starts


def judge_retake(words: list[Word], silences: list[dict[str, float]], starts: list[int], rt: Retake) -> dict[str, Any]:
    """Where the earlier take begins and ends (whole phrases), and whether dropping it is safe."""
    a, z = starts[rt.j], starts[rt.i]  # drop words [a, z): the earlier take, from its first word
    toks = [w.tok for w in words]
    out: dict[str, Any] = {'a': a, 'z': z, 'run': rt.run}
    if z <= rt.j:
        return {**out, 'safe': False, 'why': 'there is no pause between the two takes'}
    earlier = toks[a:z]
    later = toks[z : z + len(earlier) + 10]
    matched = sum(b.size for b in SequenceMatcher(None, earlier, later, autojunk=False).get_matching_blocks())
    coverage = matched / len(earlier)
    unmatched = len(earlier) - matched
    # silence from the earlier take's first word up to the later take's first word: the drop cuts all of it,
    # the pause before the later take too, so a long silence anywhere in there could be board writing.
    # A silence mostly in there counts at its silence.json length, as it does for the 2x rule: Whisper often
    # starts the later take's first word early, inside the silence (0.2 to 1 s on the owner's footage).
    lo, mid, hi = words[a].start, words[z - 1].end, words[z].start
    silent, before_later = 0.0, False
    for s in silences:
        inside = min(s['end'], hi) - max(s['start'], lo)
        span = s['end'] - s['start'] if inside > (s['end'] - s['start']) / 2 else inside
        if span > silent:
            silent, before_later = span, min(s['end'], hi) - max(s['start'], mid) > inside / 2
    out.update(coverage=round(coverage, 3), unmatched=unmatched, silent=round(silent, 2))
    if coverage < MIN_COVERAGE or unmatched > MAX_UNMATCHED:
        return {**out, 'safe': False, 'why': f'the later take says only {coverage:.0%} of it again ({unmatched} words not repeated)'}
    if silent >= FAST_MIN_SILENCE:
        where = 'there is a {:.1f} s silent stretch before the later take' if before_later else 'the earlier take has a {:.1f} s silent stretch'
        return {**out, 'safe': False, 'why': where.format(silent) + ' (maybe board writing)'}
    return {**out, 'safe': True}


def plan(words: list[Word], silences: list[dict[str, float]], duration: float, clip: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """(segments, decisions): the kept footage in source seconds, and why."""
    r2 = lambda t: round(t + 0.0, 2)  # noqa: E731
    decisions: list[dict[str, Any]] = []
    if not words:
        decisions.append({'kind': 'keep-all', 'from': 0.0, 'to': r2(duration), 'seconds': r2(duration),
                          'reason': 'No speech found in the transcript: everything is kept as recorded.', 'review': True})
        return [{'clip': clip, 'in': 0.0, 'out': r2(duration), 'note': 'No speech found in the transcript: kept as recorded.'}], decisions

    n = len(words)
    dropped = [False] * n
    drops: list[dict[str, Any]] = []  # drop-retake decisions, with the word range they drop in _a, _z
    starts = phrase_starts(words, silences)
    for rt in find_retakes(words):
        v = judge_retake(words, silences, starts, rt)
        frm, to = words[v['a']].start, words[v['z']].start if v['z'] > rt.j else words[rt.i].start
        base = {'from': r2(frm), 'to': r2(to), 'seconds': r2(to - frm), 'againAt': r2(words[rt.i].start), 'repeatedWords': rt.run,
                **{k: v[k] for k in ('coverage', 'unmatched') if k in v}, 'review': True}
        if not v['safe']:
            decisions.append({'kind': 'keep-retake', **base, 'reason':
                f'A {rt.run}-word run at {words[rt.j].start:.2f} s is spoken again at {words[rt.i].start:.2f} s, but {v["why"]}: '
                'both takes are kept. Check by hand.'})
            continue
        if any(d['_a'] == v['a'] and d['_z'] == v['z'] for d in drops):
            continue  # two pairs of one re-take snapped to the same phrases
        for k in range(v['a'], v['z']):
            dropped[k] = True
        drops.append({'kind': 'drop-retake', **base, 'reason': '', '_a': v['a'], '_z': v['z']})

    def finish_drop(d: dict[str, Any], cut_from: float) -> None:
        """The drop's reason; its cut starts at cut_from, where the kept footage before it ends."""
        take_from, to = d['from'], d['to']
        extra = ''
        if take_from - cut_from >= 0.5:  # more than the pads: every second removed has a reason
            extra = f', with the {take_from - cut_from:.1f} s before it ({cut_from:.2f}-{take_from:.2f} s, no words)'
            d.update({'from': r2(cut_from), 'seconds': r2(to - cut_from), 'pauseBefore': r2(take_from - cut_from)})
        d['reason'] = (f'Earlier take {take_from:.2f}-{to:.2f} s dropped{extra}: a {d["repeatedWords"]}-word run of it is spoken again at '
                       f'{d["againAt"]:.2f} s and the later take (from {to:.2f} s) says {d["coverage"]:.0%} of it again; the later take '
                       'is kept. Check the board across the cut.')

    # kept word runs [a, b]
    runs: list[tuple[int, int]] = []
    k = 0
    while k < n:
        if dropped[k]:
            k += 1
            continue
        a = k
        while k + 1 < n and not dropped[k + 1]:
            k += 1
        runs.append((a, k))
        k += 1

    # dead air before the first word (also when the first take is dropped)
    onset = words[0].start
    lead = next((s for s in silences if words[0].start - EDGE_SLACK <= s['end'] < words[0].start), None)
    if lead is not None:
        onset = min(onset, lead['end'])
    t_lead = max(0.0, onset - PAD_IN)
    if t_lead > 0.05:
        decisions.append({'kind': 'trim-start', 'from': 0.0, 'to': r2(t_lead), 'seconds': r2(t_lead), 'reason':
            f'Dead air before the first word trimmed (0.00-{t_lead:.2f} s), {PAD_IN:.2f} s before the speech starts.'})

    segments: list[dict[str, Any]] = []
    kept_end = t_lead  # where the kept footage before the next cut ends
    prev_b = -1
    for a, b in runs:
        # the earlier takes dropped just before this run, now that the cut's start is known
        region = sorted((d for d in drops if prev_b < d['_a'] < a), key=lambda d: d['_a'])
        for idx, d in enumerate(region):
            finish_drop(d, kept_end if idx == 0 else d['from'])
        # IN
        if a == 0:
            t_in = t_lead
            in_note = f'IN: dead air before the first word trimmed (0.00-{t_in:.2f} s).' if t_in > 0.05 else 'IN: the clip starts with speech.'
        else:
            t_in = min(words[a].start, max(words[a].start - PAD_IN, words[a - 1].end + WORD_GAP))
            reason = next((d['reason'] for d in region if d['_z'] == a), region[-1]['reason'] if region else 'Earlier take dropped.')
            in_note = f'IN: the later take starts. {reason}'
        # OUT
        if b == n - 1:
            offset = words[-1].end
            tail = next((s for s in silences if words[-1].end < s['start'] <= words[-1].end + EDGE_SLACK), None)
            if tail is not None:
                offset = max(offset, tail['start'])
            t_out = min(duration, offset + PAD_OUT)
            if duration - t_out > 0.05:
                decisions.append({'kind': 'trim-end', 'from': r2(t_out), 'to': r2(duration), 'seconds': r2(duration - t_out), 'reason':
                    f'Dead air after the last word trimmed ({t_out:.2f}-{duration:.2f} s), {PAD_OUT:.2f} s after the speech ends.'})
                out_note = f'OUT: dead air after the last word trimmed ({t_out:.2f}-{duration:.2f} s).'
            else:
                out_note = 'OUT: the clip ends with speech.'
        else:
            t_out = max(words[b].end, min(words[b].end + PAD_OUT, words[b + 1].start - WORD_GAP))
            out_note = 'OUT: an earlier take follows and is dropped (see the next segment).'
        # fast-forward the silences between this run's words, and a silence before an earlier take that is
        # dropped (it may be board writing for that passage, which the later take needs too)
        gaps = [(k, words[k].end + PAD_OUT, words[k + 1].start - PAD_IN) for k in range(a, b)]
        if b < n - 1:
            gaps.append((b, words[b].end + PAD_OUT, words[b + 1].start - PAD_IN))
        fast: list[list[Any]] = []
        for k, gap_lo, gap_hi in gaps:
            for s in silences:
                if s['end'] - s['start'] < FAST_MIN_SILENCE:
                    continue
                lo, hi = max(s['start'], gap_lo, t_in), min(s['end'], gap_hi)
                if hi - lo < FAST_MIN_SPAN:
                    continue
                if fast and lo - fast[-1][1] < FAST_JOIN and fast[-1][1] <= lo and fast[-1][2] == k:
                    fast[-1][1] = hi
                else:
                    fast.append([lo, hi, k])
        if b < n - 1 and fast and fast[-1][2] == b:
            t_out = fast[-1][1]  # the kept footage ends with the sped-up silence
            out_note = f'OUT: the {FAST_SPEED}x silence follows, then an earlier take that is dropped (see the next segment).'
        pieces: list[dict[str, Any]] = []
        cur = t_in
        for lo, hi, k in fast:
            before = ' before an earlier take that is dropped' if k == b else ''
            pieces.append({'clip': clip, 'in': r2(cur), 'out': r2(lo)})
            pieces.append({'clip': clip, 'in': r2(lo), 'out': r2(hi), 'speed': FAST_SPEED, 'note':
                f'Silence {lo:.2f}-{hi:.2f} s ({hi - lo:.1f} s, no speech){before}: played at {FAST_SPEED}x, so any board writing stays in.'})
            decisions.append({'kind': 'fast-forward', 'from': r2(lo), 'to': r2(hi), 'seconds': r2(hi - lo), 'speed': FAST_SPEED, 'reason':
                f'Silence {lo:.2f}-{hi:.2f} s ({hi - lo:.1f} s, no speech){before} played at {FAST_SPEED}x: board writing is never '
                'dropped, only sped up.'})
            cur = hi
        pieces.append({'clip': clip, 'in': r2(cur), 'out': r2(t_out)})
        pieces = [p for p in pieces if p['out'] - p['in'] > 0.01]
        normal = [p for p in pieces if 'speed' not in p]
        for idx, p in enumerate(normal):
            first, last = idx == 0, idx == len(normal) - 1
            parts = [in_note if first else 'IN: speech resumes after the sped-up silence.',
                     out_note if last else f'OUT: a silence follows and plays at {FAST_SPEED}x.']
            p['note'] = f"Kept {p['in']:.2f}-{p['out']:.2f} s as recorded. " + ' '.join(parts)
        segments.extend(pieces)
        kept_end, prev_b = t_out, b
    for d in drops:
        if not d['reason']:  # (a later take always follows a drop, so every one has its reason by now)
            finish_drop(d, d['from'])
        del d['_a'], d['_z']
    decisions.extend(drops)
    # two pairs of one re-take can snap to the same phrases: list each decision once
    unique: dict[tuple[str, float, float], dict[str, Any]] = {}
    for d in decisions:
        unique.setdefault((d['kind'], d['from'], d['to']), d)
    return segments, sorted(unique.values(), key=lambda d: (d['from'], d['kind']))


def final_time(segments: list[dict[str, Any]], t: float) -> float:
    """Where source second t lands in the final video (a dropped t: the cut it falls in)."""
    acc = 0.0
    for s in segments:
        speed = float(s.get('speed', 1))
        if t < s['in']:
            return round(acc, 1)
        if t <= s['out']:
            return round(acc + (t - s['in']) / speed, 1)
        acc += (s['out'] - s['in']) / speed
    return round(acc, 1)


def autocut(clip: str, media_id: str, title: str, work: Path = WORK) -> tuple[dict[str, Any], dict[str, Any]]:
    """(edl, report) for one prepared clip."""
    words, silences, duration = load_clip(work, clip)
    segments, decisions = plan(words, silences, duration, clip)
    final = sum((s['out'] - s['in']) / float(s.get('speed', 1)) for s in segments)
    for d in decisions:
        d['finalT'] = final_time(segments, d['from'])
    poster_t = round(final - 6.0, 1) if final > 12 else round(final / 2, 1)
    decisions.append({'kind': 'poster', 'from': None, 'to': None, 'finalT': poster_t, 'reason':
        f'Poster frame at {poster_t:.1f} s of the final video, near the end when the board is fullest. '
        'Change poster_t in the EDL if the teacher blocks the board there.'})
    edl = {
        'id': media_id,
        'title': title,
        'segments': segments,
        'marks': [],
        'poster_t': poster_t,
        'est_duration': round(final, 1),
    }
    kinds = [d['kind'] for d in decisions]
    fast_src = sum(d['seconds'] for d in decisions if d['kind'] == 'fast-forward')
    dropped = duration - sum(s['out'] - s['in'] for s in segments)
    ends = [e for e, k in (('start', 'trim-start'), ('end', 'trim-end')) if k in kinds]
    parts = [f'{kinds.count("drop-retake")} earlier take(s) dropped', f'{kinds.count("fast-forward")} silence(s) at {FAST_SPEED}x',
             f'dead air trimmed at the {" and ".join(ends)}' if ends else 'no dead air at either end']
    if 'keep-retake' in kinds:
        parts.append(f'{kinds.count("keep-retake")} possible re-take(s) kept for review')
    summary = f'{duration / 60:.1f} min of footage to about {final / 60:.1f} min: {", ".join(parts)}.'
    report = {
        'version': 1,
        'tool': 'autocut.py',
        'clip': clip,
        'id': media_id,
        'settings': {'padIn': PAD_IN, 'padOut': PAD_OUT, 'minRun': MIN_RUN, 'window': WINDOW, 'minCoverage': MIN_COVERAGE,
                     'fastMinSilence': FAST_MIN_SILENCE, 'fastSpeed': FAST_SPEED},
        'words': len(words),
        'sourceDuration': round(duration, 2),
        'finalDuration': round(final, 2),
        'droppedSeconds': round(dropped, 2),
        'fastForwardedSeconds': round(fast_src, 2),
        'segments': len(segments),
        'summary': summary,
        'decisions': decisions,
    }
    return edl, report


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8', errors='replace')  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description='First-draft EDL for one prepared clip (see the module docstring).')
    ap.add_argument('clip', help='clip id (a folder in media/work)')
    ap.add_argument('--id', required=True, dest='media_id', help='media id = the lesson slug (output basename)')
    ap.add_argument('--title', required=True, help='the lesson title')
    ap.add_argument('--out', type=Path, help='EDL path (default media/edl/<id>.json)')
    ap.add_argument('--report', type=Path, help='report path (default <work>/<clip>/autocut.json)')
    ap.add_argument('--work', type=Path, default=WORK, help='prepared clips folder (default media/work)')
    ap.add_argument('--force', action='store_true', help='overwrite an existing EDL')
    args = ap.parse_args(argv)
    if not ID_RE.fullmatch(args.media_id):
        ap.error('--id must be lower-case words joined by hyphens')
    if not (args.work / args.clip / 'transcript.json').exists():
        print(f'no transcript for {args.clip}: run prep.py and transcribe.py first', file=sys.stderr)
        return 2
    out = args.out or EDL_DIR / f'{args.media_id}.json'
    if out.exists() and not args.force:
        print(f'refusing to overwrite {out.name}: pass --force (hand-made EDLs live in media/edl)', file=sys.stderr)
        return 1
    edl, report = autocut(args.clip, args.media_id, args.title, args.work)
    report_path = args.report or args.work / args.clip / 'autocut.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(edl, indent=1, ensure_ascii=False), encoding='utf-8')
    report_path.write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding='utf-8')
    print(f"[{args.media_id}] {report['summary']} {len(edl['segments'])} segments -> {out.name}")
    return 0


if __name__ == '__main__':
    sys.exit(main())
