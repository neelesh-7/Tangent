"""Pick up newly downloaded Drive clips and prepare them for editing.

Usage: python ingest.py [--once]

Looks in the Downloads folder (and its subfolders, except this project) for the clips listed in
expected_clips.json, either inside Drive's folder zips ("highschool calc unit 2-2026…-001.zip") or as
loose video files. Clips are matched by exact byte size, because Drive renames same-named files
("IMG_7721(1).MOV") differently in every zip. Each clip is filed as
  highschool calc videos/<dir>/<name>_<MB>MB.<ext>
then prepared (prep.py) and transcribed on the GPU (transcribe.py), one at a time.

Prints one line per event (FOUND, IN PLACE, NOT IN MANIFEST, PREPPED, TRANSCRIBED, ERROR) and exits
when every expected clip is transcribed. Without --once it polls every 15 s, so it can run while the
downloads are still in progress: a zip is only opened once its size has stopped changing. A video in
a footage zip that the manifest doesn't list and that isn't filed yet is named (NOT IN MANIFEST), never
skipped silently.
"""
import json
import re
import shutil
import subprocess
import sys
import time
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
DOWNLOADS = PROJECT.parent
RAW = PROJECT / "highschool calc videos"
WORK = HERE.parent / "work"
VIDEO_EXT = {".mov", ".mp4", ".m4v"}
POLL = 15

clips = json.loads((HERE / "expected_clips.json").read_text(encoding="utf-8"))["clips"]
by_size = {c["size"]: c for c in clips}


def say(msg: str) -> None:
    print(msg, flush=True)


def dest(c: dict) -> Path:
    p = Path(c["name"])
    return RAW / c["dir"] / f"{p.stem}_{c['size'] // 1_000_000}MB{p.suffix}"


def clip_id(path: Path) -> str:  # same rule as prep.py
    stem = re.sub(r"[^A-Za-z0-9]+", "_", path.stem).strip("_")
    mb = path.stat().st_size // 1_000_000
    return stem if stem.endswith(f"_{mb}MB") else f"{stem}_{mb}MB"


def in_place(c: dict) -> bool:
    d = dest(c)
    return d.exists() and d.stat().st_size == c["size"]


def stable(path: Path, seen: dict) -> bool:
    """True once the file's size has been the same on two polls (the browser finished writing it)."""
    size = path.stat().st_size
    ok = seen.get(path) == size
    seen[path] = size
    return ok


SKIP_DIRS = {"node_modules", ".git", ".next", "__pycache__"}


def candidates():
    """Files in Downloads and up to two folder levels below it (where an unzipped folder lands)."""
    stack = [(DOWNLOADS, 0)]
    while stack:
        folder, depth = stack.pop()
        try:
            entries = list(folder.iterdir())
        except OSError:
            continue
        for p in entries:
            if p.is_dir():
                if depth < 2 and p != PROJECT and p.name not in SKIP_DIRS:
                    stack.append((p, depth + 1))
            elif p.suffix.lower() == ".zip" or p.suffix.lower() in VIDEO_EXT:
                yield p


def take_loose(p: Path, seen: dict) -> None:
    c = by_size.get(p.stat().st_size)
    if not c or in_place(c) or not stable(p, seen):
        return
    dest(c).parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(p), str(dest(c)))
    say(f"IN PLACE {c['dir']}/{dest(c).name} (moved from {p.relative_to(DOWNLOADS)})")


def take_zip(p: Path, seen: dict, done_zips: set) -> None:
    if p in done_zips or not stable(p, seen) or not zipfile.is_zipfile(p):
        return
    with zipfile.ZipFile(p) as zf:
        wanted = [(zi, by_size[zi.file_size]) for zi in zf.infolist() if zi.file_size in by_size]
        if wanted:  # a Drive footage zip: name every new video in it that the manifest doesn't list
            filed = {f.stat().st_size for f in RAW.rglob("*") if f.suffix.lower() in VIDEO_EXT}
            for zi in zf.infolist():
                if Path(zi.filename).suffix.lower() in VIDEO_EXT and zi.file_size not in by_size and zi.file_size not in filed:
                    say(f"NOT IN MANIFEST {p.name}: {zi.filename} ({zi.file_size:,} bytes)")
        todo = [(zi, c) for zi, c in wanted if not in_place(c)]
        if todo:
            say(f"FOUND {p.name}: {len(todo)} new clip(s)")
        for zi, c in todo:
            d = dest(c)
            d.parent.mkdir(parents=True, exist_ok=True)
            part = d.with_name(d.name + ".part")
            with zf.open(zi) as src, open(part, "wb") as out:
                shutil.copyfileobj(src, out, 16 * 1024 * 1024)
            part.replace(d)
            say(f"IN PLACE {c['dir']}/{d.name} (from {p.name})")
    done_zips.add(p)


def process(c: dict) -> None:
    d = dest(c)
    cid = clip_id(d)
    if not (WORK / cid / "audio.wav").exists() and not (WORK / cid / "transcript.json").exists():
        r = subprocess.run([sys.executable, str(HERE / "prep.py"), str(d)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0:
            say(f"ERROR prep {cid}: {(r.stderr or r.stdout).strip().splitlines()[-1:]}")
            return
        probe = json.loads((WORK / cid / "probe.json").read_text(encoding="utf-8"))
        say(f"PREPPED {cid} ({int(probe['duration'] // 60)}:{int(probe['duration'] % 60):02d})")
    if not (WORK / cid / "transcript.json").exists():
        r = subprocess.run([sys.executable, str(HERE / "transcribe.py"), cid], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode != 0 or not (WORK / cid / "transcript.json").exists():
            say(f"ERROR transcribe {cid}: {(r.stderr or r.stdout).strip().splitlines()[-1:]}")
            return
        say(f"TRANSCRIBED {cid}")


def transcribed(c: dict) -> bool:
    return in_place(c) and (WORK / clip_id(dest(c)) / "transcript.json").exists()


def main() -> None:
    once = "--once" in sys.argv
    seen: dict = {}
    done_zips: set = set()
    failed: set = set()
    total = sum(c["size"] for c in clips if not in_place(c)) / 1e9
    say(f"WAITING for {sum(not in_place(c) for c in clips)} of {len(clips)} clips ({total:.1f} GB) in {DOWNLOADS}")
    while True:
        for p in candidates():
            try:
                if p.suffix.lower() == ".zip":
                    take_zip(p, seen, done_zips)
                elif p.suffix.lower() in VIDEO_EXT:
                    take_loose(p, seen)
            except Exception as e:  # a zip still being written, a locked file …
                say(f"ERROR {p.name}: {e}")
                done_zips.add(p)
        for c in clips:
            if in_place(c) and not transcribed(c) and c["size"] not in failed:
                process(c)
                if not transcribed(c):
                    failed.add(c["size"])
        if all(transcribed(c) for c in clips):
            say(f"ALL {len(clips)} CLIPS TRANSCRIBED")
            return
        if once:
            return
        time.sleep(POLL)


if __name__ == "__main__":
    main()
