"""Render a final lesson video from an edit decision list (EDL).

Usage: python render.py <edl.json> [--preview] [--encoder h264_nvenc|libx264] [--out-dir <dir>] [--force]

EDL format (media/edl/<video_id>.json):
{
  "id": "u1-l0-first-principles",            # output basename
  "title": "...",
  "segments": [ {"clip": "IMG_7673_1018MB", "in": 3.2, "out": 118.9, "note": "..."}, ... ],
  "marks": [ {"clip": "IMG_7673_1018MB", "t": 12.0, "label": "Example 1", "kind": "chapter"|"example"|"note"} ],
                                              # SOURCE-time markers, mapped to final time in .render.json
  "poster_t": 42.0                            # final-timeline second for the poster frame
}

Writes site/media/videos/<id>.mp4, site/media/posters/<id>.jpg,
site/media/captions/<id>.vtt, and <edl>.render.json next to the EDL, so media/edl/<id>.render.json
(final duration, segment map, encoder). --preview renders a fast low-res draft to media/previews/.

--encoder: h264_nvenc (the default: the laptop's GPU) or libx264 (the CPU). Without --encoder, an
ffmpeg that can't open NVENC falls back to libx264 and says so; an explicit --encoder never falls back.
--out-dir <dir>: write the video, poster and captions to <dir>/<id>.mp4, .jpg and .vtt instead of
site/media (worker.py renders an admin job into its own folder this way).
It refuses to overwrite an existing video, poster or captions file (captions are often fixed by
hand) unless --force is given; after a forced re-render, restore hand-fixed captions from git.
The captions are in Canadian spelling: WORD_FIXES turns the US spellings Whisper writes (kilometers,
traveled, color) into Canadian ones, whole words only (parameters and diameter stay as they are).
"""
import argparse
import json
import re
import subprocess
from pathlib import Path

MEDIA = Path(__file__).resolve().parents[1]
WORK = MEDIA / "work"
SITE_MEDIA = MEDIA.parent / "site" / "media"
FADE = 0.03  # s audio fade at every cut (prevents clicks)
ENCODERS = ("h264_nvenc", "libx264")
DEFAULT_ENCODER = "h264_nvenc"


def video_args(encoder: str, preview: bool) -> list[str]:
    if encoder == "libx264":
        if preview:
            return ["-c:v", "libx264", "-preset", "veryfast", "-crf", "30"]
        return ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "8M", "-bufsize", "16M",
                "-profile:v", "high", "-g", "60", "-bf", "3"]
    if preview:
        return ["-c:v", "h264_nvenc", "-preset", "p1", "-cq", "32"]
    return ["-c:v", "h264_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "vbr", "-cq", "24", "-b:v", "0",
            "-maxrate", "8M", "-bufsize", "16M", "-profile:v", "high", "-g", "60", "-bf", "3"]


def nvenc_works() -> bool:
    """Can this ffmpeg open NVENC (build, driver and GPU)? Encodes a tenth of a second of black to nowhere."""
    try:
        r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=black:s=256x144:d=0.1",
                            "-frames:v", "1", "-c:v", "h264_nvenc", "-f", "null", "-"], capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return False
    return r.returncode == 0


def src_path(clip: str) -> str:
    return json.loads((WORK / clip / "probe.json").read_text())["file"]


def build_cmd(edl: dict, out: Path, preview: bool, encoder: str = DEFAULT_ENCODER) -> list[str]:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-stats", "-y"]
    parts = []
    for i, seg in enumerate(edl["segments"]):
        dur = seg["out"] - seg["in"]
        speed = float(seg.get("speed", 1))
        cmd += ["-ss", f"{seg['in']:.3f}", "-t", f"{dur:.3f}", "-i", src_path(seg["clip"])]
        fo = max(dur / speed - FADE, 0)
        # speed > 1 fast-forwards silent board-writing; audio is time-stretched (pitch kept)
        atempo = ""
        if speed != 1:
            rest, chain = speed, []
            while rest > 2:
                chain.append("atempo=2")
                rest /= 2
            chain.append(f"atempo={rest:.4f}")
            atempo = "," + ",".join(chain)
        parts.append(
            f"[{i}:v]setpts=(PTS-STARTPTS)/{speed},fps=30,scale={'960:540' if preview else '1920:1080'}:force_original_aspect_ratio=decrease,"
            f"pad={'960:540' if preview else '1920:1080'}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v{i}];"
            f"[{i}:a]asetpts=PTS-STARTPTS{atempo},aresample=48000,afade=t=in:d={FADE},afade=t=out:st={fo:.3f}:d={FADE}[a{i}];"
        )
    n = len(edl["segments"])
    concat_in = "".join(f"[v{i}][a{i}]" for i in range(n))
    graph = "".join(parts) + f"{concat_in}concat=n={n}:v=1:a=1[vc][ac];"
    # speech clean-up: rumble high-pass, gentle FFT denoise, broadcast loudness
    graph += "[ac]highpass=f=80,afftdn=nr=10:nf=-40,loudnorm=I=-16:TP=-1.5:LRA=11[ao]"
    cmd += ["-filter_complex", graph, "-map", "[vc]", "-map", "[ao]"]
    cmd += video_args(encoder, preview)
    cmd += ["-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-movflags", "+faststart", str(out)]
    return cmd


def fmt_vtt(t: float) -> str:
    h, rem = divmod(max(t, 0), 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


def canadian_spellings() -> dict[str, str]:
    """{US word: Canadian word}, lower case: every word that US_FORMS in site/src/spelling.test.ts (the
    check the caption files must pass) bans, with its Canadian spelling. Whisper writes US spellings,
    and the captions (and the transcript under the video, built from them) are Canadian. -ize words
    are Canadian too and "practice" stays as it is, so neither is here."""
    fixes: dict[str, str] = {}
    # metre, kilometre, centimetre, millimetre, litre, millilitre (the units: parameter, diameter,
    # perimeter and speedometer are other words, and only whole words are fixed)
    for prefix in ('', 'kilo', 'centi', 'milli'):
        for s in ('', 's'):
            fixes[f'{prefix}meter{s}'] = f'{prefix}metre{s}'
    for prefix in ('', 'milli'):
        for s in ('', 's'):
            fixes[f'{prefix}liter{s}'] = f'{prefix}litre{s}'
    # -or to -our: colour, favourite, behavioural, neighbourhood, rigour (rigorous, humorous, honorary
    # and vaporize are Canadian as they are)
    for stem in ('behavior', 'candor', 'color', 'endeavor', 'favor', 'flavor', 'harbor', 'honor', 'humor', 'labor',
                 'neighbor', 'odor', 'rigor', 'rumor', 'savior', 'tumor', 'vapor', 'vigor'):
        for end in ('', 's', 'ed', 'ing', 'ful', 'less', 'able', 'ably', 'al', 'hood', 'hoods', 'ite', 'ites'):
            fixes[stem + end] = stem[:-2] + 'our' + end
    # -er to -re: centre, centres, centred, centring, fibre, manoeuvre
    for us, ca in (('center', 'centre'), ('fiber', 'fibre'), ('theater', 'theatre'), ('caliber', 'calibre'),
                   ('luster', 'lustre'), ('meager', 'meagre'), ('somber', 'sombre'), ('maneuver', 'manoeuvre')):
        for end in ('', 's'):
            fixes[us + end] = ca + end
        for end in ('ed', 'ing'):
            fixes[us + end] = ca[:-1] + end
    for end in ('', 's', 'ed', 'ing', 'er', 'est', 'ish'):
        fixes['gray' + end] = 'grey' + end
    for us in ('defense', 'offense', 'pretense'):
        for s in ('', 's'):
            fixes[us + s] = us[:-2] + 'ce' + s
    # a doubled l: travelled, travelling, traveller, labelled, modelling, cancelled, totalled, equalled
    for end in ('ed', 'ing', 'er', 'ers'):
        fixes['travel' + end] = 'travell' + end
    for stem in ('label', 'model', 'cancel', 'total', 'signal', 'level', 'fuel', 'equal', 'dial', 'funnel', 'tunnel',
                 'channel', 'marvel', 'shovel', 'quarrel', 'counsel'):
        for end in ('ed', 'ing'):
            fixes[stem + end] = stem + 'l' + end
    return fixes


# Whisper's spellings that the captions must not keep, as {wrong: right} (lower case, whole words).
WORD_FIXES: dict[str, str] = canadian_spellings()
LETTERS_RE = re.compile(r"[^\W\d_]+")  # a whole word: a run of letters


def _fixed(m: re.Match[str]) -> str:
    found = m.group()
    right = WORD_FIXES.get(found.lower())
    if right is None:
        return found
    if len(found) > 1 and found.isupper():
        return right.upper()
    return right[0].upper() + right[1:] if found[0].isupper() else right


def fix_word(word: str) -> str:
    """A Whisper word with WORD_FIXES applied to each whole word in it, its capitals and punctuation kept:
    "Kilometers," becomes "Kilometres," and "30-meter" "30-metre", but "parameters" and "diameter" stay."""
    return LETTERS_RE.sub(_fixed, word)


CUE_TAIL = 0.15  # s a cue stays up after its last word, unless the next cue starts sooner


def captions(edl: dict, length: float | None = None) -> str:
    """Re-time Whisper word timestamps onto the final timeline and group into cues.

    A cue ends CUE_TAIL s after its last word, but never after the next cue starts: a cue split off by
    the 5.5 s or 84-character rule (no pause in the speech) used to run 0.15 s into the next one, and a
    player that draws every active cue stacked the two for that moment. Given the rendered video's
    length (s), the last cue ends by then too.
    """
    words = []
    offset = 0.0
    for seg in edl["segments"]:
        data = json.loads((WORK / seg["clip"] / "transcript.json").read_text(encoding="utf-8"))
        for s in data["segments"]:
            for w in s["words"]:
                if w["start"] >= seg["in"] - 0.05 and w["end"] <= seg["out"] + 0.05:
                    sp = float(seg.get("speed", 1))
                    words.append((offset + (w["start"] - seg["in"]) / sp, offset + (w["end"] - seg["in"]) / sp, fix_word(w["word"].strip())))
        offset += (seg["out"] - seg["in"]) / float(seg.get("speed", 1))
    cues, cur = [], []
    for w in words:
        if cur and (w[0] - cur[-1][1] > 0.8 or w[1] - cur[0][0] > 5.5 or len(" ".join(x[2] for x in cur + [w])) > 84):
            cues.append(cur)
            cur = []
        cur.append(w)
    if cur:
        cues.append(cur)
    lines = ["WEBVTT", ""]
    for i, c in enumerate(cues):
        text = " ".join(x[2] for x in c)
        if len(text) > 42:  # two balanced lines
            mid = len(text) // 2
            cut = text.rfind(" ", 0, mid + 8)
            text = text[:cut] + "\n" + text[cut + 1 :] if cut > 0 else text
        start = c[0][0]
        end = c[-1][1] + CUE_TAIL
        if i + 1 < len(cues):
            end = min(end, cues[i + 1][0][0])
        elif length is not None:
            end = min(end, length)
        lines += [f"{fmt_vtt(start)} --> {fmt_vtt(max(end, start))}", text, ""]
    return "\n".join(lines)


def outputs(vid: str, preview: bool, out_dir: Path | None) -> tuple[Path, Path | None, Path | None]:
    """(video, poster, captions) for an EDL id; a preview has no poster or captions."""
    if preview:
        return MEDIA / "previews" / f"{vid}.mp4", None, None
    if out_dir is not None:
        base = out_dir.resolve()
        return base / f"{vid}.mp4", base / f"{vid}.jpg", base / f"{vid}.vtt"
    return SITE_MEDIA / "videos" / f"{vid}.mp4", SITE_MEDIA / "posters" / f"{vid}.jpg", SITE_MEDIA / "captions" / f"{vid}.vtt"


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description="Render a lesson video from an EDL (see the module docstring).")
    ap.add_argument("edl", type=Path)
    ap.add_argument("--preview", action="store_true", help="fast low-res draft to media/previews/")
    ap.add_argument("--encoder", choices=ENCODERS, help=f"video encoder (default {DEFAULT_ENCODER}; libx264 when NVENC is unavailable)")
    ap.add_argument("--out-dir", type=Path, help="write the video, poster and captions here instead of site/media")
    ap.add_argument("--force", action="store_true", help="overwrite an existing video, poster and captions")
    args = ap.parse_args(argv)
    edl_path = args.edl.resolve()
    preview = args.preview
    edl = json.loads(edl_path.read_text(encoding="utf-8"))
    vid = edl["id"]
    out, poster, vtt = outputs(vid, preview, args.out_dir)
    if not preview:
        existing = [p for p in (out, poster, vtt) if p is not None and p.exists()]
        if existing and not args.force:
            raise SystemExit(f"[{vid}] refusing to overwrite {', '.join(p.name for p in existing)}: pass --force to re-render "
                             "(and restore any hand-fixed captions from git afterwards)")
    encoder = args.encoder or DEFAULT_ENCODER
    if args.encoder is None and not nvenc_works():
        print(f"[{vid}] NVENC is not available; encoding with libx264 (CPU) instead", flush=True)
        encoder = "libx264"
    for p in (out, poster, vtt):
        if p is not None:
            p.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(build_cmd(edl, out, preview, encoder), check=True)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
                               capture_output=True, text=True, check=True).stdout.strip())
    if poster is not None and vtt is not None:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(edl.get("poster_t", min(20, dur / 3))),
                        "-i", str(out), "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "3", str(poster)], check=True)
        vtt.write_text(captions(edl, dur), encoding="utf-8")
    seg_map, t = [], 0.0
    for seg in edl["segments"]:
        d = (seg["out"] - seg["in"]) / float(seg.get("speed", 1))
        seg_map.append({**seg, "final_start": round(t, 3), "final_end": round(t + d, 3)})
        t += d
    # "marks" are given in source time ({clip, t, label, kind}); map them onto the final timeline
    marks = []
    for m in edl.get("marks", []):
        hit = next((s for s in seg_map if s["clip"] == m["clip"] and s["in"] - 0.5 <= m["t"] <= s["out"]), None)
        if hit is None:
            print(f"  WARNING mark '{m.get('label')}' at {m['clip']}@{m['t']} is not inside any kept segment")
            continue
        ft = hit["final_start"] + max(m["t"] - hit["in"], 0) / float(hit.get("speed", 1))
        marks.append({**m, "final_t": round(ft, 1)})
    (edl_path.with_suffix(".render.json")).write_text(json.dumps({"id": vid, "duration": dur, "output": str(out), "encoder": encoder,
                                                                  "segments": seg_map, "marks": marks}, indent=1))
    print(f"[{vid}] rendered {dur:.1f}s with {encoder} -> {out}")


if __name__ == "__main__":
    main()
