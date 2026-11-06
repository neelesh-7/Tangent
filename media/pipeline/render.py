"""Render a final lesson video from an edit decision list (EDL).

Usage: python render.py <edl.json> [--preview]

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
site/media/captions/<id>.vtt, and media/edl/<id>.render.json (final duration,
segment map). --preview renders a fast low-res draft to media/previews/.
"""
import json
import subprocess
import sys
from pathlib import Path

MEDIA = Path(__file__).resolve().parents[1]
WORK = MEDIA / "work"
SITE_MEDIA = MEDIA.parent / "site" / "media"
FADE = 0.03  # s audio fade at every cut (prevents clicks)


def src_path(clip: str) -> str:
    return json.loads((WORK / clip / "probe.json").read_text())["file"]


def build_cmd(edl: dict, out: Path, preview: bool) -> list[str]:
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
    if preview:
        cmd += ["-c:v", "h264_nvenc", "-preset", "p1", "-cq", "32"]
    else:
        cmd += ["-c:v", "h264_nvenc", "-preset", "p6", "-tune", "hq", "-rc", "vbr", "-cq", "24", "-b:v", "0",
                "-maxrate", "8M", "-bufsize", "16M", "-profile:v", "high", "-g", "60", "-bf", "3"]
    cmd += ["-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-movflags", "+faststart", str(out)]
    return cmd


def fmt_vtt(t: float) -> str:
    h, rem = divmod(max(t, 0), 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}"


# Whisper's spellings that the captions must not keep (the teacher spells his name "the teacher").
WORD_FIXES = {"the teacher": "the teacher"}


def fix_word(word: str) -> str:
    for wrong, right in WORD_FIXES.items():
        word = word.replace(wrong, right)
    return word


def captions(edl: dict) -> str:
    """Re-time Whisper word timestamps onto the final timeline and group into cues."""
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
    for c in cues:
        text = " ".join(x[2] for x in c)
        if len(text) > 42:  # two balanced lines
            mid = len(text) // 2
            cut = text.rfind(" ", 0, mid + 8)
            text = text[:cut] + "\n" + text[cut + 1 :] if cut > 0 else text
        lines += [f"{fmt_vtt(c[0][0])} --> {fmt_vtt(c[-1][1] + 0.15)}", text, ""]
    return "\n".join(lines)


def main() -> None:
    edl_path = Path(sys.argv[1]).resolve()
    preview = "--preview" in sys.argv
    edl = json.loads(edl_path.read_text(encoding="utf-8"))
    vid = edl["id"]
    if preview:
        out = MEDIA / "previews" / f"{vid}.mp4"
        out.parent.mkdir(exist_ok=True)
    else:
        for d in ("videos", "posters", "captions"):
            (SITE_MEDIA / d).mkdir(parents=True, exist_ok=True)
        out = SITE_MEDIA / "videos" / f"{vid}.mp4"
    subprocess.run(build_cmd(edl, out, preview), check=True)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
                               capture_output=True, text=True, check=True).stdout.strip())
    if not preview:
        poster = SITE_MEDIA / "posters" / f"{vid}.jpg"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(edl.get("poster_t", min(20, dur / 3))),
                        "-i", str(out), "-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "3", str(poster)], check=True)
        (SITE_MEDIA / "captions" / f"{vid}.vtt").write_text(captions(edl), encoding="utf-8")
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
    (edl_path.with_suffix(".render.json")).write_text(json.dumps({"id": vid, "duration": dur, "output": str(out), "segments": seg_map, "marks": marks}, indent=1))
    print(f"[{vid}] rendered {dur:.1f}s -> {out}")


if __name__ == "__main__":
    main()
