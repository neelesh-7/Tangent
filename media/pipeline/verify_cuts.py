"""Check (and optionally fix) every cut in an EDL so no word gets clipped.

Usage:
  python verify_cuts.py <edl.json>            report problems at each boundary
  python verify_cuts.py <edl.json> --snap     rewrite the EDL with boundaries snapped into pauses
  python verify_cuts.py <edl.json> --rendered re-transcribe the rendered video and diff against the
                                              words the EDL should contain (catches clipped words)
  Add --json <path> to any of them to also write the counts as JSON (worker.py reads it):
    check / --snap: {"segments", "boundaries", "clipped", "snapped"}
    --rendered:     {"ratio", "words", "nearCut", "cuts", "differences": [{"t", "expected", "got"}]}
                    ("words": how many the edit holds; with none, "ratio" is null and "noSpeech" true)

--rendered loads Whisper like transcribe.py's load(): large-v3-turbo on the GPU (float16), or on the
CPU (int8) when CUDA is unavailable, and transcribes with transcribe.py's voice filter (VAD).

Snapping rules: an IN point moves to just before the first kept word (word.start - PAD_IN, but not
earlier than the previous word's end + 0.05); an OUT point moves to just after the last kept word
(word.end + PAD_OUT, but not later than the next word's start - 0.05). A boundary inside a word is
moved outward so the whole word is kept.
"""
import json
import re
import sys
from difflib import SequenceMatcher
from pathlib import Path

MEDIA = Path(__file__).resolve().parents[1]
WORK = MEDIA / "work"
PAD_IN, PAD_OUT = 0.18, 0.28
# transcribe.py's voice filter (its model.transcribe call), for the render's transcript
VAD = {"vad_filter": True, "vad_parameters": {"min_silence_duration_ms": 700}}


def clip_words(clip: str) -> list[dict]:
    data = json.loads((WORK / clip / "transcript.json").read_text(encoding="utf-8"))
    return [w for s in data["segments"] for w in s["words"]]


def norm(t: str) -> str:
    return re.sub(r"[^a-z0-9']", "", t.lower())


def snap_in(t: float, words: list[dict]) -> tuple[float, str]:
    nxt = next((w for w in words if w["end"] > t), None)
    if nxt is None:
        return t, ""
    prev = next((w for w in reversed(words) if w["end"] <= nxt["start"] and w is not nxt), None)
    lo = (prev["end"] + 0.05) if prev else 0.0
    inside = nxt["start"] < t
    target = max(lo, nxt["start"] - PAD_IN)
    msg = f"IN {t:.2f} cuts INTO '{nxt['word'].strip()}' ({nxt['start']:.2f}-{nxt['end']:.2f})" if inside else ""
    if not inside and t - target > 0.6:
        # boundary sits well before the word in silence: fine, but trim to the pad
        return round(min(t, nxt["start"]) if t < nxt["start"] - PAD_IN else target, 2), ""
    return round(target if (inside or t > target) else t, 2), msg


def snap_out(t: float, words: list[dict]) -> tuple[float, str]:
    last = next((w for w in reversed(words) if w["start"] < t), None)
    if last is None:
        return t, ""
    nxt = next((w for w in words if w["start"] >= last["end"] and w is not last), None)
    hi = (nxt["start"] - 0.05) if nxt else t + 1
    inside = last["end"] > t
    target = min(hi, last["end"] + PAD_OUT)
    msg = f"OUT {t:.2f} cuts INTO '{last['word'].strip()}' ({last['start']:.2f}-{last['end']:.2f})" if inside else ""
    return round(target if (inside or t < target) else t, 2), msg


def expected_words(edl: dict) -> list[str]:
    out = []
    for seg in edl["segments"]:
        for w in clip_words(seg["clip"]):
            if w["start"] >= seg["in"] - 0.05 and w["end"] <= seg["out"] + 0.05:
                out.append(norm(w["word"]))
    return [w for w in out if w]


def load_model():
    """The Whisper model, loaded exactly like transcribe.py does (CUDA, CPU fallback)."""
    import transcribe  # sets up the CUDA DLLs from the nvidia wheels, then imports faster-whisper

    return transcribe.load()


def check_rendered(edl_path: Path, edl: dict) -> dict:
    render = json.loads(edl_path.with_suffix(".render.json").read_text())
    cut_times = [s["final_start"] for s in render["segments"][1:]]
    exp = expected_words(edl)
    if not exp:
        # no speech in the edit (a microphone left off, or only music or a tone): nothing to compare the
        # render with, so no ratio (Whisper's guesses on the render would make it 0)
        print("no speech in the edit, so the render's transcript is not compared")
        return {"ratio": None, "noSpeech": True, "words": 0, "nearCut": 0, "cuts": len(cut_times), "differences": []}
    model = load_model()
    # transcribe.py's voice filter, as on the source, so a tone, music or silence in the render is not
    # heard as words the source transcript never had
    segs, _ = model.transcribe(render["output"], language="en", word_timestamps=True, condition_on_previous_text=False, **VAD)
    got = [(norm(w.word), w.start) for s in segs for w in (s.words or []) if norm(w.word)]
    sm = SequenceMatcher(None, exp, [g[0] for g in got], autojunk=False)
    problems = 0
    differences = []
    for op, i1, i2, j1, j2 in sm.get_opcodes():
        if op == "equal":
            continue
        t = got[min(j1, len(got) - 1)][1] if got else 0
        near_cut = any(abs(t - c) < 2.0 for c in cut_times)
        if near_cut:
            problems += 1
            expected, heard = " ".join(exp[i1:i2]), " ".join(g[0] for g in got[j1:j2])
            differences.append({"t": round(t, 1), "expected": expected, "got": heard})
            print(f"  near cut @ {t:.1f}s: expected '{expected}' got '{heard}'")
    ratio = sm.ratio()
    print(f"rendered transcript similarity {ratio:.3f}; {problems} differences within 2 s of a cut ({len(cut_times)} cuts)")
    return {"ratio": round(ratio, 4), "words": len(exp), "nearCut": problems, "cuts": len(cut_times), "differences": differences}


def json_path() -> Path | None:
    if "--json" not in sys.argv:
        return None
    i = sys.argv.index("--json")
    if i + 1 >= len(sys.argv):
        raise SystemExit("--json needs a path")
    return Path(sys.argv[i + 1])


def write_json(path: Path | None, data: dict) -> None:
    if path is not None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=1), encoding="utf-8")


def main() -> None:
    edl_path = Path(sys.argv[1]).resolve()
    edl = json.loads(edl_path.read_text(encoding="utf-8"))
    out_json = json_path()
    if "--rendered" in sys.argv:
        write_json(out_json, check_rendered(edl_path, edl))
        return
    issues = 0
    for i, seg in enumerate(edl["segments"]):
        words = clip_words(seg["clip"])
        new_in, m1 = snap_in(seg["in"], words)
        new_out, m2 = snap_out(seg["out"], words)
        for m in (m1, m2):
            if m:
                issues += 1
                print(f"seg {i} [{seg['clip']}]: {m}")
        if "--snap" in sys.argv:
            seg["in"], seg["out"] = new_in, new_out
    n = len(edl["segments"])
    if "--snap" in sys.argv:
        edl_path.write_text(json.dumps(edl, indent=1), encoding="utf-8")
        print(f"snapped {n} segments ({issues} were clipping words)")
        write_json(out_json, {"segments": n, "boundaries": 2 * n, "clipped": issues, "snapped": issues})
    else:
        print(f"{issues} boundaries clip a word")
        write_json(out_json, {"segments": n, "boundaries": 2 * n, "clipped": issues, "snapped": 0})


if __name__ == "__main__":
    main()
