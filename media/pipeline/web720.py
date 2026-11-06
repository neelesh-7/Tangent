"""Make the 720p web copy of a rendered lesson video for GitHub Pages.

Usage: python web720.py <lesson-id> [<lesson-id> ...]

Reads site/media/videos/<id>.mp4 (render.py's 1080p output) and writes
deploy/web-videos/<id>-720p.mp4 (what deploy-pages.mjs publishes) and site/media/videos/<id>-720p.mp4.
1280x720 H.264 High, AAC 96 kbps, +faststart. Two-pass x264 at up to 1.0 Mbps of video, lowered
when needed so the file stays under 90 MB (GitHub rejects files over 100 MB).
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "site" / "media" / "videos"
OUT = ROOT / "deploy" / "web-videos"
MAX_BYTES = 90 * 1024 * 1024
AUDIO_KBPS = 96
VIDEO_KBPS = 1000


def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return float(out.strip())


def encode(lesson: str) -> None:
    src = SRC / f"{lesson}.mp4"
    dur = duration(src)
    budget_kbps = int(MAX_BYTES * 8 / 1000 / dur * 0.97) - AUDIO_KBPS  # 3% container overhead
    kbps = min(VIDEO_KBPS, budget_kbps)
    OUT.mkdir(parents=True, exist_ok=True)
    out = OUT / f"{lesson}-720p.mp4"
    with tempfile.TemporaryDirectory() as tmp:
        log = str(Path(tmp) / "x264")
        common = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(src), "-vf", "scale=1280:720:flags=lanczos",
                  "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-b:v", f"{kbps}k", "-maxrate", f"{kbps * 2}k",
                  "-bufsize", f"{kbps * 4}k", "-g", "60", "-passlogfile", log]
        subprocess.run(common + ["-pass", "1", "-an", "-f", "mp4", "NUL" if sys.platform == "win32" else "/dev/null"], check=True)
        subprocess.run(common + ["-pass", "2", "-c:a", "aac", "-b:a", f"{AUDIO_KBPS}k", "-ar", "48000", "-movflags", "+faststart", str(out)], check=True)
    size = out.stat().st_size
    if size > MAX_BYTES:
        raise SystemExit(f"{out.name} is {size / 1048576:.1f} MB, over the limit")
    shutil.copyfile(out, SRC / out.name)
    print(f"{out.name}: {dur / 60:.1f} min, {kbps} kbps video, {size / 1048576:.1f} MB", flush=True)


if __name__ == "__main__":
    for lesson_id in sys.argv[1:]:
        encode(lesson_id)
