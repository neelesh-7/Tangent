"""The pipeline worker: turns an upload from the admin dashboard into a published lesson.

Runs on the laptop (GPU, ffmpeg, Whisper, the repo and site/node_modules), with plain `python`:
  python media/pipeline/worker.py            poll the API host every 15 s, one job at a time, forever
  python media/pipeline/worker.py --once     take at most one job, then exit
  python media/pipeline/worker.py --check    show the settings (never the token) and call /api/health

Environment (Windows user environment variables; nothing is read from a file):
  TANGENT_API           the API host, default https://api.stayonthetangent.ca (plain http only for localhost)
  TANGENT_WORKER_TOKEN  the server's WORKER_TOKEN. Sent only as "Authorization: Bearer ...", never printed,
                        never logged, never passed to the programs the worker runs.
  WORKER_PUBLISH        dry-run (the default) or live
  WORKER_ENCODER        h264_nvenc or libx264 for render.py (default: render.py's own choice)
  WORKER_POLL_SECONDS   seconds between polls while idle (default 15)

A claimed job is `processing` (a new upload) or `publishing` (approved in the dashboard). After every
step the worker posts the step to the API (that is the heartbeat; long steps also send one every 5
min), and it records finished steps in media/work/jobs/<jobId>/state.json, so a job taken up again
after a crash or a restart skips what is already done. The job in hand is kept in
media/work/jobs/current.json until it ends: a worker stopped half way (Ctrl+C, a crash, a power cut)
carries on with it at its next start if the server still has it in the same state (otherwise the
server puts it back in the queue after 30 min without a heartbeat, and it is claimed again).

An API host that can't be reached (a network drop, a 5xx while it restarts) never fails a job: a
progress post that doesn't get through is skipped (the next one reports again), a post that ends the
job is tried for about 12 min, and anything else that needs the API keeps the job in hand and carries
on once the API answers. Before each poll, files that a hard-stopped publish run of another job left
in the main tree are put back, so they can't block the next job.

processing:
  check (make_lesson.py --check rules: a hand-built lesson's id, slug or media files stop it now, not
  after the render) -> download the raw upload to "highschool calc videos/uploads/<jobId><ext>", verify
  its sha256 and post step `downloaded` (the server then deletes its copy) -> ffprobe (no video
  stream: failed) -> prep.py (until it has finished once, its audio, silences and transcript are made
  again from scratch: a stop part way leaves a short audio.wav; audio much shorter than the upload's
  fails the job) -> transcribe.py -> autocut.py -> verify_cuts.py --snap -> verify_cuts.py
  (any boundary that clips a word: failed) -> render.py into the job folder -> verify_cuts.py --rendered
  (its similarity goes in report.json) -> the 720p copy (web720.py's encode) -> check_answers.py --job
  on the board examples (exit 1 = a check failed: shown to the admin, not a failure; 2 or 3 = failed)
  -> upload preview.mp4 (the 720p copy), poster.jpg, captions.vtt, report.json, render.json ->
  status ready_for_review.

publishing (WORKER_PUBLISH=dry-run, the default):
  refuse if `git status --porcelain` shows changes to a path the job writes, or any uncommitted or
  untracked file in lessons/generated/ (index.ts imports every lesson file there) -> make_lesson.py -> in
  site/: npx tsc -b, npx oxlint, npx vitest run src/content src/engine/skills.contract.test.ts (a
  failure: failed) -> a throwaway branch dry-run/<jobId> in a temporary worktree of master, with the
  job's files copied in (lessons/generated/index.ts rebuilt there: master's generated lessons plus this
  one) and committed there -> bash site/scripts/publish-committed.sh --dry-run
  dry-run/<jobId> (records the staged bytes) -> remove the worktree and the branch -> put the main tree
  back exactly as it was -> status published with dryRun: true. Nothing is uploaded, committed to
  master or pushed, and publish-video is never called.
publishing (WORKER_PUBLISH=live; the main tree must be on master, and master the same commit as GitHub
main after a `git fetch`, so nothing else goes live with the lesson):
  the same checks -> master must still be checked out at the same commit -> POST publish-video (the
  server copies the 720p preview to the media host) and check the media URL serves it -> the commit
  "Publish lesson: <title> (admin job <id>)": built from exactly the files make_lesson wrote
  (unchanged since) on top of that master commit, in a temporary index, and master moved to it only if
  it has not moved (`git update-ref` compare-and-swap);
  the main tree's index then catches up for the job's paths -> push that commit (its sha, never a
  branch name) to GitHub main (gh as the credential helper) -> bash site/scripts/publish-committed.sh
  <sha> -> status published with the lesson's URL.
  The push and the site build are tried 3 times; if they still fail the job stays in hand (status
  publishing, "trying again") and the worker tries again every 5 min. After about an hour it gives up:
  an unpushed commit is taken off master again (the main tree put back) and the job fails. A commit
  GitHub main can't take (main moved on) is taken off master at once.

A replacement job (its `replaces` is set: a new video for a live lesson, docs/REUPLOAD.md) goes the same
way with these differences. Every output is named by its media id <slug>-<first 8 of the job id>, never
by the slug. The check uses make_video_override.py's rules instead (the lesson file and the live
override must be what the replacement started from). Mode `final` (a finished video, used as is) skips
autocut and snap: its EDL is the whole upload as one segment. Mode `raw` runs autocut as usual. After the
720p copy, retime.py compares what the current video says with what the new one says (each word's time
from the transcripts through the two render maps; a side's captions when this laptop lacks them) and
proposes a new time for every moment of the lesson (retime.json, uploaded with the other outputs);
with "keep the current captions", a new video more than 1 s longer or shorter than the current one
fails the job. Publishing runs
make_video_override.py instead of make_lesson.py (the poster is the frame at the admin's posterT when
one was picked), checks that nothing in lessons/video-overrides/ is uncommitted either, commits "Replace
the video of <lessonId> (admin job <id>)", and the server publishes the video as <mediaId>-720p.mp4.
"""

from __future__ import annotations

import argparse
import hashlib
import http.client
import json
import math
import os
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import urllib.error
import urllib.request
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, NoReturn
from urllib.parse import urlsplit

PIPELINE = Path(__file__).resolve().parent
if str(PIPELINE) not in sys.path:
    sys.path.insert(0, str(PIPELINE))
import make_lesson  # noqa: E402
import make_video_override  # noqa: E402

ROOT = PIPELINE.parents[1]
DEFAULT_API = 'https://api.stayonthetangent.ca'
PUBLISH_MODES = ('dry-run', 'live')
ENCODERS = ('h264_nvenc', 'libx264')
RAW_EXTS = ('.mov', '.mp4', '.m4v')
OUTPUT_NAMES = ('preview.mp4', 'poster.jpg', 'captions.vtt', 'report.json', 'render.json', 'retime.json')
# a replacement's current captions, read from the repo as site/<path>
LIVE_CAPTIONS_RE = re.compile(r'/media/captions/[A-Za-z0-9][A-Za-z0-9._-]*\.vtt')
# the file name of the video that plays now: its EDL id, and -720p for the 720p copy
LIVE_VIDEO_RE = re.compile(r'([a-z0-9][a-z0-9-]*?)(?:-720p)?\.mp4')
CAPTIONS_KEEP_SEC = 1.0  # s the new video may differ from the current one when its captions are kept
SHA_RE = re.compile(r'[0-9a-f]{64}')
HEARTBEAT_EVERY = 300.0  # s; the server puts a job back after 30 min without one
MAX_MESSAGE = 600
MAX_RESULT_BYTES = 60_000  # the server keeps at most 64 KB
SITE_CHECKS = (
    ('tsc', ['tsc', '-b']),
    ('oxlint', ['oxlint']),
    # the contract tests take minutes each on the loaded laptop (180 s timed out under load on Nov 16)
    ('vitest', ['vitest', 'run', '--testTimeout=600000', 'src/content', 'src/engine/skills.contract.test.ts']),
)
LOCAL_HOSTS = ('localhost', '127.0.0.1', '::1')
GONE = (404, 409)  # the job is not (or no longer) in the state the worker is working on
# a dropped or refused connection, a timeout, a body cut short. Not every OSError: a missing local file
# or a full disk is a real failure, not a reason to wait for the network.
NETWORK_ERRORS = (urllib.error.URLError, ConnectionError, TimeoutError, ssl.SSLError, http.client.HTTPException)
# where nothing local happens (the claim, the heartbeat), any of these just means "try again later"
ANY_CONNECTION_ERROR = (OSError, http.client.HTTPException)
TOKEN_BACKOFF = 60.0  # s between claims while the API refuses the token (401, 403, 404) or rate-limits it (429)
FINAL_STATUSES = ('ready_for_review', 'published', 'failed')
# the gh CLI as git's only credential helper (the source repo is private)
GH_CREDENTIALS = ('-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential')
AUDIO_BYTES_PER_SECOND = 32_000  # prep.py's audio.wav: 16 kHz mono 16-bit PCM
AUDIO_SLACK = 1.5  # s the extracted audio may be shorter than the upload's audio track


def log(msg: str) -> None:
    print(f'{time.strftime("%H:%M:%S")} {msg}', flush=True)


# ---------------------------------------------------------------------------- settings


class ConfigError(Exception):
    pass


@dataclass
class Config:
    api: str
    token: str = field(repr=False)
    publish: str = 'dry-run'
    encoder: str | None = None
    poll: float = 15.0
    repo: Path = ROOT


def load_config(env: Any = None, repo: Path = ROOT) -> Config:
    env = os.environ if env is None else env
    api = (env.get('TANGENT_API') or DEFAULT_API).strip().rstrip('/')
    parts = urlsplit(api)
    if parts.scheme not in ('https', 'http') or not parts.hostname or parts.path or parts.query:
        raise ConfigError(f'TANGENT_API must be a bare origin like {DEFAULT_API}')
    if parts.scheme == 'http' and parts.hostname not in LOCAL_HOSTS:
        raise ConfigError('TANGENT_API must use https (plain http only for localhost): the token must not travel in the clear')
    token = (env.get('TANGENT_WORKER_TOKEN') or '').strip()
    if not token:
        raise ConfigError('TANGENT_WORKER_TOKEN is not set (a Windows user environment variable)')
    publish = (env.get('WORKER_PUBLISH') or 'dry-run').strip().lower()
    if publish not in PUBLISH_MODES:
        raise ConfigError('WORKER_PUBLISH must be dry-run or live')
    encoder = (env.get('WORKER_ENCODER') or '').strip() or None
    if encoder is not None and encoder not in ENCODERS:
        raise ConfigError('WORKER_ENCODER must be h264_nvenc or libx264')
    try:
        poll = float(env.get('WORKER_POLL_SECONDS') or 15)
    except ValueError as e:
        raise ConfigError('WORKER_POLL_SECONDS must be a number') from e
    return Config(api=api, token=token, publish=publish, encoder=encoder, poll=max(poll, 0.05), repo=repo)


# ---------------------------------------------------------------------------- the API


class ApiError(Exception):
    def __init__(self, status: int, code: str, path: str):
        super().__init__(f'{path}: HTTP {status}{" " + code if code else ""}')
        self.status, self.code, self.path = status, code, path


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Never follow a redirect: the Authorization header must not go anywhere else."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: ANN001
        return None


class Api:
    def __init__(self, base: str, token: str, timeout: float = 60.0):
        self.base = base.rstrip('/')
        self._token = token
        self.timeout = timeout
        self._opener = urllib.request.build_opener(_NoRedirect())

    def __repr__(self) -> str:
        return f'Api({self.base!r})'

    def _open(self, method: str, path: str, body: Any = None, headers: dict[str, str] | None = None, timeout: float | None = None):
        req = urllib.request.Request(self.base + path, data=body, method=method)
        req.add_header('Authorization', f'Bearer {self._token}')
        req.add_header('Accept', 'application/json')
        req.add_header('User-Agent', 'tangent-worker')
        for k, v in (headers or {}).items():
            req.add_header(k, v)
        try:
            return self._opener.open(req, timeout=timeout or self.timeout)
        except urllib.error.HTTPError as e:
            code = ''
            try:
                data = json.loads(e.read() or b'{}')
                code = str(data.get('error', '')) if isinstance(data, dict) else ''
            except (ValueError, OSError):
                pass
            finally:
                e.close()
            raise ApiError(e.code, code[:80], path) from None

    def _json(self, method: str, path: str, payload: Any = None) -> tuple[int, Any]:
        body = json.dumps(payload).encode('utf-8') if payload is not None else None
        headers = {'Content-Type': 'application/json'} if body is not None else {}
        with self._open(method, path, body, headers) as r:
            status, data = r.status, r.read()
        try:
            return status, json.loads(data) if data else None
        except ValueError:
            raise ApiError(status, 'not_json', path) from None

    def health(self) -> Any:
        return self._json('GET', '/api/health')[1]

    def claim(self) -> dict[str, Any] | None:
        status, job = self._json('POST', '/api/worker/claim', {})
        if status == 204 or job is None:
            return None
        if not isinstance(job, dict):
            raise ApiError(status, 'bad_job', '/api/worker/claim')
        return job

    def status(self, job_id: str, **fields: Any) -> Any:
        payload = {k: v for k, v in fields.items() if v is not None}
        return self._json('POST', f'/api/worker/jobs/{job_id}/status', payload)[1]

    def publish_video(self, job_id: str) -> dict[str, Any]:
        return self._json('POST', f'/api/worker/jobs/{job_id}/publish-video', {})[1] or {}

    def put_output(self, job_id: str, name: str, path: Path) -> dict[str, Any]:
        if name not in OUTPUT_NAMES:
            raise ValueError(f'not an output name: {name}')
        size = path.stat().st_size
        with path.open('rb') as fh:
            headers = {'Content-Type': 'application/octet-stream', 'Content-Length': str(size)}
            with self._open('PUT', f'/api/worker/jobs/{job_id}/outputs/{name}', fh, headers, timeout=900) as r:
                data = r.read()
        body = json.loads(data) if data else {}
        if isinstance(body, dict) and body.get('size') not in (None, size):
            raise ApiError(200, 'size_mismatch', f'/api/worker/jobs/{job_id}/outputs/{name}')
        return body if isinstance(body, dict) else {}

    def download_raw(self, job_id: str, dest: Path, sha256: str, progress: Callable[[int], None] | None = None) -> int:
        """Downloads the raw upload to dest (resuming a .part file with a Range request) and checks
        its sha256. Returns the size. A file with the wrong hash is deleted and HashMismatch raised."""
        path = f'/api/worker/jobs/{job_id}/raw'
        part = dest.with_name(dest.name + '.part')
        dest.parent.mkdir(parents=True, exist_ok=True)
        have = part.stat().st_size if part.exists() else 0
        headers = {'Range': f'bytes={have}-'} if have else {}
        try:
            resp = self._open('GET', path, None, headers, timeout=120)
        except ApiError as e:
            if not (e.status == 416 and have):  # 416: the .part is already complete
                raise
        else:
            with resp:
                if have and resp.status != 206:
                    have = 0  # the server ignored the Range: start again
                with part.open('ab' if have else 'wb') as out:
                    done = have
                    while chunk := resp.read(1 << 20):
                        out.write(chunk)
                        done += len(chunk)
                        if progress:
                            progress(done)
        got = sha256_of(part)
        if got != sha256:
            part.unlink(missing_ok=True)
            raise HashMismatch('the downloaded file does not match the upload (its sha256 differs)')
        size = part.stat().st_size
        part.replace(dest)
        return size

    def head_ok(self, url: str) -> int | None:
        """Content-Length of a public URL (no token sent), or None when it does not answer 200."""
        req = urllib.request.Request(url, method='HEAD', headers={'User-Agent': 'tangent-worker'})
        try:
            with urllib.request.build_opener(_NoRedirect()).open(req, timeout=30) as r:
                return int(r.headers.get('Content-Length') or -1) if r.status == 200 else None
        except (urllib.error.URLError, OSError, ValueError):
            return None


# ---------------------------------------------------------------------------- helpers


class WorkerError(Exception):
    """The job fails with this message."""


class HashMismatch(WorkerError):
    """A download that does not match the upload's sha256 (it has been deleted)."""


class JobGone(Exception):
    """The server no longer has this job in the state we are working on: stop quietly."""


class Later(Exception):
    """Nothing is wrong with the job, but something it needs (GitHub, the site build's push) did not go
    through: keep the job in hand and carry on with it after a pause."""


def unreachable(e: BaseException) -> bool:
    """The API host (or the network to it) is down for now: a reason to wait, never a pipeline failure."""
    if isinstance(e, ApiError):
        return e.status >= 500 or e.status == 429
    return isinstance(e, NETWORK_ERRORS)


def file_sha(path: Path) -> str | None:
    return sha256_of(path) if path.is_file() else None


def as_float(value: Any) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


def audio_seconds(path: Path) -> float:
    """The length of prep.py's audio.wav, from its size (a stopped extraction may not finish the header)."""
    return max(0, path.stat().st_size - 44) / AUDIO_BYTES_PER_SECOND


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as fh:
        while chunk := fh.read(1 << 20):
            h.update(chunk)
    return h.hexdigest()


def short(text: str, limit: int = MAX_MESSAGE) -> str:
    text = ' '.join(str(text).split())
    return text if len(text) <= limit else text[: limit - 3] + '...'


def trim_result(result: dict[str, Any]) -> dict[str, Any]:
    """Keeps a status result under the server's 64 KB, dropping the bulkiest keys first."""
    out = dict(result)
    for key in ('differences', 'results', 'decisions', 'checks', 'report'):
        if len(json.dumps(out).encode('utf-8')) <= MAX_RESULT_BYTES:
            break
        out.pop(key, None)
    return out


POSTER_END_MARGIN = 0.1  # s: ffmpeg finds no frame at (or just before) a video's very end


def poster_time(t: float, render_json: Path) -> float:
    """The second to take a replacement's poster frame at: the admin's posterT, kept inside the render
    (the server allows up to the length rounded to 0.1 s, so it can be a little past the last frame)."""
    try:
        duration = float(json.loads(render_json.read_text(encoding='utf-8'))['duration'])
    except (OSError, ValueError, KeyError, TypeError):
        return max(0.0, t)  # make_video_override.py refuses a broken render map
    return max(0.0, min(t, duration - POSTER_END_MARGIN))


def check_job(job: Any, need_upload: bool) -> dict[str, Any]:
    """The fields the worker relies on, validated (they become file names and paths)."""
    if not isinstance(job, dict):
        raise WorkerError('the claimed job is not an object')
    job_id = job.get('id')
    if not isinstance(job_id, str) or not make_lesson.JOB_ID_RE.fullmatch(job_id):
        raise WorkerError('the claimed job has no valid id')
    slug, unit_id, title = job.get('slug'), job.get('unitId'), job.get('title')
    if not isinstance(slug, str) or len(slug) > make_lesson.SLUG_MAX or not make_lesson.SLUG_RE.fullmatch(slug):
        raise WorkerError('the job slug is not valid')
    if not isinstance(unit_id, str) or not make_lesson.UNIT_RE.fullmatch(unit_id):
        raise WorkerError('the job unit is not valid')
    if not isinstance(title, str) or not title.strip():
        raise WorkerError('the job has no title')
    out = {'id': job_id, 'slug': slug, 'unitId': unit_id, 'title': ' '.join(title.split())[:200].rstrip()}
    replaces = job.get('replaces')
    out['replaces'] = None if replaces is None else check_replaces(replaces, job_id, slug)
    # what the job's files are named by: the slug, or a replacement's media id
    out['vid'] = out['replaces']['mediaId'] if out['replaces'] else slug
    if need_upload:
        up = job.get('upload') or {}
        ext = str(up.get('ext') or '').lower()
        sha = str(up.get('sha256') or '').lower()
        if ext not in RAW_EXTS:
            raise WorkerError(f'the upload must be one of {", ".join(RAW_EXTS)}')
        if not SHA_RE.fullmatch(sha):
            raise WorkerError('the upload has no sha256 yet')
        out.update(ext=ext, sha256=sha, size=int(up.get('size') or 0))
    return out


def check_replaces(r: Any, job_id: str, slug: str) -> dict[str, Any]:
    """A replacement job's `replaces` (src/admin/replaceTypes.ts JobReplace), as far as the worker uses it."""
    if not isinstance(r, dict):
        raise WorkerError('the job replaces nothing readable')
    lesson_id = r.get('lessonId')
    if not isinstance(lesson_id, str) or not make_video_override.LESSON_RE.fullmatch(lesson_id):
        raise WorkerError('the replaced lesson id is not valid')
    media_id = r.get('mediaId')
    if media_id != f'{slug}-{job_id[:8]}':
        raise WorkerError(f'the media id must be {slug}-{job_id[:8]}')
    choices = {'mode': ('final', 'raw'), 'captions': ('new', 'keep'), 'poster': ('new', 'keep')}
    for key, options in choices.items():
        if r.get(key) not in options:
            raise WorkerError(f'the replacement {key} must be one of {", ".join(options)}')
    base = r.get('base')
    live = base.get('live') if isinstance(base, dict) else None
    if not isinstance(live, dict):
        raise WorkerError('the replacement has no base')
    captions = live.get('captions') or ''
    if not isinstance(captions, str) or (captions and not LIVE_CAPTIONS_RE.fullmatch(captions)):
        raise WorkerError('the current captions path is not valid')
    live_duration = as_float(live.get('durationSec'))
    if live_duration <= 0:
        raise WorkerError("the current video's length is missing")
    moments = []
    for m in base.get('moments') or []:
        if not isinstance(m, dict) or not isinstance(m.get('key'), str) or isinstance(m.get('live'), bool) \
                or not isinstance(m.get('live'), (int, float)):
            raise WorkerError('a moment to re-time is malformed')
        moments.append({'key': m['key'], 'live': float(m['live'])})
    # which render map the video that plays now has, for retime.py's word times (a file name, never a path)
    over = base.get('overrideJobId')
    return {'lessonId': lesson_id, 'mediaId': media_id, 'mode': r['mode'], 'captions': r['captions'], 'poster': r['poster'],
            'liveCaptions': captions, 'liveDurationSec': live_duration, 'moments': moments,
            'liveEdlId': live_edl_id(live.get('src')),
            'overrideJobId': over if isinstance(over, str) and make_lesson.JOB_ID_RE.fullmatch(over) else None}


def live_edl_id(src: Any) -> str | None:
    """The EDL id of the video that plays now, from its file name (/media/videos/<id>.mp4, or
    <media host>/videos/<id>-720p.mp4 for a replacement); None when it isn't one."""
    if not isinstance(src, str):
        return None
    m = LIVE_VIDEO_RE.fullmatch(urlsplit(src).path.rpartition('/')[2])
    return m.group(1) if m else None


def parse_porcelain(text: str) -> list[str]:
    """Paths in `git status --porcelain` output (both sides of a rename)."""
    paths = []
    for line in text.splitlines():
        if len(line) < 4:
            continue
        rest = line[3:]
        for p in rest.split(' -> '):
            p = p.strip()
            if p.startswith('"') and p.endswith('"'):
                p = p[1:-1]
            paths.append(p)
    return paths


def parse_staged(text: str) -> int | None:
    """The byte count in deploy-pages.mjs's "Staged ... (N bytes ...)" line."""
    m = re.search(r'Staged .*?\(([\d,]+) bytes', text)
    return int(m.group(1).replace(',', '')) if m else None


def find_bash() -> str:
    """Git Bash (publish-committed.sh needs cygpath and cmd //c): never WSL's bash.exe in System32."""
    if os.environ.get('TANGENT_BASH'):
        return os.environ['TANGENT_BASH']
    if sys.platform == 'win32':
        try:
            exec_path = subprocess.run(['git', '--exec-path'], capture_output=True, text=True, check=True).stdout.strip()
            git_root = Path(exec_path).parents[2]  # .../Git/mingw64/libexec/git-core -> .../Git
            for cand in (git_root / 'bin' / 'bash.exe', git_root / 'usr' / 'bin' / 'bash.exe'):
                if cand.is_file():
                    return str(cand)
        except (OSError, subprocess.SubprocessError, IndexError):
            pass
    found = shutil.which('bash')
    if not found:
        raise WorkerError('bash (Git Bash) not found; set TANGENT_BASH')
    return found


class State:
    """Finished steps of one job, in media/work/jobs/<jobId>/state.json."""

    def __init__(self, path: Path):
        self.path = path
        try:
            self.data = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            self.data = {}
        self.data.setdefault('done', {})

    def done(self, step: str) -> dict[str, Any] | None:
        return self.data['done'].get(step)

    def mark(self, step: str, info: dict[str, Any]) -> None:
        self.data['done'][step] = info
        self.save()

    def forget(self, *steps: str) -> None:
        for s in steps:
            self.data['done'].pop(s, None)
        self.save()

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_name(self.path.name + '.tmp')
        tmp.write_text(json.dumps(self.data, indent=1), encoding='utf-8')
        tmp.replace(self.path)


class Heartbeat:
    """Posts {status, step} every `every` s while a long step runs (the steps post their own too)."""

    def __init__(self, api: Api, job_id: str, status: str, every: float = HEARTBEAT_EVERY):
        self.api, self.job_id, self.status, self.every = api, job_id, status, every
        self.step = ''
        self.gone = False
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._run, daemon=True)

    def __enter__(self) -> Heartbeat:
        self._thread.start()
        return self

    def __exit__(self, *exc: Any) -> None:
        self._stop.set()
        self._thread.join(timeout=5)

    def _run(self) -> None:
        while not self._stop.wait(self.every):
            try:
                self.api.status(self.job_id, status=self.status, step=self.step or None)
            except ApiError as e:
                if e.status in GONE:
                    self.gone = True
                log(f'heartbeat: {e}')
            except NETWORK_ERRORS as e:
                log(f'heartbeat: network: {e}')
            except Exception as e:  # noqa: BLE001 - the next beat may work; the steps post their own too
                log(f'heartbeat: {type(e).__name__}: {e}')


class Snapshot:
    """The exact bytes (or absence) of some repo paths before a publish run wrote them, kept on disk so a
    crash can still restore them. It also records HEAD at the time and what the run wrote: when HEAD has
    moved since (a branch switch, a commit), a restore only undoes files that still hold what the run
    wrote, and puts them to what the new HEAD has; anything else is left alone."""

    def __init__(self, repo: Path, folder: Path, head: Callable[[], str | None] | None = None):
        self.repo, self.folder, self.head = repo, folder, head
        self.manifest = folder / 'manifest.json'

    def exists(self) -> bool:
        return self.manifest.exists()

    def _read(self) -> dict[str, Any]:
        return json.loads(self.manifest.read_text(encoding='utf-8'))

    def _write(self, data: dict[str, Any]) -> None:
        tmp = self.manifest.with_name(self.manifest.name + '.tmp')
        tmp.write_text(json.dumps(data, indent=1), encoding='utf-8')
        tmp.replace(self.manifest)

    def take(self, rels: list[str]) -> None:
        if self.folder.exists():
            shutil.rmtree(self.folder)
        self.folder.mkdir(parents=True)
        entries = {}
        for k, rel in enumerate(rels):
            src = self.repo / rel
            if src.is_file():
                shutil.copyfile(src, self.folder / f'{k}.bin')
                entries[rel] = f'{k}.bin'
            else:
                entries[rel] = None
        self._write({'head': self.head() if self.head else None, 'paths': entries, 'written': None})

    def mark_written(self) -> None:
        """Records what the run wrote (a sha256 per path), once make_lesson has written it."""
        data = self._read()
        data['written'] = {rel: file_sha(self.repo / rel) for rel in data['paths']}
        self._write(data)

    def changed_since_written(self) -> list[str]:
        """The paths that no longer hold what the run wrote (someone changed them meanwhile)."""
        written = self._read().get('written') or {}
        return [rel for rel, h in written.items() if file_sha(self.repo / rel) != h]

    def _at(self, rev: str, rel: str) -> bytes | None:
        r = subprocess.run(['git', 'cat-file', 'blob', f'{rev}:{rel}'], cwd=self.repo, capture_output=True)
        return r.stdout if r.returncode == 0 else None

    def restore(self) -> list[str]:
        """Puts every path back as it was; returns the paths it changed. Then forgets the snapshot."""
        if not self.exists():
            return []
        data = self._read()
        head_then = data.get('head')
        head_now = self.head() if self.head and head_then else None
        moved = bool(head_then and head_now and head_now != head_then)
        written = data.get('written') or {}
        changed = []
        for rel, saved in data['paths'].items():
            dest = self.repo / rel
            want = (self.folder / saved).read_bytes() if saved else None
            now = dest.read_bytes() if dest.is_file() else None
            if now == want:
                continue
            if moved:
                if now is None or written.get(rel) != hashlib.sha256(now).hexdigest():
                    log(f'{rel}: left as it is (HEAD moved since the run, and the file is not what the run wrote)')
                    continue
                want = self._at(head_now or 'HEAD', rel)
                if now == want:
                    continue
            if want is None:
                dest.unlink()
                try:
                    dest.parent.rmdir()  # only if it is now empty (a folder this job made)
                except OSError:
                    pass
            else:
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(want)
            changed.append(rel)
        self.discard()
        return changed

    def discard(self) -> None:
        """Forgets the snapshot without touching the repo (once the job's files are committed)."""
        shutil.rmtree(self.folder, ignore_errors=True)


# ---------------------------------------------------------------------------- the worker


class Worker:
    retry_sleeps = (5.0, 20.0)  # s between the attempts of a status post, an upload, the download, a push
    final_sleeps = (5.0, 20.0, 60.0, 120.0, 240.0, 300.0)  # a post that ends a job: about 12 min in all
    git_sleeps = (1.0, 3.0, 10.0)  # another git process may hold the main tree's index.lock for a moment
    pause_sleep = 60.0  # s before carrying on with a job after the API could not be reached
    pending_sleep = 300.0  # s before trying a push or a site build again (Later)
    pending_limit = 12  # tries (about an hour) before a push or a site build that never goes through fails the job

    def __init__(self, cfg: Config, api: Api):
        self.cfg, self.api = cfg, api
        self.repo = cfg.repo
        self.site = self.repo / 'site'
        self.jobs_dir = self.repo / 'media' / 'work' / 'jobs'
        self.uploads_dir = self.repo / 'highschool calc videos' / 'uploads'
        self.work_root = PIPELINE.parent / 'work'  # where prep.py and transcribe.py write
        # the programs the worker runs never see the token
        self.env = {k: v for k, v in os.environ.items() if k != 'TANGENT_WORKER_TOKEN'}
        self.env['PYTHONIOENCODING'] = 'utf-8'

    # -------------------------------------------------------------- plumbing (tests replace run)

    def run(self, args: list[str], cwd: Path | None = None, ok: tuple[int, ...] = (0,), capture: bool = False,
            env: dict[str, str] | None = None) -> tuple[int, str]:
        """Runs a program; returns (exit code, output). Without `capture` its output is echoed live and
        only the last 200 lines are returned. Exit codes not in `ok` raise WorkerError."""
        shown = ' '.join(Path(a).name if i == 0 else a for i, a in enumerate(args[:4]))
        log(f'$ {shown}{" ..." if len(args) > 4 else ""}')
        lines: deque[str] = deque(maxlen=None if capture else 200)
        with subprocess.Popen(args, cwd=cwd or self.repo, env=env or self.env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace') as proc:
            assert proc.stdout is not None
            for line in proc.stdout:
                if not capture:
                    print('    ' + line.rstrip(), flush=True)
                lines.append(line)
            code = proc.wait()
        if code not in ok:
            tail = ' | '.join(x.strip() for x in list(lines)[-5:] if x.strip())
            raise WorkerError(f'{Path(args[0]).name} {" ".join(args[1:2])} exited with {code}: {tail}')
        return code, ''.join(lines)

    def scrub(self, text: str) -> str:
        """No local paths (they carry the Windows user name) in what goes to the server's job log."""
        for path, name in ((self.repo, '<repo>'), (Path.home(), '~')):
            forms = {str(path), path.as_posix(), str(path).replace('\\', '\\\\')}
            posix = path.as_posix()
            if len(posix) > 2 and posix[1] == ':':
                # Git Bash and MSYS spell C:/Users/name as /c/Users/name
                forms.add(f'/{posix[0].lower()}{posix[2:]}')
            for form in sorted(forms, key=len, reverse=True):
                text = text.replace(form, name)
        # any other Windows profile path that slipped through
        text = re.sub(r'(?i)(\b[a-z]:[\\/]+|/[a-z]/)users[\\/]+[^\\/\s"\']+', r'\1Users/<user>', text)
        return text

    def retrying(self, what: str, fn: Callable[[], Any], sleeps: tuple[float, ...] | None = None) -> Any:
        """fn(), tried again after a network error or a 5xx/429 answer (the last error is raised)."""
        for wait in (*(self.retry_sleeps if sleeps is None else sleeps), None):
            try:
                return fn()
            except ApiError as e:
                if e.status < 500 and e.status != 429 or wait is None:
                    raise
                log(f'{what}: {e}; trying again in {wait:g} s')
            except NETWORK_ERRORS as e:
                if wait is None:
                    raise
                log(f'{what}: network: {type(e).__name__}: {e}; trying again in {wait:g} s')
            time.sleep(wait)
        raise AssertionError('unreachable')

    def python(self, script: str, *args: str, ok: tuple[int, ...] = (0,)) -> tuple[int, str]:
        return self.run([sys.executable, str(PIPELINE / script), *args], ok=ok)

    def npx(self, *args: str) -> tuple[int, str]:
        npx = shutil.which('npx') or 'npx'
        return self.run([npx, *args], cwd=self.site)

    def git(self, *args: str, cwd: Path | None = None, ok: tuple[int, ...] = (0,), capture: bool = True,
            env: dict[str, str] | None = None) -> tuple[int, str]:
        return self.run(['git', *args], cwd=cwd or self.repo, ok=ok, capture=capture, env=env)

    def post(self, job_id: str, *, soft: bool = False, **fields: Any) -> bool:
        """A status update (also the heartbeat). A 404 or 409 means the job moved on: JobGone. A post that
        ends the job (ready_for_review, published, failed) is tried for about 12 min. A soft one (a
        progress step) that can't reach the API is logged and skipped: the next step or heartbeat
        reports again once the API is back, and the server waits 30 min. Returns whether it got through."""
        if fields.get('message') is not None:
            fields['message'] = short(self.scrub(str(fields['message'])))
        if fields.get('result') is not None:
            fields['result'] = trim_result(fields['result'])
        sleeps = self.final_sleeps if fields.get('status') in FINAL_STATUSES else None
        try:
            self.retrying('status update', lambda: self.api.status(job_id, **fields), sleeps)
        except ApiError as e:
            if e.status in GONE and fields.get('status') != 'failed':
                raise JobGone(str(e)) from None
            if soft and unreachable(e):
                log(f'status update skipped ({e}); the next one reports again')
                return False
            raise
        except NETWORK_ERRORS as e:
            if soft:
                log(f'status update skipped (network: {type(e).__name__}: {e}); the next one reports again')
                return False
            raise
        return True

    def job_dir(self, job_id: str) -> Path:
        return self.jobs_dir / job_id

    # -------------------------------------------------------------- the loop

    def loop(self, once: bool = False) -> int:
        """Polls for jobs. With `once`: 0 when it handled a job to its end (or there was none), 1 when the
        job is kept for later (the API or GitHub could not be reached) or the claim failed."""
        log(f'worker: API {self.cfg.api}, publishing {self.cfg.publish}, polling every {self.cfg.poll:g} s')
        while True:
            idle = self.cfg.poll
            job = self.resume()
            if job is None:
                try:
                    self.restore_leftovers()
                except Exception as e:  # noqa: BLE001 - it is tried again before the next claim
                    log(f'putting back files left by an interrupted publish run: {type(e).__name__}: {e}')
                try:
                    job = self.api.claim()
                except ApiError as e:
                    log(f'claim: {e}')
                    if e.status in (401, 403, 404, 429):
                        log(f"check TANGENT_WORKER_TOKEN and the server's WORKER_TOKEN; trying again in {TOKEN_BACKOFF:g} s")
                        idle = max(idle, TOKEN_BACKOFF)
                    if once:
                        return 1
                except ANY_CONNECTION_ERROR as e:
                    log(f'claim: network: {e}')
                    if once:
                        return 1
            outcome = self.handle(job) if job is not None else 'done'
            if once:
                return 0 if outcome == 'done' else 1
            if job is None:
                time.sleep(idle)
            elif outcome == 'paused':
                time.sleep(self.pause_sleep)
            elif outcome == 'pending':
                time.sleep(self.pending_sleep)

    # -------------------------------------------------------------- the job in hand (current.json)

    def current_file(self) -> Path:
        return self.jobs_dir / 'current.json'

    def remember(self, job: dict[str, Any]) -> None:
        path = self.current_file()
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + '.tmp')
        tmp.write_text(json.dumps(job, indent=1), encoding='utf-8')
        tmp.replace(path)

    def forget_current(self) -> None:
        self.current_file().unlink(missing_ok=True)

    def resume(self) -> dict[str, Any] | None:
        """The job this worker was in the middle of when it stopped, if the server still has it in the
        same state (a heartbeat for it is accepted). Then it carries on from its last finished step at
        once, instead of after the 30 min the server waits before it puts the job back in the queue."""
        path = self.current_file()
        try:
            job = json.loads(path.read_text(encoding='utf-8'))
        except FileNotFoundError:
            return None
        except (OSError, ValueError):
            self.forget_current()
            return None
        job_id = job.get('id') if isinstance(job, dict) else None
        status = job.get('status') if isinstance(job, dict) else None
        if not isinstance(job_id, str) or not make_lesson.JOB_ID_RE.fullmatch(job_id) or status not in ('processing', 'publishing'):
            self.forget_current()
            return None
        try:
            self.api.status(job_id, status=status, message='the worker restarted and carries on with this job')
        except ApiError as e:
            if e.status < 500 and e.status != 429:  # moved on (back in the queue, finished) or refused: let it go
                log(f'job {job_id}: not resumed ({e}); it is claimed again if it comes back to the queue')
                try:
                    self.settle(job_id)  # its files in the main tree must not block the next job
                except Exception as e2:  # noqa: BLE001 - restore_leftovers tries again before the next claim
                    log(f'job {job_id}: could not put its files back yet: {type(e2).__name__}: {e2}')
                self.forget_current()
            else:
                log(f'job {job_id}: could not resume yet ({e})')
            return None
        except ANY_CONNECTION_ERROR as e:
            log(f'job {job_id}: could not resume yet (network: {e})')
            return None
        log(f'job {job_id}: resuming ({status})')
        return job

    def handle(self, job: dict[str, Any]) -> str:
        """Works on one job. Returns 'done' (finished, failed or gone), 'paused' (the API could not be
        reached: kept for later) or 'pending' (a push or site build did not go through: kept for later)."""
        status = job.get('status')
        job_id = str(job.get('id', '?'))
        log(f'job {job_id}: claimed ({status})')
        step = ['claimed']
        if status in ('processing', 'publishing') and make_lesson.JOB_ID_RE.fullmatch(job_id):
            self.remember(job)
        outcome = 'done'
        try:
            if status == 'processing':
                self.process(job, step)
            elif status == 'publishing':
                self.publish(job, step)
            else:
                log(f'job {job_id}: nothing to do for status {status!r}')
        except JobGone as e:
            log(f'job {job_id}: the server no longer has it as {status} ({e}); stopped')
        except KeyboardInterrupt:
            outcome = 'stopped'
            log(f'job {job_id}: interrupted at {step[0]}; the next start carries on from the last finished step')
            raise
        except Later as e:
            outcome = 'pending'
            log(f'job {job_id}: {e}')
            try:
                self.post(job_id, soft=True, status=status, step=step[0], message=str(e))
            except Exception as e2:  # noqa: BLE001 - the job is kept either way
                log(f'job {job_id}: could not report it: {e2}')
        except Exception as e:  # noqa: BLE001 - any other failure fails the job, with its message
            if unreachable(e):  # the API host is down or restarting: the job is fine, carry on once it answers
                outcome = 'paused'
                log(f'job {job_id}: the API could not be reached at {step[0]} ({type(e).__name__}: {e}); '
                    f'the job is kept and carries on once it answers')
                return outcome
            expected = isinstance(e, (WorkerError, make_lesson.Refused, make_lesson.BadInput))
            msg = str(e) if expected else f'{type(e).__name__}: {e}'
            if not expected:
                traceback.print_exc()
            log(f'job {job_id}: FAILED at {step[0]}: {msg}')
            if not make_lesson.JOB_ID_RE.fullmatch(job_id):
                return outcome
            try:
                self.post(job_id, status='failed', step=step[0], message=f'failed at {step[0]}: {msg}')
            except Exception as e2:  # noqa: BLE001
                log(f'job {job_id}: could not report the failure: {e2}')
        finally:
            if outcome == 'done':  # finished, failed or gone: nothing to carry on with
                self.forget_current()
        return outcome

    # -------------------------------------------------------------- processing

    def process(self, job: dict[str, Any], step: list[str]) -> None:
        j = check_job(job, need_upload=True)
        jd = self.job_dir(j['id'])
        jd.mkdir(parents=True, exist_ok=True)
        st = State(jd / 'state.json')
        (jd / 'job.json').write_text(json.dumps(job, indent=1), encoding='utf-8')
        (jd / 'answers.json').write_text(json.dumps({'answers': job.get('answers') or []}, indent=1), encoding='utf-8')
        slug = j['slug']
        rep = j['replaces']  # a replacement of a live lesson's video, or None
        vid = j['vid']  # what the outputs are named by: the slug, or the replacement's media id
        raw = self.uploads_dir / f"{j['id']}{j['ext']}"
        edl = jd / 'edl' / f'{vid}.json'
        render_json = edl.with_suffix('.render.json')
        render_dir, web_dir = jd / 'render', jd / 'web'
        video, poster, vtt = render_dir / f'{vid}.mp4', render_dir / f'{vid}.jpg', render_dir / f'{vid}.vtt'
        web = web_dir / f'{vid}-720p.mp4'
        report: dict[str, Any] = {'version': 1, 'jobId': j['id'], 'mediaId': vid}

        def beat(**fields: Any) -> None:
            self.post(j['id'], soft=True, status='processing', **fields)

        with Heartbeat(self.api, j['id'], 'processing') as hb:

            def go(name: str, message: str, result: dict[str, Any] | None = None) -> None:
                if hb.gone:
                    raise JobGone('a heartbeat was refused')
                step[0] = hb.step = name
                log(f"job {j['id']}: {name}: {message}")
                if result is not None:  # done is done, whether or not the post below gets through
                    st.mark(name, result)
                beat(step=name, message=message)

            step[0] = hb.step = 'check'
            if rep:
                problems = make_video_override.conflicts(self.repo, make_video_override.validate_job({**job, 'extras': {}}))
            else:
                problems = make_lesson.conflicts(self.repo, make_lesson.validate_job({**job, 'extras': {}}))
            if problems:
                raise WorkerError('; '.join(problems))
            go('check', f"the video of {rep['lessonId']} can be replaced" if rep else f"{j['unitId']}.{slug} can be published")

            # download (the server deletes its copy once it hears `downloaded` with the right sha256)
            step[0] = hb.step = 'download'
            done = st.done('downloaded') or {}
            if raw.is_file() and (done.get('sha256') == j['sha256'] or sha256_of(raw) == j['sha256']):
                size = raw.stat().st_size
            else:
                for attempt in (1, 2):  # a copy that does not match is deleted and fetched once more, from the start
                    try:
                        size = self.retrying('download', lambda: self.api.download_raw(j['id'], raw, j['sha256']))
                        break
                    except HashMismatch as e:
                        if attempt == 2:
                            raise HashMismatch(f'{e}, twice: the upload may be damaged on the server') from None
                        log(f"job {j['id']}: {e}; downloading it again")
            st.mark('downloaded', {'sha256': j['sha256'], 'size': size})
            step[0] = hb.step = 'downloaded'
            # not soft: this post is what lets the server delete its copy, so it must get through (if the
            # API is down, the job is kept and the post is made again when it carries on)
            self.post(j['id'], status='processing', step='downloaded', sha256=j['sha256'],
                      message=f'downloaded and verified {size / 1e6:,.0f} MB')

            # probe: a video stream or nothing
            step[0] = hb.step = 'probe'
            _, out = self.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', str(raw)], capture=True)
            try:
                probe = json.loads(out)
            except ValueError as e:
                raise WorkerError('ffprobe could not read the upload') from e
            streams = probe.get('streams', [])
            if not any(s.get('codec_type') == 'video' for s in streams):
                raise WorkerError('the upload has no video stream')
            duration = as_float(probe.get('format', {}).get('duration'))
            audio = [s for s in streams if s.get('codec_type') == 'audio']
            audio_len = (as_float(audio[0].get('duration')) or duration) if audio else duration
            if rep and rep['mode'] == 'final' and rep['captions'] == 'keep':
                # a finished video is rendered as it is, so a length far from the current one fails now, not after the render
                self.keep_captions_check(rep, duration, slack=0.5)
            go('probed', f'video, {duration / 60:.1f} min')

            import prep  # noqa: PLC0415 - only for its clip id rule

            clip = prep.clip_id(raw)
            work = self.work_root / clip  # named by the job id: nothing else uses this folder
            later_steps = ('snapped', 'verified', 'rendered', 'verified-render', 'web720')
            step[0] = hb.step = 'prepare'
            if not (st.done('prepared') and (work / 'audio.wav').exists() and (work / 'silence.json').exists()):
                # prep.py and transcribe.py keep files that exist, but a stop during prep.py (Ctrl+C, a power
                # cut) can leave a short or empty audio.wav, and a transcript of it would make autocut trim the
                # rest of the lesson as dead air: make them all again
                st.forget('prepared', 'transcribed', *later_steps)
                for name in ('audio.wav', 'silence.json', 'transcript.json', 'transcript.txt'):
                    (work / name).unlink(missing_ok=True)
                self.python('prep.py', str(raw))
                got = audio_seconds(work / 'audio.wav') if (work / 'audio.wav').is_file() else 0.0
                if audio_len > 0 and got < audio_len - AUDIO_SLACK:
                    (work / 'audio.wav').unlink(missing_ok=True)
                    raise WorkerError(f"prep.py extracted {got:.1f} s of audio, but the upload's audio is {audio_len:.1f} s")
            go('prepared', 'audio, silences and frames extracted', {'clip': clip})

            step[0] = hb.step = 'transcribe'
            if not (st.done('transcribed') and (work / 'transcript.json').exists()):
                # transcribe.py skips a clip that has a transcript: one left by a stopped run is made again
                st.forget('transcribed', *later_steps)
                for name in ('transcript.json', 'transcript.txt'):
                    (work / name).unlink(missing_ok=True)
                self.python('transcribe.py', clip)
            go('transcribed', 'transcript with word times written', {'clip': clip})

            step[0] = hb.step = 'autocut'
            if not (st.done('snapped') and edl.exists()):
                edl.parent.mkdir(parents=True, exist_ok=True)
                if rep and rep['mode'] == 'final':
                    # a finished (hand-spliced) video: one segment, the whole upload, no cuts to snap
                    length = max([duration, audio_len, *(as_float(s.get('duration')) for s in streams)])
                    self.final_edl(edl, jd / 'autocut.json', vid, j['title'], clip, length)
                    st.forget('verified', 'rendered', 'verified-render', 'web720')
                    go('snapped', 'a finished video, used as uploaded: no cuts',
                       {'segments': 1, 'boundaries': 2, 'clipped': 0, 'snapped': 0})
                else:
                    self.python('autocut.py', clip, '--id', vid, '--title', j['title'], '--out', str(edl),
                                '--report', str(jd / 'autocut.json'), '--force')
                    st.forget('snapped', 'verified', 'rendered', 'verified-render', 'web720')
                    autocut = json.loads((jd / 'autocut.json').read_text(encoding='utf-8'))
                    go('autocut', autocut.get('summary', 'first-draft edit written'))
                    step[0] = hb.step = 'snap'
                    self.python('verify_cuts.py', str(edl), '--snap', '--json', str(jd / 'snap.json'))
                    snapped = json.loads((jd / 'snap.json').read_text(encoding='utf-8'))
                    go('snapped', f"{snapped.get('snapped', 0)} cut(s) moved into pauses", snapped)
            report['autocut'] = json.loads((jd / 'autocut.json').read_text(encoding='utf-8'))

            step[0] = hb.step = 'verify'
            self.python('verify_cuts.py', str(edl), '--json', str(jd / 'verify.json'))
            verify = json.loads((jd / 'verify.json').read_text(encoding='utf-8'))
            if verify.get('clipped') != 0:
                raise WorkerError(f"{verify.get('clipped')} cut(s) still clip a word after snapping")
            report['verify'] = {'clipped': 0, 'snapped': (st.done('snapped') or {}).get('snapped', 0), 'segments': verify.get('segments')}
            go('verified', '0 boundaries clip a word')

            step[0] = hb.step = 'render'
            if not (st.done('rendered') and video.exists() and poster.exists() and vtt.exists() and render_json.exists()):
                args = [str(edl), '--out-dir', str(render_dir), '--force']
                if self.cfg.encoder:
                    args += ['--encoder', self.cfg.encoder]
                self.python('render.py', *args)
                st.forget('verified-render', 'web720')
            render = json.loads(render_json.read_text(encoding='utf-8'))
            report['render'] = {'durationSec': round(float(render['duration']), 1), 'encoder': render.get('encoder')}
            go('rendered', f"{float(render['duration']) / 60:.1f} min with {render.get('encoder', 'h264_nvenc')}",
               {'duration': render['duration']})

            step[0] = hb.step = 'verify-render'
            if not (st.done('verified-render') and (jd / 'rendered.json').exists()):
                self.python('verify_cuts.py', str(edl), '--rendered', '--json', str(jd / 'rendered.json'))
            rendered = json.loads((jd / 'rendered.json').read_text(encoding='utf-8'))
            report['rendered'] = rendered
            # no speech in the edit: verify_cuts.py compares nothing and gives no ratio
            go('verified-render', "no speech in the recording, so the render's transcript was not compared" if rendered.get('noSpeech') else
               f"the render's transcript matches the edit {rendered.get('ratio') or 0:.1%} ({rendered.get('nearCut', 0)} difference(s) near a cut)",
               {'ratio': rendered.get('ratio')})

            step[0] = hb.step = 'web720'
            if not (st.done('web720') and web.exists()):
                web_dir.mkdir(parents=True, exist_ok=True)
                code = ('import sys; from pathlib import Path; sys.path.insert(0, sys.argv[1]); import web720; '
                        'web720.SRC = Path(sys.argv[2]); web720.OUT = Path(sys.argv[3]); web720.encode(sys.argv[4])')
                self.run([sys.executable, '-c', code, str(PIPELINE), str(render_dir), str(web_dir), vid])
                (render_dir / web.name).unlink(missing_ok=True)  # web720 also copies it next to its source
            report['web720'] = {'bytes': web.stat().st_size}
            go('web720', f'720p copy: {web.stat().st_size / 1048576:.1f} MiB', {'bytes': web.stat().st_size})

            if rep:
                step[0] = hb.step = 'retime'
                retime = self.retime(jd, rep, vtt, report['render']['durationSec'], render_json)
                report['retime'] = {k: retime[k] for k in ('coverage', 'sameTiming')}
                need = sum(m['confidence'] != 'high' for m in retime['moments'])
                report['retime'].update(moments=len(retime['moments']), needLook=need)
                go('retimed', f"matched {retime['coverage']:.0%} of the current video's words; {need} of "
                              f"{len(retime['moments'])} moment(s) need a look")

            step[0] = hb.step = 'check-answers'
            checks = self.check_answers(jd)
            report['checks'] = checks
            go('checked-answers', checks['summary'])

            step[0] = hb.step = 'upload'
            (jd / 'report.json').write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding='utf-8')
            uploads = [('preview.mp4', web), ('poster.jpg', poster), ('captions.vtt', vtt),
                       ('report.json', jd / 'report.json'), ('render.json', render_json)]
            if rep:
                uploads.append(('retime.json', jd / 'retime.json'))
            for name, path in uploads:
                self.retrying(f'upload {name}', lambda name=name, path=path: self.api.put_output(j['id'], name, path))
            go('uploaded', 'preview, poster, captions, report and render map uploaded' + (', with the proposed new times' if rep else ''))

            result = {
                'stage': 'processing',
                'durationSec': report['render']['durationSec'],
                'encoder': report['render']['encoder'],
                'autocut': report['autocut'].get('summary'),
                'clippedBoundaries': 0,
                'renderedRatio': rendered.get('ratio'),
                'checks': {k: checks[k] for k in ('ok', 'pairs', 'passed', 'failed')},
            }
            if rep:
                result['retime'] = report['retime']
            step[0] = 'ready'
            self.post(j['id'], status='ready_for_review', step='ready', message='ready for review', result=result)
            log(f"job {j['id']}: ready for review")

    @staticmethod
    def final_edl(edl: Path, report: Path, vid: str, title: str, clip: str, length: float) -> None:
        """The EDL of a finished video (a replacement uploaded as "used as is"): the whole upload as one
        segment, nothing cut; and an autocut-style report that says so."""
        out = math.ceil(length * 1000) / 1000  # never short of the end: render.py stops at the end anyway
        edl.write_text(json.dumps({'id': vid, 'title': title, 'segments': [{'clip': clip, 'in': 0, 'out': out, 'note': 'used as uploaded'}],
                                   'marks': [], 'poster_t': round(min(20.0, out / 3), 2)}, indent=1), encoding='utf-8')
        report.write_text(json.dumps({'summary': 'a finished video, used as uploaded (no cuts)', 'decisions': []}, indent=1),
                          encoding='utf-8')

    @staticmethod
    def keep_captions_check(rep: dict[str, Any], new_duration: float, slack: float = 0.0) -> None:
        """The current captions fit only a video of (nearly) the same length."""
        diff = new_duration - rep['liveDurationSec']
        if abs(diff) > CAPTIONS_KEEP_SEC + slack:
            raise WorkerError(f"the new video is {abs(diff):.1f} s {'longer' if diff > 0 else 'shorter'}, "
                              "so the current captions can't be kept")

    def retime(self, jd: Path, rep: dict[str, Any], new_vtt: Path, new_duration: float, render_json: Path) -> dict[str, Any]:
        """retime.py: the proposed new time of every moment (jd/retime.json, uploaded as retime.json).
        Word times come from the transcripts: the new video's through this job's render map (a finished
        video's is one segment from 0, so its times are the upload's own), the current one's through
        its render map when this laptop has it (live_render_map); retime.py falls back to a side's
        captions when they can't be had."""
        if rep['captions'] == 'keep':
            self.keep_captions_check(rep, new_duration)
        moments = jd / 'moments.json'
        moments.write_text(json.dumps({'liveDurationSec': rep['liveDurationSec'], 'newDurationSec': new_duration,
                                       'moments': rep['moments']}, indent=1), encoding='utf-8')
        out = jd / 'retime.json'
        out.unlink(missing_ok=True)
        args = ['--new', str(new_vtt), '--moments', str(moments), '--out', str(out),
                '--new-render', str(render_json), '--work', str(self.work_root)]
        live_map = self.live_render_map(rep)
        if live_map is not None:
            args += ['--old-render', str(live_map)]
        if rep['liveCaptions']:
            old = self.repo / 'site' / rep['liveCaptions'].lstrip('/')
            if not old.is_file():
                raise WorkerError(f"the current captions {rep['liveCaptions']} are not in this repo")
            args = ['--old', str(old), *args]
        self.python('retime.py', *args)
        return json.loads(out.read_text(encoding='utf-8'))

    def live_render_map(self, rep: dict[str, Any]) -> Path | None:
        """The render map of the video that plays now: media/edl/<id>.render.json (the lesson's own
        video, or a published replacement's), else, for a replacement, its job folder's copy on this
        laptop. None when there is none."""
        edl_id = rep.get('liveEdlId')
        if not edl_id:
            return None
        found = [self.repo / 'media' / 'edl' / f'{edl_id}.render.json']
        if rep.get('overrideJobId'):
            found.append(self.job_dir(rep['overrideJobId']) / 'edl' / f'{edl_id}.render.json')
        return next((p for p in found if p.is_file()), None)

    def check_answers(self, jd: Path) -> dict[str, Any]:
        """check_answers.py --job on the board examples. Exit 1 (a check failed) is a result; 2 or 3 fail the job."""
        answers = json.loads((jd / 'answers.json').read_text(encoding='utf-8')).get('answers') or []
        if not answers:
            return {'ok': True, 'exitCode': 0, 'pairs': 0, 'passed': 0, 'failed': 0, 'results': [], 'summary': 'no board examples to check'}
        report_path = jd / 'checks.json'
        report_path.unlink(missing_ok=True)
        code, _ = self.python('check_answers.py', '--job', str(jd / 'answers.json'), '--report', str(report_path), ok=(0, 1, 2, 3))
        data = json.loads(report_path.read_text(encoding='utf-8')) if report_path.exists() else {}
        part = data.get('job') if isinstance(data.get('job'), dict) else {}
        if code in (2, 3):
            raise WorkerError(f"check_answers.py {'found bad input' if code == 2 else 'crashed'}: {part.get('error', 'see the worker console')}")
        passed, failed = int(part.get('passed', 0)), int(part.get('failed', 0))
        return {'ok': code == 0, 'exitCode': code, 'pairs': int(part.get('pairs', len(answers))), 'passed': passed, 'failed': failed,
                'results': part.get('results', []),
                'summary': f'board examples: {passed} of {passed + failed} passed' + ('' if code == 0 else ' (shown to the admin)')}

    # -------------------------------------------------------------- publishing

    def publish(self, job: dict[str, Any], step: list[str]) -> None:
        j = check_job(job, need_upload=False)
        jd = self.job_dir(j['id'])
        slug = j['slug']
        rep = j['replaces']  # a replacement of a live lesson's video, or None
        vid = j['vid']
        edl = jd / 'edl' / f'{vid}.json'
        render_dir = jd / 'render'
        need = [edl, edl.with_suffix('.render.json'), render_dir / f'{vid}.jpg', render_dir / f'{vid}.vtt']
        if not all(p.is_file() for p in need):
            raise WorkerError('the processing outputs for this job are not on this laptop (media/work/jobs): process it here first')
        pub = jd / 'publish'
        pub.mkdir(parents=True, exist_ok=True)
        (pub / 'job.json').write_text(json.dumps(job, indent=1), encoding='utf-8')
        # the board examples as they are now (the admin may have edited them since processing)
        (jd / 'answers.json').write_text(json.dumps({'answers': job.get('answers') or []}, indent=1), encoding='utf-8')
        st = State(pub / 'state.json')
        replace = make_video_override.validate_job(job) if rep else None
        rels = self.replace_rels(replace) if replace else self.job_rels(slug)
        # each index.ts imports every file in its folder (generated lessons, video overrides), so nothing
        # else may be uncommitted there
        gen = make_lesson.rel(self.repo, make_lesson.generated_dir(self.repo))
        overrides = make_lesson.rel(self.repo, make_video_override.overrides_dir(self.repo))
        snap = self.snapshot(j['id'])
        live = self.cfg.publish == 'live'

        def beat(**fields: Any) -> None:
            self.post(j['id'], soft=True, status='publishing', **fields)

        with Heartbeat(self.api, j['id'], 'publishing') as hb:

            def go(name: str, message: str, result: dict[str, Any] | None = None) -> None:
                if hb.gone:
                    raise JobGone('a heartbeat was refused')
                step[0] = hb.step = name
                log(f"job {j['id']}: {name}: {message}")
                beat(step=name, message=message, **({} if result is None else {'result': result}))

            if live:
                done = self.committed(st)
                if done is not None:  # an earlier run committed it (then stopped, or the push did not go through)
                    snap.discard()
                    self.finish_live(j, st, done, step, hb, go)
                    return

            # a run that stopped half way (power cut, Ctrl+C) left its files in the main tree: put them back first
            if snap.exists():
                restored = snap.restore()
                if restored:
                    log(f"job {j['id']}: put back {len(restored)} file(s) left by an interrupted run")
            step[0] = hb.step = 'git-check'
            base = self.check_master(st) if live else None
            _, porcelain = self.git('status', '--porcelain', '--untracked-files=all', '--', *rels, gen, overrides)
            dirty = sorted(set(parse_porcelain(porcelain)))
            if dirty:
                raise WorkerError(f'uncommitted changes in {", ".join(dirty)}: commit, move or delete them first '
                                  '(lessons/generated/index.ts and lessons/video-overrides/index.ts list every file in their folder)')
            st.forget('pending')
            snap.take(rels)
            go('git-check', 'no uncommitted changes in the files this job writes'
               + ('; master is the same commit as GitHub main' if live else ''))

            info: dict[str, Any] = {}
            try:
                step[0] = hb.step = 'lesson'
                summary_path = pub / 'make_lesson.json'
                summary_path.unlink(missing_ok=True)
                if replace:
                    self.write_override(replace, jd, pub, edl, summary_path)
                else:
                    self.python('make_lesson.py', '--repo', str(self.repo), '--job', str(pub / 'job.json'), '--edl', str(edl),
                                '--poster', str(render_dir / f'{slug}.jpg'), '--captions', str(render_dir / f'{slug}.vtt'),
                                '--summary', str(summary_path))
                snap.mark_written()
                summary = json.loads(summary_path.read_text(encoding='utf-8'))
                paths = [p for p in summary['paths'] if p in rels]
                if replace:
                    go('lesson-written', f"the new video of {summary['lessonId']} written ({len(summary['written'])} file(s) changed; "
                                         'the lesson file itself is unchanged)')
                else:
                    go('lesson-written', f"{summary['lessonId']} written ({len(summary['written'])} file(s) changed)")

                for name, args in SITE_CHECKS:
                    step[0] = hb.step = f'check-{name}'
                    self.npx(*args)
                go('site-checked', 'tsc, oxlint and the content tests pass')

                step[0] = hb.step = 'check-answers'
                checks = self.check_answers(jd)
                checks_brief = {k: checks[k] for k in ('ok', 'pairs', 'passed', 'failed')}

                if not live:
                    staged = self.dry_run(j['id'], paths, step, hb, replace=replace is not None)
                    restored = snap.restore()
                    log(f"job {j['id']}: main tree put back as it was ({len(restored)} file(s))")
                    result = {'stage': 'publishing', 'dryRun': True, 'lessonId': summary['lessonId'], 'url': summary['url'],
                              'mediaUrl': summary['mediaUrl'], 'stagedBytes': staged,
                              'stagedMiB': round(staged / 1048576, 1) if staged is not None else None, 'checks': checks_brief}
                    size = f' ({staged:,} bytes, {staged / 1048576:.1f} MiB)' if staged is not None else ''
                    step[0] = 'published'
                    self.post(j['id'], status='published', step='dry-run', result=result,
                              message=f'dry run passed: the site built{size}; nothing was published and the main tree is unchanged')
                    log(f"job {j['id']}: dry run done")
                    return

                # live: the checks ran on master at `base` plus this job's files; that must still be so
                step[0] = hb.step = 'master-check'
                self.still_on(base)

                # the video first, so the lesson never points at a missing file
                step[0] = hb.step = 'publish-video'
                answer = self.retrying('publish-video', lambda: self.api.publish_video(j['id']))
                if answer.get('url') != summary['mediaUrl']:
                    raise WorkerError(f"the server published the video at {answer.get('url')}, but the lesson points at {summary['mediaUrl']}")
                web = jd / 'web' / f'{vid}-720p.mp4'
                served = self.api.head_ok(summary['mediaUrl'])
                if served is None or (web.is_file() and served not in (-1, web.stat().st_size)):
                    raise WorkerError(f"{summary['mediaUrl']} does not serve the video yet")
                go('video-published', f"video served at {summary['mediaUrl']}")

                # the commit: exactly the files make_lesson wrote, on top of `base`, made without touching the
                # main tree's index or HEAD; master moves to it only if it is still `base`
                step[0] = hb.step = 'commit'
                changed = snap.changed_since_written()
                if changed:
                    raise WorkerError(f'{", ".join(changed)} changed while the checks ran: nothing was committed or published')
                self.still_on(base)
                # j['title'] is check_job's: one line, at most 200 characters
                message = (f"Replace the video of {summary['lessonId']} (admin job {j['id']})" if replace
                           else f"Publish lesson: {j['title']} (admin job {j['id']})")
                new = self.commit_tree(base, paths, message)
                info = {'base': base, 'new': new, 'paths': paths, 'lessonId': summary['lessonId'], 'url': summary['url'],
                        'mediaUrl': summary['mediaUrl'], 'checks': checks_brief}
                st.mark('committing', info)
                if new != base:
                    self.git('update-ref', '-m', f"tangent worker: publish {summary['lessonId']}", 'refs/heads/master', new, base)
                st.mark('committed', info)
            except BaseException:
                if not (live and st.done('committed')):
                    restored = snap.restore()  # master did not move: put the main tree back
                    if restored:
                        log(f"job {j['id']}: main tree put back as it was ({len(restored)} file(s))")
                raise
            snap.discard()  # committed: the files stay
            self.finish_live(j, st, info, step, hb, go)

    def finish_live(self, j: dict[str, Any], st: State, info: dict[str, Any], step: list[str], hb: Heartbeat,
                    go: Callable[..., None]) -> None:
        """From the job's commit on master: the main tree's index, the push, the site, the published status.
        Every part is skipped when an earlier run finished it, so a job kept for later carries on here."""
        new, base = info['new'], info['base']
        step[0] = hb.step = 'committed'
        try:
            self.sync_main_tree(base, new, info['paths'])
        except WorkerError as e:
            self.later(st, "updating the main tree's index", e,
                       give_up=lambda: f'commit {new[:7]} is on master but not pushed: run git reset -q -- <its files>, then push it')
        go('committed', f"commit {new[:7]} has only this lesson's files" if new != base else f'already committed ({new[:7]})')

        if not st.done('pushed'):
            step[0] = hb.step = 'push'
            self.push(st, info)
            st.mark('pushed', {'sha': new})
            # the commit is on GitHub main from here, and the next site publish ships it whatever happens to
            # this job: the result says so, so the server counts a replacement that fails after this point as
            # live (db.ts replacementWentLive) and the next replacement of the lesson starts from it
            go('pushed', f'pushed {new[:7]} to GitHub main',
               result={'stage': 'publishing', 'dryRun': False, 'pushed': True, 'lessonId': info['lessonId'], 'url': info['url'],
                       'mediaUrl': info['mediaUrl'], 'commit': new})

        if not st.done('site-published'):
            step[0] = hb.step = 'publish-site'
            out = ''
            try:
                _, out = self.git_retrying('publish-committed.sh', lambda: self.run(
                    [find_bash(), 'site/scripts/publish-committed.sh', new], cwd=self.repo))
            except WorkerError as e:
                self.later(st, 'the site build and publish', e,
                           give_up=lambda: f'commit {new[:7]} is on GitHub main but the site was not rebuilt: '
                                           f'run bash site/scripts/publish-committed.sh {new}')
            st.mark('site-published', {'stagedBytes': parse_staged(out)})

        staged = (st.done('site-published') or {}).get('stagedBytes')
        result = {'stage': 'publishing', 'dryRun': False, 'lessonId': info['lessonId'], 'url': info['url'],
                  'mediaUrl': info['mediaUrl'], 'commit': new, 'stagedBytes': staged, 'checks': info.get('checks')}
        step[0] = 'published'
        self.post(j['id'], status='published', step='published', result=result, message=f"published at {info['url']}")
        log(f"job {j['id']}: published at {info['url']}")

    # -------------------------------------------------------------- git for live publishing

    def job_rels(self, slug: str) -> list[str]:
        return [make_lesson.rel(self.repo, p) for p in make_lesson.job_paths(self.repo, slug).values()]

    def replace_rels(self, replace: dict[str, Any]) -> list[str]:
        """The files a replacement job writes (make_video_override.job_paths), repo-relative."""
        return [make_lesson.rel(self.repo, p) for p in make_video_override.job_paths(self.repo, replace).values()]

    def write_override(self, replace: dict[str, Any], jd: Path, pub: Path, edl: Path, summary: Path) -> None:
        """make_video_override.py for a replacement job. The poster is the frame at the admin's posterT
        when one was picked (taken from the 1080p render, as render.py takes its own), else render.py's."""
        r = replace['replaces']
        vid = r['mediaId']
        render_dir = jd / 'render'
        args = ['--repo', str(self.repo), '--job', str(pub / 'job.json'), '--edl', str(edl), '--summary', str(summary)]
        if r['poster'] == 'new':
            poster = render_dir / f'{vid}.jpg'
            if replace['posterT'] is not None:
                frame = pub / 'poster.jpg'
                frame.unlink(missing_ok=True)
                source = render_dir / f'{vid}.mp4'
                if not source.is_file():
                    source = jd / 'web' / f'{vid}-720p.mp4'
                at = poster_time(replace['posterT'], edl.with_suffix('.render.json'))
                self.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', f'{at:.2f}', '-i', str(source),
                          '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', str(frame)])
                if not frame.is_file():
                    raise WorkerError(f'ffmpeg made no poster frame at {at:g} s')
                poster = frame
            args += ['--poster', str(poster)]
        if r['captions'] == 'new':
            args += ['--captions', str(render_dir / f'{vid}.vtt')]
        self.python('make_video_override.py', *args)

    def snapshot(self, job_id: str) -> Snapshot:
        return Snapshot(self.repo, self.job_dir(job_id) / 'publish' / 'snapshot', head=lambda: self.rev('HEAD'))

    def rev(self, name: str) -> str | None:
        code, out = self.git('rev-parse', '--verify', '-q', name, ok=(0, 1, 128))
        return out.strip() if code == 0 and out.strip() else None

    def on_master(self) -> bool:
        code, ref = self.git('symbolic-ref', '-q', 'HEAD', ok=(0, 1, 128))
        return code == 0 and ref.strip() == 'refs/heads/master'

    def still_on(self, base: str | None) -> None:
        """The main tree is still on master, at `base` (the commit the checks ran on)."""
        if not self.on_master() or self.rev('HEAD') != base:
            raise WorkerError('the main tree left master, or master moved, while the checks ran: nothing was committed or published')

    def is_ancestor(self, a: str, b: str) -> bool:
        code, _ = self.git('merge-base', '--is-ancestor', a, b, ok=(0, 1, 128))
        return code == 0

    def fetch_main(self) -> str:
        """GitHub main's sha, freshly fetched."""
        self.git(*GH_CREDENTIALS, 'fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main')
        sha = self.rev('refs/remotes/origin/main')
        if sha is None:
            raise WorkerError('git fetch did not give origin/main')
        return sha

    def git_retrying(self, what: str, fn: Callable[[], Any], sleeps: tuple[float, ...] | None = None) -> Any:
        """fn() (git or a script), tried again after it fails (the last WorkerError is raised)."""
        for wait in (*(self.retry_sleeps if sleeps is None else sleeps), None):
            try:
                return fn()
            except WorkerError as e:
                if wait is None:
                    raise
                log(f'{what}: {e}; trying again in {wait:g} s')
                time.sleep(wait)
        raise AssertionError('unreachable')

    def later(self, st: State, what: str, err: BaseException | None,
              give_up: Callable[[], str | None] | None = None) -> NoReturn:
        """Something the job needs did not go through: Later (the job is kept and tried again after
        pending_sleep), or, at the pending_limit-th try, a WorkerError (give_up runs first and may add a note)."""
        pending = dict(st.done('pending') or {})
        tries = pending[what] = int(pending.get(what, 0)) + 1
        st.mark('pending', pending)
        if tries >= self.pending_limit:
            note = give_up() if give_up is not None else None
            raise WorkerError(f'{what} did not go through in {tries} tries: {err}' + (f'; {note}' if note else ''))
        raise Later(f'{what} did not go through ({err}); trying again in {self.pending_sleep / 60:g} min '
                    f'(try {tries} of {self.pending_limit})')

    def check_master(self, st: State) -> str:
        """Live publishing: the main tree on master, and master the same commit as GitHub main, so the push
        and the site carry this lesson and nothing else. Returns master's sha."""
        if not self.on_master():
            _, branch = self.git('rev-parse', '--abbrev-ref', 'HEAD', ok=(0, 128))
            raise WorkerError(f'live publishing needs the main tree on master (it is on {branch.strip() or "?"})')
        master = self.rev('refs/heads/master') or ''
        try:
            remote = self.git_retrying('git fetch', self.fetch_main)
        except WorkerError as e:
            self.later(st, 'git fetch', e)
        if master != remote:
            _, ahead = self.git('rev-list', '--count', f'{remote}..{master}')
            _, behind = self.git('rev-list', '--count', f'{master}..{remote}')
            raise WorkerError(f'master and GitHub main differ ({ahead.strip()} commit(s) only on master, {behind.strip()} only '
                              'on GitHub): push or pull first, so that only this lesson goes live')
        return master

    def commit_tree(self, base: str, paths: list[str], message: str) -> str:
        """A commit on top of `base` holding the job's files as they are in the main tree, made in a
        temporary index (the main tree's index, HEAD and branches are not touched). Returns its sha, or
        `base` itself when the files are already there."""
        tmp = Path(tempfile.mkdtemp(prefix='tangent-index-'))
        try:
            env = {**self.env, 'GIT_INDEX_FILE': str(tmp / 'index')}
            self.git('read-tree', base, env=env)
            self.git('add', '--', *paths, env=env)
            _, tree = self.git('write-tree', env=env)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        if tree.strip() == self.rev(f'{base}^{{tree}}'):
            return base
        _, new = self.git('commit-tree', tree.strip(), '-p', base, '-m', message)
        return new.strip()

    def tree_blobs(self, rev: str, rels: list[str]) -> dict[str, str]:
        _, out = self.git('ls-tree', '-r', '-z', rev, '--', *rels)
        return {path: meta.split()[2] for meta, _, path in (e.partition('\t') for e in out.split('\0')) if path}

    def index_blobs(self, rels: list[str]) -> dict[str, str]:
        _, out = self.git('ls-files', '-s', '-z', '--', *rels)
        return {path: meta.split()[1] for meta, _, path in (e.partition('\t') for e in out.split('\0')) if path}

    def file_blobs(self, rels: list[str]) -> dict[str, str]:
        present = [r for r in rels if (self.repo / r).is_file()]
        if not present:
            return {}
        _, out = self.git('hash-object', '--', *present)  # with the paths' attributes (line endings)
        return dict(zip(present, out.split()))

    def sync_main_tree(self, old: str, new: str, rels: list[str]) -> None:
        """After master moved from `old` to `new` (the job's commit, or back again), brings the main tree's
        index and files for the job's paths along where they still match `old` (or already match `new`),
        so `git status` stays clean and nobody's next commit undoes the lesson. Only when the main tree is
        on master at `new`; a path with a change of its own is left alone."""
        if old == new or not self.on_master() or self.rev('HEAD') != new:
            return
        want, was = self.tree_blobs(new, rels), self.tree_blobs(old, rels)
        index, files = self.index_blobs(rels), self.file_blobs(rels)
        checkout, remove = [], []
        for rel in rels:
            w, o = want.get(rel), was.get(rel)
            if index.get(rel) == w and files.get(rel) == w:
                continue
            if index.get(rel) not in (o, w) or files.get(rel) not in (o, w):
                log(f'{rel}: left as it is in the main tree (it has a change of its own)')
                continue
            (checkout if w is not None else remove).append(rel)
        if remove:
            self.git_retrying('git rm --cached', lambda: self.git('rm', '-q', '--cached', '--ignore-unmatch', '--', *remove),
                              self.git_sleeps)
            for rel in remove:
                (self.repo / rel).unlink(missing_ok=True)
        if checkout:
            self.git_retrying('git checkout', lambda: self.git('checkout', new, '--', *checkout), self.git_sleeps)

    def committed(self, st: State) -> dict[str, Any] | None:
        """The job's commit from an earlier run, if master has it (if not, that run's commit is forgotten)."""
        info = st.done('committed') or st.done('committing')
        if not info:
            return None
        if self.is_ancestor(info['new'], 'refs/heads/master'):
            if not st.done('committed'):
                st.mark('committed', info)
            return info
        st.forget('committing', 'committed', 'pushed', 'site-published')
        return None

    def roll_back(self, st: State, info: dict[str, Any]) -> str:
        """Takes the job's unpushed commit off master again (only while master is still that commit) and
        puts the main tree back, so nothing unpublished is left to go live with a later push."""
        new, base = info['new'], info['base']
        if new != base:
            if self.rev('refs/heads/master') != new:
                raise WorkerError(f'commit {new[:7]} was not pushed, and master has moved on since: push it by hand')
            self.git('update-ref', '-m', 'tangent worker: take an unpushed lesson off master', 'refs/heads/master', base, new)
            self.sync_main_tree(new, base, info['paths'])
        st.forget('committing', 'committed', 'pushed', 'site-published')
        return f'commit {new[:7]} was taken off master again; nothing was pushed or published'

    def push(self, st: State, info: dict[str, Any]) -> None:
        """Pushes the job's commit, by its sha, to GitHub main (unless main has it already)."""
        new = info['new']
        err: BaseException | None = None
        for wait in (*self.retry_sleeps, None):
            try:
                remote = self.fetch_main()
            except WorkerError as e:
                err = e
            else:
                if self.is_ancestor(new, remote):
                    return  # main has it (an earlier try got through)
                if not self.is_ancestor(remote, new):
                    note = self.roll_back(st, info)
                    raise WorkerError(f'GitHub main moved on while the lesson was being published, so {note}')
                try:
                    self.git(*GH_CREDENTIALS, 'push', 'origin', f'{new}:refs/heads/main', capture=False)
                    return
                except WorkerError as e:
                    err = e
            if wait is not None:
                log(f'push: {err}; trying again in {wait:g} s')
                time.sleep(wait)
        self.later(st, 'the push to GitHub', err, give_up=lambda: self.roll_back(st, info))

    def restore_leftovers(self) -> None:
        """Puts the main tree right after publish runs of other jobs that were stopped hard (a power cut)
        and that the server has since moved on, so their files can't block the next job's git check."""
        for manifest in sorted(self.jobs_dir.glob('*/publish/snapshot/manifest.json')):
            job_id = manifest.parents[2].name
            if make_lesson.JOB_ID_RE.fullmatch(job_id):
                self.settle(job_id)

    def settle(self, job_id: str) -> None:
        """A publish run of this job that won't carry on here: its commit, if master has it, stays (the main
        tree's index catches up); anything else it wrote in the main tree is put back."""
        pub = self.job_dir(job_id) / 'publish'
        if not pub.is_dir():
            return
        st = State(pub / 'state.json')
        snap = self.snapshot(job_id)
        info = self.committed(st)
        if info is not None:
            self.sync_main_tree(info['base'], info['new'], info['paths'])
            snap.discard()
        elif snap.exists():
            restored = snap.restore()
            if restored:
                log(f'job {job_id}: put back {len(restored)} file(s) left by an interrupted publish run')
        self.drop_branch(f'dry-run/{job_id}')

    def dry_run(self, job_id: str, paths: list[str], step: list[str], hb: Heartbeat, replace: bool = False) -> int | None:
        """Commits the job's files on a throwaway branch of master and stages the site from it. Returns the staged bytes."""
        branch = f'dry-run/{job_id}'
        self.drop_branch(branch)
        tmp = Path(tempfile.mkdtemp(prefix='tangent-dry-run-'))
        wt = tmp / 'wt'
        if replace:
            index = make_lesson.rel(self.repo, make_video_override.overrides_dir(self.repo) / 'index.ts')
            reindexer = 'make_video_override.py'
        else:
            index = make_lesson.rel(self.repo, make_lesson.job_paths(self.repo, 'x')['index'])
            reindexer = 'make_lesson.py'
        try:
            step[0] = hb.step = 'dry-run-branch'
            self.git('worktree', 'add', '-q', '-b', branch, str(wt), 'master')
            for p in paths:
                if p == index:
                    continue
                dest = wt / p
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(self.repo / p, dest)
            # the index lists master's generated lessons (or video overrides) plus this one: the main
            # tree's copy may also list ones that are only on the branch it is on
            self.python(reindexer, '--repo', str(wt), '--reindex')
            self.git('add', '--', *paths, index, cwd=wt)
            code, _ = self.git('diff', '--cached', '--quiet', cwd=wt, ok=(0, 1))
            if code == 1:
                self.git('-c', 'user.name=Tangent worker', '-c', 'user.email=worker@invalid', 'commit', '-q', '-m',
                         f'Dry run: admin job {job_id}', cwd=wt)
            step[0] = hb.step = 'dry-run-publish'
            _, out = self.run([find_bash(), 'site/scripts/publish-committed.sh', '--dry-run', branch], cwd=self.repo)
            return parse_staged(out)
        finally:
            self.git('worktree', 'remove', '--force', str(wt), ok=(0, 128))
            self.git('worktree', 'prune', ok=(0, 128))
            self.git('branch', '-D', branch, ok=(0, 1))
            shutil.rmtree(tmp, ignore_errors=True)

    def drop_branch(self, branch: str) -> None:
        """Removes a dry-run branch (and its worktree) left by an interrupted run."""
        _, listing = self.git('worktree', 'list', '--porcelain')
        path = None
        for line in listing.splitlines():
            if line.startswith('worktree '):
                path = line[len('worktree '):]
            elif line.strip() == f'branch refs/heads/{branch}' and path:
                self.git('worktree', 'remove', '--force', path, ok=(0, 128))
        self.git('worktree', 'prune', ok=(0, 128))
        self.git('branch', '-D', branch, ok=(0, 1))


# ---------------------------------------------------------------------------- main


def main(argv: list[str] | None = None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8', errors='replace')  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description='Tangent pipeline worker (see the module docstring).')
    ap.add_argument('--once', action='store_true', help='take at most one job, then exit')
    ap.add_argument('--check', action='store_true', help='show the settings and call /api/health, then exit')
    args = ap.parse_args(argv)
    try:
        cfg = load_config()
    except ConfigError as e:
        print(f'worker: {e}', file=sys.stderr)
        return 2
    api = Api(cfg.api, cfg.token)
    if args.check:
        print(f'API {cfg.api}\ntoken: set\npublishing: {cfg.publish}\nencoder: {cfg.encoder or "render.py default"}\n'
              f'polling every {cfg.poll:g} s\nrepo {cfg.repo}')
        try:
            print(f'/api/health: {json.dumps(api.health())}')
        except (ApiError, urllib.error.URLError, OSError) as e:
            print(f'/api/health: {e}')
            return 1
        return 0
    try:
        return Worker(cfg, api).loop(once=args.once)
    except KeyboardInterrupt:
        log('stopped')
        return 130


if __name__ == '__main__':
    sys.exit(main())
