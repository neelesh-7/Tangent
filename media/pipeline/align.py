"""Find where clips share the same speech (trimmed copies, re-takes, overlaps).

Usage: python align.py   → writes media/work/overlaps.json and prints a summary.

For every pair of transcribed clips, matches word sequences and reports the
shared stretches with times in both clips, plus the time offset between them
(constant offset ⇒ one clip is a trimmed copy of the other; repeated phrases
at different offsets ⇒ likely a re-take of the same explanation).
"""
import itertools
import json
import re
from difflib import SequenceMatcher
from pathlib import Path

WORK = Path(__file__).resolve().parents[1] / "work"
MIN_WORDS = 8


def words(cid: str) -> list[tuple[str, float, float]]:
    data = json.loads((WORK / cid / "transcript.json").read_text(encoding="utf-8"))
    out = []
    for seg in data["segments"]:
        for w in seg["words"]:
            tok = re.sub(r"[^a-z0-9']", "", w["word"].lower())
            if tok:
                out.append((tok, w["start"], w["end"]))
    return out


def main() -> None:
    clips = sorted(p.name for p in WORK.iterdir() if (p / "transcript.json").exists())
    seqs = {c: words(c) for c in clips}
    report = []
    for a, b in itertools.combinations(clips, 2):
        wa, wb = seqs[a], seqs[b]
        if not wa or not wb:
            continue
        sm = SequenceMatcher(None, [w[0] for w in wa], [w[0] for w in wb], autojunk=False)
        blocks = [m for m in sm.get_matching_blocks() if m.size >= MIN_WORDS]
        if not blocks:
            continue
        spans = [
            {
                "a_start": wa[m.a][1], "a_end": wa[m.a + m.size - 1][2],
                "b_start": wb[m.b][1], "b_end": wb[m.b + m.size - 1][2],
                "words": m.size,
                "offset": round(wb[m.b][1] - wa[m.a][1], 2),
                "text": " ".join(w[0] for w in wa[m.a : m.a + min(m.size, 14)]) + (" …" if m.size > 14 else ""),
            }
            for m in blocks
        ]
        shared = sum(s["words"] for s in spans)
        report.append({
            "a": a, "b": b,
            "shared_words": shared,
            "pct_of_a": round(100 * shared / len(wa), 1),
            "pct_of_b": round(100 * shared / len(wb), 1),
            "spans": spans,
        })
    # repeats inside one clip (re-takes): the same >= 8-word run spoken twice
    repeats = {}
    for c in clips:
        w = seqs[c]
        toks = [x[0] for x in w]
        seen: dict[tuple, int] = {}
        found = []
        n = MIN_WORDS
        i = 0
        while i + n <= len(toks):
            key = tuple(toks[i : i + n])
            j = seen.get(key)
            if j is not None and w[i][1] - w[j][1] > 5:
                found.append({"first": w[j][1], "again": w[i][1], "text": " ".join(key)})
                i += n
                continue
            seen.setdefault(key, i)
            i += 1
        if found:
            repeats[c] = found
    (WORK / "repeats.json").write_text(json.dumps(repeats, indent=1), encoding="utf-8")
    for c, f in repeats.items():
        print(f"REPEAT in {c}: " + "; ".join(f"{x['first']:.0f}s->{x['again']:.0f}s '{x['text']}'" for x in f[:5]))
    (WORK / "overlaps.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    for r in sorted(report, key=lambda r: -r["shared_words"]):
        offs = sorted({s["offset"] for s in r["spans"]})
        print(f"{r['a']} ~ {r['b']}: {r['shared_words']} words ({r['pct_of_a']}% of a, {r['pct_of_b']}% of b), offsets {offs[:6]}")


if __name__ == "__main__":
    main()
