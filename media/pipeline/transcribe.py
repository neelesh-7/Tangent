"""Transcribe prepared clips with faster-whisper (GPU if available).

Usage: python transcribe.py <clip_id> [<clip_id> ...]   (or "all")

Writes media/work/<clip_id>/transcript.json  {segments:[{start,end,text,words:[{start,end,word,p}]}]}
and transcript.txt (one line per segment: "[mm:ss.s - mm:ss.s] text").
"""
import json
import sys
import time
from pathlib import Path

import os

# CUDA runtime libs from the nvidia-cublas-cu12 / nvidia-cudnn-cu12 wheels.
try:
    import nvidia

    for base in nvidia.__path__:
        for sub in ("cublas", "cudnn", "cuda_nvrtc"):
            bin_dir = os.path.join(base, sub, "bin")
            if os.path.isdir(bin_dir):
                os.add_dll_directory(bin_dir)
                os.environ["PATH"] = bin_dir + os.pathsep + os.environ["PATH"]
except ImportError:
    pass

from faster_whisper import WhisperModel

WORK = Path(__file__).resolve().parents[1] / "work"
MODEL = "large-v3-turbo"
# Biases recognition toward the vocabulary of the lessons.
PROMPT = (
    "Grade 12 calculus lesson. Derivative, f prime of x, dy over dx, limit, tangent line, secant, slope, "
    "power rule, product rule, quotient rule, chain rule, x squared, x cubed, exponent, coefficient, "
    "polynomial, rational function, asymptote, critical number, concavity, inflection point, optimization, "
    "velocity, acceleration, sine, cosine, tangent, e to the x, natural log, vector, dot product, cross product."
)


def fmt(t: float) -> str:
    return f"{int(t // 60):02d}:{t % 60:04.1f}"


def load() -> WhisperModel:
    try:
        return WhisperModel(MODEL, device="cuda", compute_type="float16")
    except Exception as e:  # missing CUDA libs → CPU
        print(f"CUDA unavailable ({e}); using CPU int8", flush=True)
        return WhisperModel(MODEL, device="cpu", compute_type="int8", cpu_threads=16)


def main() -> None:
    ids = sys.argv[1:]
    if ids == ["all"]:
        ids = sorted(p.name for p in WORK.iterdir() if (p / "audio.wav").exists())
    model = load()
    for cid in ids:
        d = WORK / cid
        if (d / "transcript.json").exists():
            print(f"[{cid}] already transcribed", flush=True)
            continue
        t0 = time.time()
        segments, info = model.transcribe(
            str(d / "audio.wav"),
            language="en",
            word_timestamps=True,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 700},
            initial_prompt=PROMPT,
            beam_size=5,
            condition_on_previous_text=False,
        )
        out = []
        for s in segments:
            out.append({
                "start": round(s.start, 2),
                "end": round(s.end, 2),
                "text": s.text.strip(),
                "words": [{"start": round(w.start, 2), "end": round(w.end, 2), "word": w.word, "p": round(w.probability, 2)} for w in (s.words or [])],
            })
        (d / "transcript.json").write_text(json.dumps({"duration": info.duration, "segments": out}, indent=1), encoding="utf-8")
        (d / "transcript.txt").write_text("\n".join(f"[{fmt(s['start'])} - {fmt(s['end'])}] {s['text']}" for s in out), encoding="utf-8")
        print(f"[{cid}] transcribed {info.duration:.0f}s audio in {time.time() - t0:.0f}s, {len(out)} segments", flush=True)


if __name__ == "__main__":
    main()
