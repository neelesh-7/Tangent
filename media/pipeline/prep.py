"""Prepare one raw clip for analysis.

Usage: python prep.py <video> [<video> ...]

For each clip writes media/work/<clip_id>/:
  probe.json   duration, resolution, fps, creation time, size
  audio.wav    16 kHz mono (for Whisper)
  silence.json [{start, end}] stretches quieter than -38 dB for >= 1.2 s
  frames/      one JPEG every FRAME_EVERY seconds, 960 px wide, named by second
  sheets/      contact sheets: 12 frames (4x3) each with timestamp labels
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "work"
FRAME_EVERY = 5  # seconds


def run(cmd: list[str]) -> str:
    return subprocess.run(cmd, check=True, capture_output=True, text=True, encoding="utf-8", errors="replace").stdout


def clip_id(path: Path) -> str:
    stem = re.sub(r"[^A-Za-z0-9]+", "_", path.stem).strip("_")
    mb = path.stat().st_size // 1_000_000
    # ingest.py already names clips "<name>_<MB>MB.mov"
    return stem if stem.endswith(f"_{mb}MB") else f"{stem}_{mb}MB"


def probe(path: Path) -> dict:
    raw = json.loads(run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)]))
    fmt = raw["format"]
    tags = {k.lower(): v for k, v in fmt.get("tags", {}).items()}
    video = next(s for s in raw["streams"] if s.get("codec_type") == "video")
    vtags = {k.lower(): v for k, v in video.get("tags", {}).items()}
    rotation = 0
    for sd in video.get("side_data_list", []):
        if "rotation" in sd:
            rotation = int(sd["rotation"])
    num, den = video.get("r_frame_rate", "30/1").split("/")
    return {
        "file": str(path),
        "name": path.name,
        "size": int(fmt["size"]),
        "duration": float(fmt["duration"]),
        "width": int(video["width"]),
        "height": int(video["height"]),
        "rotation": rotation or int(vtags.get("rotate", 0)),
        "fps": round(int(num) / int(den), 3),
        "creation_time": tags.get("com.apple.quicktime.creationdate") or tags.get("creation_time"),
        "creation_time_utc": tags.get("creation_time"),
        "device": tags.get("com.apple.quicktime.model"),
    }


def silence(path: Path) -> list[dict]:
    out = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af", "silencedetect=noise=-38dB:d=1.2", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    ).stderr
    spans, start = [], None
    for line in out.splitlines():
        if m := re.search(r"silence_start: ([\d.]+)", line):
            start = float(m.group(1))
        elif (m := re.search(r"silence_end: ([\d.]+)", line)) and start is not None:
            spans.append({"start": round(start, 2), "end": round(float(m.group(1)), 2)})
            start = None
    return spans


def make_sheets(out: Path) -> None:
    """Contact sheets (4x3 tiles, timestamp-labelled) built from the extracted frames."""
    from PIL import Image, ImageDraw, ImageFont

    frames = sorted((out / "frames").glob("t*.jpg"))
    font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 26)
    cols, rows, tw = 4, 3, 480
    for i in range(0, len(frames), cols * rows):
        batch = frames[i : i + cols * rows]
        thumbs = []
        for f in batch:
            im = Image.open(f)
            im = im.resize((tw, round(im.height * tw / im.width)))
            thumbs.append((int(f.stem[1:]), im))
        th = thumbs[0][1].height
        sheet = Image.new("RGB", (cols * (tw + 4) + 4, rows * (th + 4) + 4), "black")
        for j, (sec, im) in enumerate(thumbs):
            x, y = 4 + (j % cols) * (tw + 4), 4 + (j // cols) * (th + 4)
            sheet.paste(im, (x, y))
            d = ImageDraw.Draw(sheet)
            label = f"{sec // 60:02d}:{sec % 60:02d}"
            d.rectangle([x, y, x + 92, y + 34], fill="black")
            d.text((x + 6, y + 3), label, fill="yellow", font=font)
        sheet.save(out / "sheets" / f"s_{i // (cols * rows):03d}.jpg", quality=80)


def main() -> None:
    for arg in sys.argv[1:]:
        src = Path(arg).resolve()
        out = WORK / clip_id(src)
        (out / "frames").mkdir(parents=True, exist_ok=True)
        (out / "sheets").mkdir(parents=True, exist_ok=True)
        info = probe(src)
        info["clip_id"] = out.name
        (out / "probe.json").write_text(json.dumps(info, indent=2))
        print(f"[{out.name}] {info['duration']:.0f}s {info['width']}x{info['height']} rot={info['rotation']} created={info['creation_time']}", flush=True)

        if not (out / "audio.wav").exists():
            run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-vn", "-ac", "1", "-ar", "16000", str(out / "audio.wav")])
        (out / "silence.json").write_text(json.dumps(silence(src), indent=1))

        if not any((out / "frames").iterdir()):
            # one frame every FRAME_EVERY s; file name = second offset
            run([
                "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src),
                "-vf", f"fps=1/{FRAME_EVERY},scale=960:-2", "-q:v", "4",
                "-frame_pts", "1", str(out / "frames" / "f_%05d.jpg"),
            ])
            # rename to seconds for clarity
            for f in sorted((out / "frames").glob("f_*.jpg")):
                idx = int(f.stem.split("_")[1])
                f.rename(out / "frames" / f"t{idx * FRAME_EVERY:05d}.jpg")
        if not any((out / "sheets").iterdir()):
            make_sheets(out)
        print(f"[{out.name}] prepared", flush=True)


if __name__ == "__main__":
    main()
