"""Tests for media/pipeline/worker.py (stdlib unittest). Nothing is rendered, pushed or published.

Run from the repo root:  python media/pipeline/tests/test_worker.py

The API client talks to a tiny local stub server (http.server on 127.0.0.1). The processing and
publishing flows run in a FakeWorker whose `run` fakes ffprobe, the pipeline scripts, npx, git push
and publish-committed.sh; git itself and make_lesson.py run for real, in a temporary git repo.
"""

from __future__ import annotations

import hashlib
import http.client
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable
from unittest import mock

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
sys.path.insert(0, str(PIPELINE))
sys.path.insert(0, str(HERE))
import make_lesson as ml  # noqa: E402
import make_video_override as mvo  # noqa: E402
import prep  # noqa: E402
import worker  # noqa: E402
from test_make_lesson import fake_repo, job_files  # noqa: E402
from test_make_video_override import FILE_VIDEO, NEW_CHAPTERS  # noqa: E402

TOKEN = 't' * 40 + '-test-token'
JOB_ID = '0a1b2c3d-1111-4222-8333-444455556666'
SLUG = 'absolute-extrema'
RAW = b'\x00\x00\x00\x18ftypqt  ' + bytes(range(256)) * 50
MEDIA_URL = f'https://media.stayonthetangent.ca/videos/{SLUG}-720p.mp4'


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def job(status: str = 'processing', **over: Any) -> dict[str, Any]:
    j = {
        'id': JOB_ID, 'unitId': 'mcv4u.u4', 'slug': SLUG, 'title': 'Absolute Maximum and Minimum', 'summary': 'Test the endpoints too.',
        'status': status, 'step': None, 'createdAt': 1_700_000_000_000,
        'upload': {'id': 'u-1', 'filename': 'IMG_9999.MOV', 'ext': '.mov', 'size': len(RAW), 'chunkSize': 1 << 25, 'chunks': 1,
                   'receivedCount': 1, 'sha256': sha(RAW)},
        'answers': [{'label': 'Example 1', 'kind': 'derivative', 'f': 'x**3', 'answer': '3*x**2', 'var': 'x'}],
        'extras': {'chapters': [{'t': 0, 'title': 'Intro'}], 'callouts': []},
        'outputs': [], 'report': None, 'result': None, 'lessonId': None, 'note': None,
    }
    j.update(over)
    return j


# a replacement of the quotient rule's video (docs/REUPLOAD.md)
R_SLUG = 'quotient-rule'
R_LESSON = 'mcv4u.u2.quotient-rule'
VID = f'{R_SLUG}-{JOB_ID[:8]}'
VID_URL = f'https://media.stayonthetangent.ca/videos/{VID}-720p.mp4'
LIVE_VTT = ('WEBVTT\n\n00:00:00.000 --> 00:00:04.000\ntoday we take derivatives using the quotient rule for a function\n\n'
            '00:00:07.800 --> 00:00:11.800\nhere is our example h of x equals two x plus one over x squared minus three\n')


def rjob(status: str = 'processing', mode: str = 'final', captions: str = 'new', poster: str = 'new', **over: Any) -> dict[str, Any]:
    j = job(status, slug=R_SLUG, unitId='mcv4u.u1', title='The Quotient Rule', summary='Differentiate a quotient.', answers=[],
            lessonId=R_LESSON)
    j['replaces'] = {
        'lessonId': R_LESSON, 'mode': mode, 'captions': captions, 'poster': poster, 'mediaId': VID,
        'base': {
            'overrideJobId': None, 'durationSec': 188.9, 'srcSd': '/media/videos/quotient-rule-720p.mp4',
            'live': {'src': '/media/videos/quotient-rule.mp4', 'poster': '/media/posters/quotient-rule.jpg',
                     'captions': '/media/captions/quotient-rule.vtt', 'durationSec': 188.9, 'callouts': []},
            'chapters': [{'t': c['t'], 'title': c['title']} for c in FILE_VIDEO['chapters']], 'chaptersLocked': True,
            'moments': [{'kind': 'chapter', 'key': 'chapter:1', 'label': 'Example', 'base': 7.8, 'live': 7.8},
                        {'kind': 'notes', 'key': 'notes:qr-ex-example', 'label': 'Example', 'base': 7.8, 'live': 7.8},
                        {'kind': 'rewatch', 'key': 'rewatch:30.9', 'label': 'Identify f and g', 'base': 30.9, 'live': 30.9}],
        },
    }
    j['extras'] = {'chapters': NEW_CHAPTERS, 'callouts': [{'t': 0.3, 'until': 7.7, 'kind': 'title', 'text': 'The Quotient Rule'}],
                   'moments': [[7.8, 9.8], [30.9, None]], 'posterT': None}
    for key, value in over.items():
        (j['extras'] if key in ('posterT', 'moments') else j)[key] = value
    return j


def transcript(words: list[tuple[float, str]]) -> dict[str, Any]:
    """A Whisper transcript.json saying these words at these times (0.3 s each)."""
    return {'duration': words[-1][0] + 1, 'segments': [{'start': words[0][0], 'end': words[-1][0] + 0.3, 'text': ' '.join(w for _, w in words),
                                                        'words': [{'start': t, 'end': t + 0.3, 'word': f' {w}'} for t, w in words]}]}


# ---------------------------------------------------------------------------- the stub API host


class Stub:
    # an override that returns PASS lets the request through to the usual answer; one that returns None
    # drops the connection without answering
    PASS: Any = object()

    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.jobs: list[dict[str, Any]] = []
        self.statuses: list[dict[str, Any]] = []
        self.outputs: dict[str, bytes] = {}
        self.raw = RAW
        self.ignore_range = False
        self.status_code = 200  # answer to status posts
        self.override: dict[tuple[str, str], Callable[[dict[str, Any]], tuple[int, dict[str, str], bytes]]] = {}
        stub = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def handle_one(self) -> None:
                n = int(self.headers.get('Content-Length') or 0)
                body = self.rfile.read(n) if n else b''
                req = {'method': self.command, 'path': self.path, 'headers': {k.lower(): v for k, v in self.headers.items()}, 'body': body}
                stub.requests.append(req)
                answer = stub.respond(req)
                if answer is None:  # a dropped connection (a laptop Wi-Fi drop, a proxy restart)
                    self.close_connection = True
                    return
                status, headers, data = answer
                self.send_response(status)
                for k, v in headers.items():
                    self.send_header(k, v)
                self.send_header('Content-Length', str(len(data)))
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(data)

            do_GET = do_POST = do_PUT = do_HEAD = handle_one

            def log_message(self, *args: Any) -> None:
                pass

        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.base = f'http://127.0.0.1:{self.httpd.server_address[1]}'
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()

    @staticmethod
    def json(status: int, data: Any) -> tuple[int, dict[str, str], bytes]:
        return status, {'Content-Type': 'application/json'}, json.dumps(data).encode()

    def respond(self, req: dict[str, Any]) -> tuple[int, dict[str, str], bytes] | None:
        method, path = req['method'], req['path']
        for (m, prefix), fn in list(self.override.items()):
            if m == method and path.startswith(prefix):
                answer = fn(req)
                if answer is not Stub.PASS:
                    return answer
        if path == '/api/health':
            return self.json(200, {'ok': True})
        if req['headers'].get('authorization') != f'Bearer {TOKEN}':
            return self.json(403, {'error': 'forbidden'})
        if method == 'POST' and path == '/api/worker/claim':
            if req['headers'].get('content-type') != 'application/json':
                return self.json(415, {'error': 'unsupported_media_type'})
            return self.json(200, self.jobs.pop(0)) if self.jobs else (204, {}, b'')
        if method == 'POST' and path.endswith('/status'):
            self.statuses.append(json.loads(req['body']))
            return self.json(self.status_code, {'ok': True} if self.status_code == 200 else {'error': 'conflict'})
        if method == 'PUT' and '/outputs/' in path:
            if req['headers'].get('content-type') != 'application/octet-stream':
                return self.json(415, {'error': 'unsupported_media_type'})
            self.outputs[path.rsplit('/', 1)[1]] = req['body']
            return self.json(200, {'ok': True, 'size': len(req['body'])})
        if method == 'GET' and path.endswith('/raw'):
            rng = req['headers'].get('range')
            if rng and not self.ignore_range:
                start = int(rng.split('=')[1].rstrip('-'))
                if start >= len(self.raw):
                    return 416, {}, b''
                return 206, {'Content-Range': f'bytes {start}-{len(self.raw) - 1}/{len(self.raw)}'}, self.raw[start:]
            return 200, {'Content-Type': 'video/quicktime'}, self.raw
        if method == 'POST' and path.endswith('/publish-video'):
            return self.json(200, {'ok': True, 'url': MEDIA_URL})
        return self.json(404, {'error': 'not_found'})

    def steps(self) -> list[str]:
        return [s.get('step') for s in self.statuses if s.get('step')]

    def last(self) -> dict[str, Any]:
        return self.statuses[-1]


class StubTest(unittest.TestCase):
    def setUp(self) -> None:
        self.stub = Stub()
        self.api = worker.Api(self.stub.base, TOKEN, timeout=10)
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self) -> None:
        self.stub.close()
        self.tmp.cleanup()


# ---------------------------------------------------------------------------- settings and helpers


class Settings(unittest.TestCase):
    def test_defaults(self) -> None:
        cfg = worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN})
        self.assertEqual((cfg.api, cfg.publish, cfg.encoder, cfg.poll), ('https://api.stayonthetangent.ca', 'dry-run', None, 15.0))

    def test_the_token_is_required_and_never_shown(self) -> None:
        with self.assertRaises(worker.ConfigError):
            worker.load_config({})
        cfg = worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN})
        self.assertNotIn(TOKEN, repr(cfg))
        self.assertNotIn(TOKEN, repr(worker.Api(cfg.api, cfg.token)))

    def test_plain_http_only_for_localhost(self) -> None:
        with self.assertRaises(worker.ConfigError):
            worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN, 'TANGENT_API': 'http://api.stayonthetangent.ca'})
        self.assertEqual(worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN, 'TANGENT_API': 'http://127.0.0.1:8787/'}).api, 'http://127.0.0.1:8787')
        with self.assertRaises(worker.ConfigError):
            worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN, 'TANGENT_API': 'https://api.example.com/api'})

    def test_modes_and_encoders(self) -> None:
        self.assertEqual(worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN, 'WORKER_PUBLISH': 'LIVE'}).publish, 'live')
        for bad in ({'WORKER_PUBLISH': 'yes'}, {'WORKER_ENCODER': 'x265'}, {'WORKER_POLL_SECONDS': 'soon'}):
            with self.subTest(bad=bad), self.assertRaises(worker.ConfigError):
                worker.load_config({'TANGENT_WORKER_TOKEN': TOKEN, **bad})

    def test_programs_never_get_the_token(self) -> None:
        with mock.patch.dict(os.environ, {'TANGENT_WORKER_TOKEN': TOKEN}):
            w = worker.Worker(worker.load_config(), worker.Api('https://x.example', TOKEN))
        self.assertNotIn('TANGENT_WORKER_TOKEN', w.env)
        self.assertNotIn(TOKEN, json.dumps(w.env))


class Helpers(unittest.TestCase):
    def test_check_job(self) -> None:
        self.assertEqual(worker.check_job(job(), need_upload=True)['ext'], '.mov')
        for bad in ({'id': '../x'}, {'slug': 'A B'}, {'unitId': 'u1'}, {'title': ' '},
                    {'upload': {**job()['upload'], 'ext': '.exe'}}, {'upload': {**job()['upload'], 'sha256': None}}):
            with self.subTest(bad=bad), self.assertRaises(worker.WorkerError):
                worker.check_job(job(**bad), need_upload=True)
        worker.check_job(job(upload=None), need_upload=False)  # publishing needs no upload
        # the title goes into the publish commit's subject: one line, at most 200 characters
        self.assertEqual(worker.check_job(job(title=' Absolute\nMaximum   and\tMinimum '), need_upload=False)['title'],
                         'Absolute Maximum and Minimum')
        long = worker.check_job(job(title='x ' * 300), need_upload=False)['title']
        self.assertEqual((len(long), long[-1]), (199, 'x'))  # cut at 200, never ending on a space

    def test_check_job_validates_a_replacement(self) -> None:
        j = worker.check_job(rjob(), need_upload=True)
        self.assertEqual((j['vid'], j['replaces']['mode'], j['replaces']['liveCaptions']), (VID, 'final', '/media/captions/quotient-rule.vtt'))
        self.assertEqual(j['replaces']['moments'][2], {'key': 'rewatch:30.9', 'live': 30.9})
        self.assertEqual((j['replaces']['liveEdlId'], j['replaces']['overrideJobId']), ('quotient-rule', None))
        self.assertEqual(worker.check_job(job(), need_upload=True)['vid'], SLUG)
        for change in ({'mediaId': R_SLUG}, {'mediaId': f'other-{JOB_ID[:8]}'}, {'mode': 'auto'}, {'captions': ''}, {'poster': None},
                       {'lessonId': '../x'}):
            bad = rjob()
            bad['replaces'].update(change)
            with self.subTest(change=change), self.assertRaises(worker.WorkerError):
                worker.check_job(bad, need_upload=True)
        for path in ('../../secret.vtt', '/media/captions/../../x.vtt', '/media/videos/x.mp4'):
            bad = rjob()
            bad['replaces']['base']['live']['captions'] = path
            with self.subTest(path=path), self.assertRaises(worker.WorkerError):
                worker.check_job(bad, need_upload=True)

    def test_the_live_video_names_its_render_map(self) -> None:
        self.assertEqual(worker.live_edl_id('/media/videos/quotient-rule.mp4'), 'quotient-rule')
        self.assertEqual(worker.live_edl_id('/media/videos/derivative-of-a-to-the-x-720p.mp4'), 'derivative-of-a-to-the-x')
        self.assertEqual(worker.live_edl_id(f'https://media.stayonthetangent.ca/videos/{VID}-720p.mp4'), VID)
        # only the file name counts, so a path can't lead out of media/edl
        self.assertEqual(worker.live_edl_id('/media/videos/../../x.mp4'), 'x')
        for bad in (None, 7, '', '/media/videos/', '/media/videos/..mp4', '/media/videos/Q.mov', 'https://x.example/videos/a b.mp4'):
            with self.subTest(bad=bad):
                self.assertIsNone(worker.live_edl_id(bad))
        over = rjob()
        over['replaces']['base']['overrideJobId'] = 'not a job id'
        self.assertIsNone(worker.check_job(over, need_upload=True)['replaces']['overrideJobId'])

    def test_parse_porcelain_and_staged(self) -> None:
        self.assertEqual(worker.parse_porcelain(' M site/a.ts\n?? media/edl/x.json\nR  old.ts -> new.ts\n'),
                         ['site/a.ts', 'media/edl/x.json', 'old.ts', 'new.ts'])
        self.assertEqual(worker.parse_staged('x\nStaged C:\\deploy\\site (938,512,331 bytes, 895.0 MiB; accounts on)\n'), 938512331)
        self.assertIsNone(worker.parse_staged('Error: the site is too big'))

    def test_messages_and_results_stay_small(self) -> None:
        self.assertEqual(len(worker.short('x' * 5000)), worker.MAX_MESSAGE)
        big = {'ok': True, 'results': ['x' * 1000] * 100}
        self.assertNotIn('results', worker.trim_result(big))
        self.assertEqual(worker.trim_result({'ok': True}), {'ok': True})

    def test_scrub_hides_local_paths(self) -> None:
        w = worker.Worker(worker.Config(api='https://x.example', token=TOKEN, repo=Path('C:/Users/someone/repo')), worker.Api('https://x.example', TOKEN))
        self.assertEqual(w.scrub('C:\\Users\\someone\\repo\\media\\x.py failed'), '<repo>\\media\\x.py failed')
        self.assertEqual(w.scrub(f'{Path.home()}\\file'), '~\\file')

    def test_snapshot_restores_bytes_and_absence_exactly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)
            (repo / 'a').mkdir()
            (repo / 'a' / 'kept.ts').write_bytes(b'original\r\nbytes')
            snap = worker.Snapshot(repo, repo / 'snap')
            snap.take(['a/kept.ts', 'b/new.ts'])
            (repo / 'a' / 'kept.ts').write_bytes(b'changed')
            (repo / 'b').mkdir()
            (repo / 'b' / 'new.ts').write_text('new', encoding='utf-8')
            self.assertEqual(sorted(snap.restore()), ['a/kept.ts', 'b/new.ts'])
            self.assertEqual((repo / 'a' / 'kept.ts').read_bytes(), b'original\r\nbytes')
            self.assertFalse((repo / 'b').exists())
            self.assertFalse(snap.exists())
            self.assertEqual(snap.restore(), [])

    def test_a_body_cut_short_is_retried_like_a_network_error(self) -> None:
        w = worker.Worker(worker.Config(api='https://x.example', token=TOKEN), worker.Api('https://x.example', TOKEN))
        w.retry_sleeps = (0.0, 0.0)
        calls = []

        def flaky() -> str:
            calls.append(1)
            if len(calls) == 1:
                raise http.client.IncompleteRead(b'part')
            return 'done'

        self.assertEqual(w.retrying('download', flaky), 'done')
        self.assertEqual(len(calls), 2)

    def test_only_an_unreachable_api_is_a_reason_to_wait(self) -> None:
        for e in (worker.ApiError(502, 'bad_gateway', '/x'), worker.ApiError(429, '', '/x'), ConnectionResetError(),
                  http.client.RemoteDisconnected('closed'), http.client.IncompleteRead(b''), TimeoutError(),
                  urllib.error.URLError('down')):
            self.assertTrue(worker.unreachable(e), e)
        for e in (worker.ApiError(400, 'bad', '/x'), worker.ApiError(403, 'forbidden', '/x'), FileNotFoundError('x'),
                  OSError(28, 'No space left on device'), worker.WorkerError('x'), ValueError('x')):
            self.assertFalse(worker.unreachable(e), e)

    def test_a_missing_local_file_is_not_retried_as_a_network_error(self) -> None:
        w = worker.Worker(worker.Config(api='https://x.example', token=TOKEN), worker.Api('https://x.example', TOKEN))
        w.retry_sleeps = (0.0, 0.0)
        calls = []

        def missing() -> None:
            calls.append(1)
            raise FileNotFoundError('poster.jpg')

        with self.assertRaises(FileNotFoundError):
            w.retrying('upload poster.jpg', missing)
        self.assertEqual(len(calls), 1)


# ---------------------------------------------------------------------------- the API client


class ApiClient(StubTest):
    def test_claim(self) -> None:
        self.assertIsNone(self.api.claim())
        self.stub.jobs.append(job())
        self.assertEqual(self.api.claim()['id'], JOB_ID)
        req = self.stub.requests[-1]
        self.assertEqual(req['headers']['authorization'], f'Bearer {TOKEN}')
        self.assertEqual(req['headers']['content-type'], 'application/json')
        self.assertEqual(json.loads(req['body']), {})
        self.assertNotIn('cookie', req['headers'])

    def test_status_drops_empty_fields(self) -> None:
        self.api.status(JOB_ID, status='processing', step='prepared', message='ok', sha256=None)
        self.assertEqual(self.stub.statuses[-1], {'status': 'processing', 'step': 'prepared', 'message': 'ok'})

    def test_a_wrong_token_is_an_api_error_that_does_not_show_it(self) -> None:
        bad = worker.Api(self.stub.base, 'wrong-token-' + 'x' * 30)
        with self.assertRaises(worker.ApiError) as ctx:
            bad.claim()
        self.assertEqual((ctx.exception.status, ctx.exception.code), (403, 'forbidden'))
        self.assertNotIn('wrong-token', str(ctx.exception))

    def test_redirects_are_not_followed(self) -> None:
        self.stub.override[('POST', '/api/worker/claim')] = lambda req: (302, {'Location': f'{self.stub.base}/elsewhere'}, b'')
        with self.assertRaises(worker.ApiError) as ctx:
            self.api.claim()
        self.assertEqual(ctx.exception.status, 302)
        self.assertFalse(any(r['path'] == '/elsewhere' for r in self.stub.requests))

    def test_put_output_streams_the_file(self) -> None:
        f = self.root / 'poster.jpg'
        f.write_bytes(b'\xff\xd8' + b'j' * 70_000)
        self.assertEqual(self.api.put_output(JOB_ID, 'poster.jpg', f)['size'], f.stat().st_size)
        self.assertEqual(self.stub.outputs['poster.jpg'], f.read_bytes())
        with self.assertRaises(ValueError):
            self.api.put_output(JOB_ID, '../../etc/passwd', f)

    def test_download_resumes_a_partial_file_and_checks_the_hash(self) -> None:
        dest = self.root / 'uploads' / f'{JOB_ID}.mov'
        dest.parent.mkdir()
        dest.with_name(dest.name + '.part').write_bytes(RAW[:5000])
        self.assertEqual(self.api.download_raw(JOB_ID, dest, sha(RAW)), len(RAW))
        self.assertEqual(dest.read_bytes(), RAW)
        self.assertEqual(self.stub.requests[-1]['headers']['range'], 'bytes=5000-')
        self.assertFalse(dest.with_name(dest.name + '.part').exists())

    def test_download_starts_again_when_the_range_is_ignored(self) -> None:
        self.stub.ignore_range = True
        dest = self.root / f'{JOB_ID}.mov'
        dest.with_name(dest.name + '.part').write_bytes(b'garbage' * 10)
        self.api.download_raw(JOB_ID, dest, sha(RAW))
        self.assertEqual(dest.read_bytes(), RAW)

    def test_a_complete_part_file_answers_416_and_is_kept(self) -> None:
        dest = self.root / f'{JOB_ID}.mov'
        dest.with_name(dest.name + '.part').write_bytes(RAW)
        self.api.download_raw(JOB_ID, dest, sha(RAW))
        self.assertEqual(dest.read_bytes(), RAW)

    def test_a_wrong_hash_deletes_the_download(self) -> None:
        dest = self.root / f'{JOB_ID}.mov'
        with self.assertRaises(worker.WorkerError):
            self.api.download_raw(JOB_ID, dest, sha(b'something else'))
        self.assertFalse(dest.exists())
        self.assertFalse(dest.with_name(dest.name + '.part').exists())

    def test_heartbeat_posts_and_notices_a_job_that_moved_on(self) -> None:
        with worker.Heartbeat(self.api, JOB_ID, 'processing', every=0.05) as hb:
            hb.step = 'rendered'
            time.sleep(0.4)
        self.assertTrue(any(s == {'status': 'processing', 'step': 'rendered'} for s in self.stub.statuses))
        self.assertFalse(hb.gone)
        self.stub.status_code = 409
        with worker.Heartbeat(self.api, JOB_ID, 'processing', every=0.05) as hb:
            time.sleep(0.3)
        self.assertTrue(hb.gone)


# ---------------------------------------------------------------------------- the flows


class FakeWorker(worker.Worker):
    retry_sleeps = (0.0, 0.0)
    final_sleeps = (0.0, 0.0)
    git_sleeps = (0.0,)
    pause_sleep = 0.0
    pending_sleep = 0.0

    def __init__(self, cfg: worker.Config, api: worker.Api, work_root: Path):
        super().__init__(cfg, api)
        self.work_root = work_root
        self.calls: list[list[str]] = []
        self.check_code = 0
        self.clipped = 0
        self.video_stream = True
        self.duration = 12.5  # s, the upload's audio and video
        self.audio_fraction = 1.0  # how much of it prep.py's audio.wav holds
        self.prep_saw: list[bool] = []  # whether an audio.wav was there when prep.py started
        self.fail_npx: str | None = None
        self.on_npx: Callable[[list[str]], None] | None = None
        self.on_git: Callable[[list[str]], None] | None = None
        self.on_publish: Callable[[list[str]], None] | None = None
        self.push_failures = 0  # the next N pushes fail as on a network drop
        self.publish_failures = 0  # the next N publish-committed.sh runs fail
        self.render_duration = 98.76  # s, the render map's
        self.render_vtt = 'WEBVTT\n'  # the render's captions
        self.rendered: dict[str, Any] | None = None  # what verify_cuts.py --rendered writes (None: a good match)
        self.transcript: dict[str, Any] = {'segments': []}  # what transcribe.py writes for the upload

    def scripts(self) -> list[str]:
        return [Path(c[1]).name if c[0] == sys.executable and c[1] != '-c' else ('web720' if c[0] == sys.executable else Path(c[0]).name)
                for c in self.calls]

    def run(self, args: list[str], cwd: Path | None = None, ok: tuple[int, ...] = (0,), capture: bool = False,
            env: dict[str, str] | None = None) -> tuple[int, str]:
        name = Path(args[0]).name.lower()
        if name == 'git':  # git runs for real (pushes go to a local bare repo)
            if self.on_git:
                self.on_git(args)
            if 'push' in args:
                self.calls.append(args)
                if self.push_failures:
                    self.push_failures -= 1
                    raise worker.WorkerError('git push exited with 128: fatal: unable to access the remote: Could not resolve host')
            return super().run(args, cwd, ok, capture, env)
        self.calls.append(args)
        if name == 'ffprobe':
            streams = [{'codec_type': 'video', 'duration': str(self.duration)}] if self.video_stream else []
            streams.append({'codec_type': 'audio', 'duration': str(self.duration)})
            return 0, json.dumps({'streams': streams, 'format': {'duration': str(self.duration)}})
        if name.startswith('npx'):
            if self.on_npx:
                self.on_npx(args)
            if self.fail_npx and self.fail_npx in args:
                raise worker.WorkerError(f'npx {self.fail_npx} exited with 1: 1 failed')
            return 0, ''
        if name.startswith('bash'):
            if self.on_publish:
                self.on_publish(args)
            if self.publish_failures:
                self.publish_failures -= 1
                raise worker.WorkerError('bash publish-committed.sh exited with 1: fatal: unable to access the Pages repo')
            return 0, 'publishing 1234567 (dry run)\nStaged C:\\deploy\\site (123,456 bytes, 0.1 MiB; accounts on)\n'
        if name.startswith('ffmpeg'):  # a poster frame (a replacement's posterT)
            Path(args[-1]).write_bytes(b'\xff\xd8frame at ' + args[args.index('-ss') + 1].encode())
            return 0, ''
        if args[0] == sys.executable and args[1] == '-c':  # web720's encode, pointed at the job folder
            src, out, slug = Path(args[4]), Path(args[5]), args[6]
            (out / f'{slug}-720p.mp4').write_bytes(b'720p video')
            (src / f'{slug}-720p.mp4').write_bytes(b'720p video')
            return 0, ''
        if args[0] == sys.executable:
            script = Path(args[1]).stem
            if script in ('make_lesson', 'make_video_override', 'retime'):
                return super().run(args, cwd, ok, capture)
            code = getattr(self, f'fake_{script}')(args[2:])
            if code not in ok:
                raise worker.WorkerError(f'{script}.py exited with {code}')
            return code, ''
        raise AssertionError(f'unexpected command {args}')

    @staticmethod
    def opt(args: list[str], name: str) -> Path:
        return Path(args[args.index(name) + 1])

    def fake_prep(self, args: list[str]) -> int:
        d = self.work_root / prep.clip_id(Path(args[0]))
        d.mkdir(parents=True, exist_ok=True)
        self.prep_saw.append((d / 'audio.wav').exists())
        for f in ('silence.json', 'probe.json'):
            (d / f).write_text('[]', encoding='utf-8')
        if not (d / 'audio.wav').exists():  # like prep.py, it keeps an audio.wav that is there
            (d / 'audio.wav').write_bytes(b'\0' * (44 + int(self.duration * self.audio_fraction * worker.AUDIO_BYTES_PER_SECOND)))
        return 0

    def fake_transcribe(self, args: list[str]) -> int:
        (self.work_root / args[0] / 'transcript.json').write_text(json.dumps(self.transcript), encoding='utf-8')
        return 0

    def fake_autocut(self, args: list[str]) -> int:
        out, report = self.opt(args, '--out'), self.opt(args, '--report')
        out.write_text(json.dumps({'id': args[args.index('--id') + 1], 'title': 't', 'segments': [{'clip': args[0], 'in': 1, 'out': 9}],
                                   'marks': [], 'poster_t': 3}), encoding='utf-8')
        report.write_text(json.dumps({'summary': '2.0 min of footage to about 1.5 min', 'decisions': [{'kind': 'trim-start'}]}), encoding='utf-8')
        return 0

    def fake_verify_cuts(self, args: list[str]) -> int:
        out = self.opt(args, '--json')
        if '--snap' in args:
            data = {'segments': 1, 'boundaries': 2, 'clipped': 1, 'snapped': 1}
        elif '--rendered' in args:
            data = self.rendered or {'ratio': 0.987, 'words': 120, 'nearCut': 1, 'cuts': 3, 'differences': [{'t': 1.0, 'expected': 'a', 'got': 'b'}]}
        else:
            data = {'segments': 1, 'boundaries': 2, 'clipped': self.clipped, 'snapped': 0}
        out.write_text(json.dumps(data), encoding='utf-8')
        return 0

    def fake_render(self, args: list[str]) -> int:
        edl = Path(args[0])
        vid = json.loads(edl.read_text(encoding='utf-8'))['id']
        out = self.opt(args, '--out-dir')
        out.mkdir(parents=True, exist_ok=True)
        for ext, data in (('mp4', b'1080p'), ('jpg', b'\xff\xd8poster'), ('vtt', self.render_vtt.encode())):
            (out / f'{vid}.{ext}').write_bytes(data)
        segments, t = [], 0.0  # render.py's segment map
        for seg in json.loads(edl.read_text(encoding='utf-8'))['segments']:
            d = (seg['out'] - seg['in']) / float(seg.get('speed', 1))
            segments.append({**seg, 'final_start': round(t, 3), 'final_end': round(t + d, 3)})
            t += d
        edl.with_suffix('.render.json').write_text(json.dumps({'id': vid, 'duration': self.render_duration, 'encoder': 'h264_nvenc',
                                                               'output': str(out / f'{vid}.mp4'), 'segments': segments}), encoding='utf-8')
        return 0

    def fake_check_answers(self, args: list[str]) -> int:
        report = self.opt(args, '--report')
        if self.check_code in (0, 1):
            ok = self.check_code == 0
            report.write_text(json.dumps({'job': {'pairs': 1, 'passed': int(ok), 'failed': int(not ok),
                                                  'results': [{'index': 0, 'label': 'Example 1', 'ok': ok}]}}), encoding='utf-8')
        else:
            report.write_text(json.dumps({'job': {'error': 'answers.json is not JSON'}}), encoding='utf-8')
        return self.check_code


class Processing(StubTest):
    def setUp(self) -> None:
        super().setUp()
        self.repo = fake_repo(self.root / 'repo')
        cfg = worker.Config(api=self.stub.base, token=TOKEN, repo=self.repo, poll=0.05)
        self.w = FakeWorker(cfg, self.api, self.root / 'work')

    def run_job(self, j: dict[str, Any] | None = None) -> None:
        self.stub.jobs.append(j or job())
        self.assertEqual(self.w.loop(once=True), 0)

    def test_a_new_upload_ends_ready_for_review(self) -> None:
        self.run_job()
        self.assertEqual(self.stub.steps(), ['check', 'downloaded', 'probed', 'prepared', 'transcribed', 'autocut', 'snapped', 'verified',
                                             'rendered', 'verified-render', 'web720', 'checked-answers', 'uploaded', 'ready'])
        downloaded = next(s for s in self.stub.statuses if s.get('step') == 'downloaded')
        self.assertEqual(downloaded['sha256'], sha(RAW))
        self.assertTrue(all(s['status'] == 'processing' for s in self.stub.statuses[:-1]))
        last = self.stub.last()
        self.assertEqual(last['status'], 'ready_for_review')
        self.assertEqual(last['result']['checks'], {'ok': True, 'pairs': 1, 'passed': 1, 'failed': 0})
        self.assertEqual(last['result']['durationSec'], 98.8)
        self.assertEqual(last['result']['renderedRatio'], 0.987)
        # retime.json is a replacement's only
        self.assertEqual(sorted(self.stub.outputs), sorted(n for n in worker.OUTPUT_NAMES if n != 'retime.json'))
        self.assertEqual(self.stub.outputs['preview.mp4'], b'720p video')
        report = json.loads(self.stub.outputs['report.json'])
        self.assertEqual(set(report) - {'version', 'jobId', 'mediaId'}, {'autocut', 'verify', 'render', 'rendered', 'web720', 'checks'})
        self.assertEqual(report['rendered']['ratio'], 0.987)
        self.assertEqual(report['verify']['snapped'], 1)
        raw = self.repo / 'highschool calc videos' / 'uploads' / f'{JOB_ID}.mov'
        self.assertEqual(raw.read_bytes(), RAW)
        self.assertNotIn(TOKEN, json.dumps(self.stub.statuses))
        self.assertIn('--force', next(c for c in self.w.calls if c[0] == sys.executable and c[1].endswith('render.py')))
        self.assertFalse((self.w.job_dir(JOB_ID) / 'render' / f'{SLUG}-720p.mp4').exists())

    def test_a_recording_with_no_speech_is_reviewed_without_a_match_ratio(self) -> None:
        # verify_cuts.py --rendered with no words in the edit: no ratio to format, and the log says why
        self.w.rendered = {'ratio': None, 'noSpeech': True, 'words': 0, 'nearCut': 0, 'cuts': 0, 'differences': []}
        self.run_job()
        last = self.stub.last()
        self.assertEqual(last['status'], 'ready_for_review')
        self.assertIsNone(last['result']['renderedRatio'])
        report = json.loads(self.stub.outputs['report.json'])
        self.assertTrue(report['rendered']['noSpeech'])
        verified = next(s for s in self.stub.statuses if s.get('step') == 'verified-render')
        self.assertEqual(verified['message'], "no speech in the recording, so the render's transcript was not compared")

    def test_a_failed_board_check_is_shown_not_fatal(self) -> None:
        self.w.check_code = 1
        self.run_job()
        last = self.stub.last()
        self.assertEqual(last['status'], 'ready_for_review')
        self.assertEqual(last['result']['checks'], {'ok': False, 'pairs': 1, 'passed': 0, 'failed': 1})
        self.assertFalse(json.loads(self.stub.outputs['report.json'])['checks']['ok'])

    def test_bad_input_to_the_checker_fails_the_job(self) -> None:
        for code in (2, 3):
            with self.subTest(code=code):
                self.stub.statuses.clear()
                self.w.check_code = code
                self.run_job()
                last = self.stub.last()
                self.assertEqual((last['status'], last['step']), ('failed', 'check-answers'))
                self.assertIn('check_answers.py', last['message'])

    def test_no_board_examples_skips_the_checker(self) -> None:
        self.run_job(job(answers=[]))
        self.assertNotIn('check_answers.py', self.w.scripts())
        self.assertEqual(self.stub.last()['result']['checks']['pairs'], 0)

    def test_a_cut_that_still_clips_a_word_fails_the_job(self) -> None:
        self.w.clipped = 1
        self.run_job()
        self.assertEqual((self.stub.last()['status'], self.stub.last()['step']), ('failed', 'verify'))
        self.assertNotIn('render.py', self.w.scripts())

    def test_an_upload_without_video_fails(self) -> None:
        self.w.video_stream = False
        self.run_job()
        self.assertEqual(self.stub.last()['status'], 'failed')
        self.assertIn('no video stream', self.stub.last()['message'])

    def test_a_hand_built_slug_fails_before_the_download(self) -> None:
        self.run_job(job(unitId='mcv4u.u3', slug='chain-rule'))
        self.assertEqual((self.stub.last()['status'], self.stub.last()['step']), ('failed', 'check'))
        self.assertFalse(any(r['path'].endswith('/raw') for r in self.stub.requests))

    def test_a_job_taken_up_again_skips_finished_steps(self) -> None:
        self.run_job()
        first = self.w.scripts()
        self.w.calls.clear()
        raw_gets = sum(r['path'].endswith('/raw') for r in self.stub.requests)
        self.run_job()
        again = self.w.scripts()
        for done in ('prep.py', 'transcribe.py', 'autocut.py', 'render.py', 'web720'):
            self.assertIn(done, first)
            self.assertNotIn(done, again)
        self.assertEqual(sum(r['path'].endswith('/raw') for r in self.stub.requests), raw_gets)
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')

    def test_a_job_the_server_moved_on_stops_quietly(self) -> None:
        self.stub.status_code = 409
        self.run_job()
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        self.assertEqual(self.w.scripts(), [])
        self.assertFalse(self.w.current_file().exists())

    def test_ctrl_c_keeps_the_job_and_the_next_start_carries_on(self) -> None:
        def stop(args: list[str]) -> int:
            raise KeyboardInterrupt

        self.w.fake_transcribe = stop  # type: ignore[method-assign]
        self.stub.jobs.append(job())
        with self.assertRaises(KeyboardInterrupt):
            self.w.loop(once=True)
        self.assertEqual(json.loads(self.w.current_file().read_text(encoding='utf-8'))['id'], JOB_ID)
        del self.w.fake_transcribe
        self.w.calls.clear()
        claims = sum(r['path'] == '/api/worker/claim' for r in self.stub.requests)
        raw_gets = sum(r['path'].endswith('/raw') for r in self.stub.requests)
        self.assertEqual(self.w.loop(once=True), 0)  # no job queued: it is the remembered one
        self.assertEqual(sum(r['path'] == '/api/worker/claim' for r in self.stub.requests), claims)
        self.assertEqual(sum(r['path'].endswith('/raw') for r in self.stub.requests), raw_gets)
        self.assertNotIn('prep.py', self.w.scripts())
        self.assertIn('transcribe.py', self.w.scripts())
        self.assertTrue(any('restarted' in (s.get('message') or '') for s in self.stub.statuses))
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')
        self.assertFalse(self.w.current_file().exists())

    def test_a_remembered_job_the_server_moved_on_is_let_go(self) -> None:
        self.w.remember(job())
        self.stub.status_code = 409  # e.g. put back in the queue after 30 min without a heartbeat
        self.assertEqual(self.w.loop(once=True), 0)
        self.assertFalse(self.w.current_file().exists())
        self.assertEqual(self.stub.requests[-1]['path'], '/api/worker/claim')  # it claims as usual
        self.assertEqual(self.w.scripts(), [])

    def test_a_download_that_does_not_match_is_fetched_once_more(self) -> None:
        gets = []

        def raw(req: dict[str, Any]) -> tuple[int, dict[str, str], bytes]:
            gets.append(req)
            return 200, {}, (b'damaged' if len(gets) == 1 else RAW)

        self.stub.override[('GET', f'/api/worker/jobs/{JOB_ID}/raw')] = raw
        self.run_job()
        self.assertEqual(len(gets), 2)
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')
        self.stub.statuses.clear()
        self.stub.override[('GET', f'/api/worker/jobs/{JOB_ID}/raw')] = lambda req: (200, {}, b'damaged')
        (self.repo / 'highschool calc videos' / 'uploads' / f'{JOB_ID}.mov').unlink()
        shutil.rmtree(self.w.job_dir(JOB_ID))
        self.run_job()
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'download'))
        self.assertIn('twice', last['message'])
        self.assertFalse(any(s.get('step') == 'downloaded' for s in self.stub.statuses))

    # -------------------------------------------------------------- a stop during prep.py

    def downloaded_raw(self) -> Path:
        raw = self.repo / 'highschool calc videos' / 'uploads' / f'{JOB_ID}.mov'
        raw.parent.mkdir(parents=True)
        raw.write_bytes(RAW)
        return raw

    def test_files_left_by_a_stop_during_prep_are_made_again(self) -> None:
        work = self.root / 'work' / prep.clip_id(self.downloaded_raw())
        work.mkdir(parents=True)
        (work / 'audio.wav').write_bytes(b'\0' * 1000)  # what a stopped extraction left: a fraction of a second
        (work / 'transcript.json').write_text('{"segments": []}', encoding='utf-8')  # and a transcript of it
        self.run_job()
        self.assertEqual(self.w.prep_saw, [False])  # deleted before prep.py ran (prep.py keeps an audio.wav)
        self.assertIn('transcribe.py', self.w.scripts())  # and the transcript made again
        self.assertAlmostEqual(worker.audio_seconds(work / 'audio.wav'), self.w.duration, delta=0.01)
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')

    def test_a_transcript_left_by_a_stop_during_transcribe_is_made_again(self) -> None:
        def stop(args: list[str]) -> int:
            (self.root / 'work' / args[0] / 'transcript.json').write_text('{"segments": [', encoding='utf-8')
            raise KeyboardInterrupt

        self.w.fake_transcribe = stop  # type: ignore[method-assign]
        self.stub.jobs.append(job())
        with self.assertRaises(KeyboardInterrupt):
            self.w.loop(once=True)
        del self.w.fake_transcribe
        self.w.calls.clear()
        self.assertEqual(self.w.loop(once=True), 0)
        self.assertIn('transcribe.py', self.w.scripts())
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')

    def test_audio_much_shorter_than_the_upload_fails_the_job(self) -> None:
        self.w.audio_fraction = 0.5
        self.run_job()
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'prepare'))
        self.assertIn('of audio', last['message'])
        self.assertNotIn('transcribe.py', self.w.scripts())

    # -------------------------------------------------------------- the API host down for a while

    def test_an_outage_during_progress_posts_does_not_fail_the_job(self) -> None:
        def outage(req: dict[str, Any]) -> Any:
            step = json.loads(req['body']).get('step')
            if step in ('transcribed', 'rendered'):
                return Stub.json(502, {'error': 'bad_gateway'})  # what Caddy answers while Node restarts
            if step == 'autocut':
                return None  # a dropped connection
            return Stub.PASS

        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/status')] = outage
        self.run_job()
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        for lost in ('transcribed', 'autocut', 'rendered'):
            self.assertNotIn(lost, self.stub.steps())
        st = worker.State(self.w.job_dir(JOB_ID) / 'state.json')
        self.assertTrue(st.done('transcribed') and st.done('rendered'))  # recorded even though the posts were lost

    def test_a_final_post_that_does_not_get_through_keeps_the_job(self) -> None:
        down = [True]

        def outage(req: dict[str, Any]) -> Any:
            if down[0] and json.loads(req['body']).get('status') == 'ready_for_review':
                return Stub.json(502, {'error': 'bad_gateway'})
            return Stub.PASS

        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/status')] = outage
        self.stub.jobs.append(job())
        self.assertEqual(self.w.loop(once=True), 1)  # kept for later
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        self.assertTrue(self.w.current_file().exists())
        down[0] = False
        self.w.calls.clear()
        self.assertEqual(self.w.loop(once=True), 0)  # carries on with it (no new claim)
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')
        self.assertNotIn('render.py', self.w.scripts())
        self.assertFalse(self.w.current_file().exists())

    def test_a_dropped_connection_at_downloaded_keeps_the_job(self) -> None:
        drops = []

        def drop(req: dict[str, Any]) -> Any:
            if json.loads(req['body']).get('step') == 'downloaded' and len(drops) < 3:
                drops.append(1)
                return None
            return Stub.PASS

        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/status')] = drop
        self.stub.jobs.append(job())
        self.assertEqual(self.w.loop(once=True), 1)
        self.assertTrue(self.w.current_file().exists())
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        self.assertNotIn('prep.py', self.w.scripts())  # it stopped there
        self.assertEqual(self.w.loop(once=True), 0)
        downloaded = [s for s in self.stub.statuses if s.get('step') == 'downloaded']
        self.assertEqual([s['sha256'] for s in downloaded], [sha(RAW)])  # the server hears it, so it can delete its copy
        self.assertEqual(sum(r['path'].endswith('/raw') for r in self.stub.requests), 1)  # downloaded once
        self.assertEqual(self.stub.last()['status'], 'ready_for_review')


def git(repo: Path, *args: str) -> str:
    return subprocess.run(['git', *args], cwd=repo, capture_output=True, text=True, check=True).stdout


class PublishingBase(StubTest):
    """A git repo with GitHub played by a local bare repo, and a job's processing outputs (no tests here)."""

    def setUp(self) -> None:
        super().setUp()
        self.repo = fake_repo(self.root / 'repo')
        shutil.copyfile(PIPELINE.parent.parent / '.gitignore', self.repo / '.gitignore')  # media/work is ignored, as in the real repo
        git(self.repo, 'init', '-q', '-b', 'master')
        git(self.repo, 'config', 'user.name', 'Test')
        git(self.repo, 'config', 'user.email', 'test@invalid')
        git(self.repo, 'config', 'core.autocrlf', 'false')
        git(self.repo, 'add', '-A')
        git(self.repo, 'commit', '-q', '-m', 'start')
        self.start = git(self.repo, 'rev-parse', 'master').strip()
        # GitHub, played by a local bare repo (pushes and fetches run for real)
        self.origin = self.root / 'origin.git'
        git(self.root, 'init', '-q', '--bare', str(self.origin))
        git(self.repo, 'remote', 'add', 'origin', str(self.origin))
        git(self.repo, 'push', '-q', 'origin', 'master:main')
        self.index = (ml.generated_dir(self.repo) / 'index.ts').read_bytes()
        self.w = self.make_worker('dry-run')
        jd = self.w.job_dir(JOB_ID)
        for sub in ('edl', 'render', 'web'):
            (jd / sub).mkdir(parents=True)
        (jd / 'edl' / f'{SLUG}.json').write_text(json.dumps({'id': SLUG, 'segments': []}), encoding='utf-8')
        (jd / 'edl' / f'{SLUG}.render.json').write_text(json.dumps({'id': SLUG, 'duration': 98.76}), encoding='utf-8')
        (jd / 'render' / f'{SLUG}.jpg').write_bytes(b'\xff\xd8poster')
        (jd / 'render' / f'{SLUG}.vtt').write_text('WEBVTT\n', encoding='utf-8')
        (jd / 'web' / f'{SLUG}-720p.mp4').write_bytes(b'720p video')

    def tearDown(self) -> None:
        subprocess.run(['git', 'worktree', 'prune'], cwd=self.repo, capture_output=True)
        super().tearDown()

    def make_worker(self, mode: str) -> FakeWorker:
        cfg = worker.Config(api=self.stub.base, token=TOKEN, repo=self.repo, publish=mode, poll=0.05)
        return FakeWorker(cfg, self.api, self.root / 'work')

    def run_job(self, w: FakeWorker | None = None, j: dict[str, Any] | None = None) -> None:
        self.stub.jobs.append(j or job('publishing'))
        self.assertEqual((w or self.w).loop(once=True), 0)

    def assert_tree_untouched(self) -> None:
        self.assertEqual(git(self.repo, 'status', '--porcelain', '--untracked-files=all'), '')
        self.assertEqual(git(self.repo, 'diff', '--cached', '--name-only'), '')
        self.assertEqual((ml.generated_dir(self.repo) / 'index.ts').read_bytes(), self.index)
        self.assertFalse((ml.generated_dir(self.repo) / f'{SLUG}.ts').exists())

    def master(self) -> str:
        return git(self.repo, 'rev-parse', 'master').strip()

    def github_main(self) -> str:
        return git(self.origin, 'rev-parse', 'main').strip()

    def pushes(self, w: FakeWorker) -> list[list[str]]:
        return [c for c in w.calls if 'push' in c]

    def site_publishes(self, w: FakeWorker) -> list[list[str]]:
        return [c for c in w.calls if Path(c[0]).name.lower().startswith('bash')]

    def live(self) -> FakeWorker:
        w = self.make_worker('live')
        patcher = mock.patch.object(self.api, 'head_ok', return_value=len(b'720p video'))
        patcher.start()
        self.addCleanup(patcher.stop)
        return w

    def other_job(self) -> dict[str, Any]:
        return {**job('publishing'), 'id': 'bbbb0000-1111-4222-8333-444455556666', 'unitId': 'mcv4u.u1', 'slug': 'equations-of-tangents'}


class Publishing(PublishingBase):
    def test_dry_run_builds_from_a_throwaway_branch_and_leaves_no_trace(self) -> None:
        seen: dict[str, str] = {}

        def on_publish(args: list[str]) -> None:
            self.assertEqual(args[1:], ['site/scripts/publish-committed.sh', '--dry-run', f'dry-run/{JOB_ID}'])
            branch = args[-1]
            seen['lesson'] = git(self.repo, 'show', f'{branch}:site/src/content/mcv4u/lessons/generated/{SLUG}.ts')
            seen['index'] = git(self.repo, 'show', f'{branch}:site/src/content/mcv4u/lessons/generated/index.ts')
            seen['files'] = git(self.repo, 'show', '--name-only', '--format=', branch)

        self.w.on_publish = on_publish
        self.run_job()
        last = self.stub.last()
        self.assertEqual(last['status'], 'published', last)
        self.assertEqual(last['result']['dryRun'], True)
        self.assertEqual(last['result']['stagedBytes'], 123456)
        self.assertEqual(last['result']['lessonId'], f'mcv4u.u4.{SLUG}')
        self.assertEqual(last['result']['url'], f'https://stayonthetangent.ca/course/calculus-and-vectors/optimization/{SLUG}')
        self.assertIn(MEDIA_URL, seen['lesson'])
        self.assertIn(f"from './{SLUG}'", seen['index'])
        self.assertEqual(sorted(seen['files'].split()), sorted(ml.rel(self.repo, p) for p in ml.job_paths(self.repo, SLUG).values()))
        self.assert_tree_untouched()
        self.assertEqual(git(self.repo, 'branch', '--list', 'dry-run/*'), '')
        self.assertEqual(len(git(self.repo, 'worktree', 'list').splitlines()), 1)
        self.assertEqual(git(self.repo, 'log', '--oneline').count('\n'), 1)  # nothing committed on master
        npx = [c[1:] for c in self.w.calls if Path(c[0]).name.lower().startswith('npx')]
        self.assertEqual([a[0] for a in npx], ['tsc', 'oxlint', 'vitest'])
        self.assertIn('src/engine/skills.contract.test.ts', npx[2])
        self.assertFalse(any(r['path'].endswith('/publish-video') for r in self.stub.requests))
        self.assertFalse(any('push' in c for c in self.w.calls))

    def test_dry_run_index_is_masters_lessons_plus_this_one(self) -> None:
        # the main tree is on a branch that has another generated lesson master does not have
        git(self.repo, 'checkout', '-q', '-b', 'feature')
        other = {**job('publishing'), 'id': 'bbbb0000-1111-4222-8333-444455556666', 'unitId': 'mcv4u.u1', 'slug': 'equations-of-tangents'}
        ml.make(self.repo, other, **job_files(self.root / 'other', 'equations-of-tangents'))
        git(self.repo, 'add', '-A')
        git(self.repo, 'commit', '-q', '-m', 'another generated lesson')
        self.index = (ml.generated_dir(self.repo) / 'index.ts').read_bytes()
        seen: dict[str, str] = {}

        def on_publish(args: list[str]) -> None:
            seen['index'] = git(self.repo, 'show', f'{args[-1]}:site/src/content/mcv4u/lessons/generated/index.ts')
            seen['files'] = git(self.repo, 'ls-tree', '-r', '--name-only', args[-1], 'site/src/content/mcv4u/lessons/generated')

        self.w.on_publish = on_publish
        self.run_job()
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertIn(f"from './{SLUG}'", seen['index'])
        self.assertNotIn('equations-of-tangents', seen['index'])
        self.assertNotIn('equations-of-tangents', seen['files'])
        self.assert_tree_untouched()
        self.assertIn(b'equations-of-tangents', self.index)  # the branch's own index is as it was

    def test_refuses_changes_in_the_files_it_writes(self) -> None:
        index = ml.generated_dir(self.repo) / 'index.ts'
        index.write_text(index.read_text(encoding='utf-8') + '// half-finished\n', encoding='utf-8')
        self.run_job()
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'git-check'))
        self.assertIn('uncommitted changes in site/src/content/mcv4u/lessons/generated/index.ts', last['message'])
        self.assertTrue(index.read_text(encoding='utf-8').endswith('// half-finished\n'))  # left alone
        self.assertFalse((ml.generated_dir(self.repo) / f'{SLUG}.ts').exists())

    def test_failed_checks_put_the_tree_back(self) -> None:
        self.w.fail_npx = 'vitest'
        self.run_job()
        self.assertEqual((self.stub.last()['status'], self.stub.last()['step']), ('failed', 'check-vitest'))
        self.assert_tree_untouched()

    def test_files_left_by_an_interrupted_run_are_put_back_first(self) -> None:
        pub = self.w.job_dir(JOB_ID) / 'publish'
        rels = [ml.rel(self.repo, p) for p in ml.job_paths(self.repo, SLUG).values()]
        worker.Snapshot(self.repo, pub / 'snapshot').take(rels)
        (ml.generated_dir(self.repo) / f'{SLUG}.ts').write_text('// half written', encoding='utf-8')
        self.run_job()
        self.assertEqual(self.stub.last()['status'], 'published')
        self.assert_tree_untouched()

    def test_live_needs_master(self) -> None:
        git(self.repo, 'checkout', '-q', '-b', 'feature')
        self.run_job(self.make_worker('live'))
        self.assertIn('needs the main tree on master', self.stub.last()['message'])
        self.assert_tree_untouched()

    def test_live_commits_only_the_job_files_then_pushes_and_publishes_that_commit(self) -> None:
        w = self.live()
        course = self.repo / 'site/src/content/mcv4u/course.ts'
        course.write_text(course.read_text(encoding='utf-8') + '\n// someone else is editing\n', encoding='utf-8')
        self.run_job(w)
        last = self.stub.last()
        self.assertEqual(last['status'], 'published', last)
        self.assertEqual(last['result']['dryRun'], False)
        self.assertEqual(last['result']['url'], f'https://stayonthetangent.ca/course/calculus-and-vectors/optimization/{SLUG}')
        sha = self.master()
        self.assertEqual(last['result']['commit'], sha)
        self.assertEqual(git(self.repo, 'rev-parse', f'{sha}^').strip(), self.start)
        # the owner's wording, with the job's title (not the lesson id), and nothing else in the message
        self.assertEqual(git(self.repo, 'log', '-1', '--format=%s', sha).strip(),
                         f'Publish lesson: Absolute Maximum and Minimum (admin job {JOB_ID})')
        self.assertEqual(git(self.repo, 'log', '-1', '--format=%b', sha).strip(), '')
        files = git(self.repo, 'show', '--name-only', '--format=', sha).split()
        self.assertEqual(sorted(files), sorted(ml.rel(self.repo, p) for p in ml.job_paths(self.repo, SLUG).values()))
        # the main tree is in step with the commit: only the unrelated edit shows, nothing is staged
        self.assertEqual(git(self.repo, 'status', '--porcelain', '--untracked-files=all').strip(), 'M site/src/content/mcv4u/course.ts')
        self.assertEqual(git(self.repo, 'diff', '--cached', '--name-only'), '')
        [push] = self.pushes(w)
        self.assertEqual(push[-2:], ['origin', f'{sha}:refs/heads/main'])  # the commit itself, never a branch name
        self.assertIn('credential.helper=!gh auth git-credential', push)
        self.assertEqual(self.github_main(), sha)
        [bash] = self.site_publishes(w)
        self.assertEqual(bash[1:], ['site/scripts/publish-committed.sh', sha])
        self.assertTrue(any(r['path'] == f'/api/worker/jobs/{JOB_ID}/publish-video' for r in self.stub.requests))
        self.assertFalse((w.job_dir(JOB_ID) / 'publish' / 'snapshot').exists())

    # -------------------------------------------------------------- live: what may go live with the lesson

    def test_live_refuses_when_master_has_commits_github_main_lacks(self) -> None:
        (self.repo / 'WIP.md').write_text('not meant to go live\n', encoding='utf-8')
        git(self.repo, 'add', 'WIP.md')
        git(self.repo, 'commit', '-q', '-m', 'WIP not meant to go live')
        self.index = (ml.generated_dir(self.repo) / 'index.ts').read_bytes()
        w = self.live()
        self.run_job(w)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'git-check'))
        self.assertIn('1 commit(s) only on master', last['message'])
        self.assertEqual(self.github_main(), self.start)
        self.assertEqual(self.pushes(w), [])
        self.assertFalse(any(r['path'].endswith('/publish-video') for r in self.stub.requests))
        self.assert_tree_untouched()

    def test_live_refuses_when_github_main_has_commits_master_lacks(self) -> None:
        tree = git(self.repo, 'rev-parse', 'HEAD^{tree}').strip()
        elsewhere = git(self.repo, 'commit-tree', tree, '-p', 'HEAD', '-m', 'pushed from another clone').strip()
        git(self.repo, 'push', '-q', 'origin', f'{elsewhere}:refs/heads/main')
        w = self.live()
        self.run_job(w)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'git-check'))
        self.assertIn('1 only on GitHub', last['message'])
        self.assertFalse(any(r['path'].endswith('/publish-video') for r in self.stub.requests))
        self.assert_tree_untouched()

    def test_live_a_branch_switch_during_the_checks_publishes_nothing(self) -> None:
        # a branch with an unreviewed commit, switched to while vitest runs (the job's files carry over)
        git(self.repo, 'checkout', '-q', '-b', 'feature-wip')
        (self.repo / 'WIP.md').write_text('unreviewed\n', encoding='utf-8')
        git(self.repo, 'add', 'WIP.md')
        git(self.repo, 'commit', '-q', '-m', 'unreviewed work')
        git(self.repo, 'checkout', '-q', 'master')
        for target in ('feature-wip', '-b new-branch'):
            with self.subTest(target=target):
                self.stub.statuses.clear()
                git(self.repo, 'checkout', '-q', 'master')
                w = self.live()
                w.on_npx = lambda args, target=target: git(self.repo, 'checkout', '-q', *target.split()) if 'vitest' in args else None
                self.run_job(w)
                last = self.stub.last()
                self.assertEqual((last['status'], last['step']), ('failed', 'master-check'), last)
                self.assertEqual((self.pushes(w), self.site_publishes(w)), ([], []))
                self.assertFalse(any(r['path'].endswith('/publish-video') for r in self.stub.requests))
                self.assertEqual(self.master(), self.start)
                self.assertEqual(self.github_main(), self.start)
                self.assertNotIn('Publish lesson', git(self.repo, 'log', '--format=%s', '--all'))
                self.assert_tree_untouched()  # the job's own files are gone from whichever branch it is on

    def test_a_stray_generated_lesson_blocks_publishing(self) -> None:
        # another lesson's file, left untracked in lessons/generated while index.ts was put back
        ml.make(self.repo, self.other_job(), **job_files(self.root / 'other', 'equations-of-tangents'))
        index = ml.generated_dir(self.repo) / 'index.ts'
        index.write_bytes(self.index)
        for mode in ('dry-run', 'live'):
            with self.subTest(mode=mode):
                self.stub.statuses.clear()
                w = self.live() if mode == 'live' else self.make_worker(mode)
                self.run_job(w)
                last = self.stub.last()
                self.assertEqual((last['status'], last['step']), ('failed', 'git-check'))
                self.assertIn('lessons/generated/equations-of-tangents.ts', last['message'])
                self.assertEqual((self.pushes(w), self.site_publishes(w)), ([], []))
                self.assertFalse((ml.generated_dir(self.repo) / f'{SLUG}.ts').exists())
                self.assertEqual(index.read_bytes(), self.index)
        self.assertEqual(self.master(), self.start)

    # -------------------------------------------------------------- live: a push or a site build that fails

    def test_live_a_push_that_fails_once_is_tried_again(self) -> None:
        w = self.live()
        w.push_failures = 1
        self.run_job(w)
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual(len(self.pushes(w)), 2)
        self.assertEqual(self.github_main(), self.master())
        self.assertEqual(git(self.repo, 'rev-list', '--count', 'master').strip(), '2')

    def test_live_a_push_that_keeps_failing_keeps_the_job_and_carries_on_from_the_commit(self) -> None:
        w = self.live()
        w.push_failures = 3  # every try of this run
        self.stub.jobs.append(job('publishing'))
        self.assertEqual(w.loop(once=True), 1)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('publishing', 'push'), last)
        self.assertIn('trying again', last['message'])
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        self.assertTrue(w.current_file().exists())
        sha = self.master()
        self.assertNotEqual(sha, self.start)
        self.assertEqual(self.github_main(), self.start)
        self.assertEqual(git(self.repo, 'status', '--porcelain', '--untracked-files=all'), '')  # in step with the commit
        self.assertEqual(git(self.repo, 'diff', '--cached', '--name-only'), '')
        w.calls.clear()
        self.assertEqual(w.loop(once=True), 0)  # the next pass carries on from the commit
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual(self.master(), sha)
        self.assertEqual(self.github_main(), sha)
        self.assertNotIn('make_lesson.py', w.scripts())  # nothing before the commit is done again
        self.assertFalse(any(Path(c[0]).name.lower().startswith('npx') for c in w.calls))
        [bash] = self.site_publishes(w)
        self.assertEqual(bash[1:], ['site/scripts/publish-committed.sh', sha])

    def test_live_a_push_that_never_goes_through_takes_the_commit_off_master(self) -> None:
        w = self.live()
        w.pending_limit = 2
        w.push_failures = 100
        self.stub.jobs.append(job('publishing'))
        self.assertEqual(w.loop(once=True), 1)  # try 1: kept
        self.assertEqual(w.loop(once=True), 0)  # try 2: given up
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'push'), last)
        self.assertIn('taken off master', last['message'])
        self.assertEqual(self.master(), self.start)
        self.assertEqual(self.github_main(), self.start)
        self.assertEqual(self.site_publishes(w), [])
        self.assert_tree_untouched()
        # the slug can be uploaded again: nothing on master claims it
        self.assertEqual(ml.conflicts(self.repo, ml.validate_job({**job('publishing'), 'id': 'cccc0000-1111-4222-8333-444455556666'})), [])

    def test_live_when_github_main_moves_on_the_commit_is_taken_off_master(self) -> None:
        w = self.live()

        def elsewhere(args: list[str]) -> None:
            if 'update-ref' in args and 'tangent worker: publish' in ' '.join(args):
                tree = git(self.repo, 'rev-parse', f'{self.start}^{{tree}}').strip()
                other = git(self.repo, 'commit-tree', tree, '-p', self.start, '-m', 'pushed from another clone').strip()
                git(self.repo, 'push', '-q', 'origin', f'{other}:refs/heads/main')

        w.on_git = elsewhere
        self.run_job(w)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'push'), last)
        self.assertIn('GitHub main moved on', last['message'])
        self.assertEqual(self.master(), self.start)
        self.assertEqual((self.pushes(w), self.site_publishes(w)), ([], []))
        self.assert_tree_untouched()

    def test_live_a_site_build_that_fails_once_is_tried_again(self) -> None:
        w = self.live()
        w.publish_failures = 1
        self.run_job(w)
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual(len(self.site_publishes(w)), 2)
        self.assertEqual(len(self.pushes(w)), 1)

    def test_live_a_lost_published_post_does_not_publish_twice(self) -> None:
        w = self.live()
        down = [True]

        def outage(req: dict[str, Any]) -> Any:
            if down[0] and json.loads(req['body']).get('status') == 'published':
                return None  # a dropped connection
            return Stub.PASS

        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/status')] = outage
        self.stub.jobs.append(job('publishing'))
        self.assertEqual(w.loop(once=True), 1)
        self.assertTrue(w.current_file().exists())
        self.assertFalse(any(s.get('status') == 'failed' for s in self.stub.statuses))
        down[0] = False
        self.assertEqual(w.loop(once=True), 0)
        self.assertEqual(self.stub.last()['status'], 'published')
        self.assertEqual((len(self.pushes(w)), len(self.site_publishes(w))), (1, 1))

    # -------------------------------------------------------------- live: a commit that fails or is cut short

    def test_live_a_failed_commit_leaves_the_main_index_clean(self) -> None:
        w = self.live()

        def fail(args: list[str]) -> None:
            if 'update-ref' in args:
                raise worker.WorkerError('git update-ref exited with 128: fatal: cannot lock ref refs/heads/master')

        w.on_git = fail
        self.run_job(w)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'commit'), last)
        self.assertEqual(self.master(), self.start)
        self.assertEqual(self.pushes(w), [])
        self.assert_tree_untouched()  # nothing staged in the main index either
        w.on_git = None
        self.stub.statuses.clear()
        self.run_job(w)  # the next job gets past the git check and publishes
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual(git(self.repo, 'rev-list', '--count', 'master').strip(), '2')

    def test_live_ctrl_c_at_the_commit_keeps_the_job_and_the_tree_clean(self) -> None:
        w = self.live()

        def stop(args: list[str]) -> None:
            if 'update-ref' in args:
                raise KeyboardInterrupt

        w.on_git = stop
        self.stub.jobs.append(job('publishing'))
        with self.assertRaises(KeyboardInterrupt):
            w.loop(once=True)
        self.assertTrue(w.current_file().exists())
        self.assertEqual(self.master(), self.start)
        self.assert_tree_untouched()
        w.on_git = None
        self.assertEqual(w.loop(once=True), 0)
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual(self.github_main(), self.master())

    def test_live_a_stop_right_after_master_moved_carries_on_from_the_commit(self) -> None:
        w = self.live()

        def stop(args: list[str]) -> None:
            if 'push' in args:  # master has the commit; the run is cut before anything leaves the laptop
                raise KeyboardInterrupt

        w.on_git = stop
        self.stub.jobs.append(job('publishing'))
        with self.assertRaises(KeyboardInterrupt):
            w.loop(once=True)
        sha = self.master()
        self.assertNotEqual(sha, self.start)
        w.on_git = None
        w.calls.clear()
        self.assertEqual(w.loop(once=True), 0)
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertEqual((self.master(), self.github_main()), (sha, sha))
        self.assertNotIn('make_lesson.py', w.scripts())  # nothing before the commit is done again
        self.assertEqual(git(self.repo, 'status', '--porcelain', '--untracked-files=all'), '')

    # -------------------------------------------------------------- files another job left behind

    def leave_other_jobs_files(self) -> dict[str, Any]:
        """Job A's publish run, stopped hard just after make_lesson wrote its files."""
        other = self.other_job()
        snap = self.w.snapshot(other['id'])
        snap.take(self.w.job_rels(other['slug']))
        ml.make(self.repo, other, **job_files(self.root / 'other', other['slug']))
        snap.mark_written()
        self.assertNotEqual(git(self.repo, 'status', '--porcelain'), '')
        return other

    def test_files_another_job_left_are_put_back_when_it_is_not_resumed(self) -> None:
        other = self.leave_other_jobs_files()
        self.w.remember(other)
        self.stub.override[('POST', f"/api/worker/jobs/{other['id']}/status")] = \
            lambda req: Stub.json(409, {'error': 'invalid_state'})  # swept back to approved after 30 min
        self.run_job()  # job B is claimed next
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assert_tree_untouched()
        self.assertFalse(self.w.snapshot(other['id']).exists())

    def test_files_another_job_left_are_put_back_before_the_next_claim(self) -> None:
        other = self.leave_other_jobs_files()
        self.run_job()  # no job in hand: the leftovers are found before the claim
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assert_tree_untouched()
        self.assertFalse(self.w.snapshot(other['id']).exists())

    def test_live_refuses_when_the_video_url_differs(self) -> None:
        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/publish-video')] = \
            lambda req: Stub.json(200, {'ok': True, 'url': 'https://media.example.com/other.mp4'})
        w = self.make_worker('live')
        self.run_job(w)
        self.assertEqual((self.stub.last()['status'], self.stub.last()['step']), ('failed', 'publish-video'))
        self.assert_tree_untouched()
        self.assertEqual(git(self.repo, 'log', '--oneline').count('\n'), 1)

    def test_without_processing_outputs_it_fails(self) -> None:
        shutil.rmtree(self.w.job_dir(JOB_ID) / 'render')
        self.run_job()
        self.assertIn('not on this laptop', self.stub.last()['message'])


# ---------------------------------------------------------------------------- replacing a live lesson's video


def replace_repo(root: Path) -> Path:
    """fake_repo with the (empty) video-overrides index and the quotient rule's current captions."""
    repo = fake_repo(root)
    mvo.reindex(repo)
    (repo / 'site' / 'media' / 'captions' / 'quotient-rule.vtt').write_text(LIVE_VTT, encoding='utf-8')
    return repo


class ReplaceProcessing(StubTest):
    def setUp(self) -> None:
        super().setUp()
        self.repo = replace_repo(self.root / 'repo')
        cfg = worker.Config(api=self.stub.base, token=TOKEN, repo=self.repo, poll=0.05)
        self.w = FakeWorker(cfg, self.api, self.root / 'work')
        # the new video says the same, 2 s later
        self.w.render_vtt = LIVE_VTT.replace('00:00:00.000 --> 00:00:04.000', '00:00:02.000 --> 00:00:06.000') \
                                    .replace('00:00:07.800 --> 00:00:11.800', '00:00:09.800 --> 00:00:13.800')

    def run_job(self, j: dict[str, Any]) -> None:
        self.stub.jobs.append(j)
        self.assertEqual(self.w.loop(once=True), 0)

    def test_a_finished_video_is_used_as_uploaded(self) -> None:
        self.run_job(rjob())
        last = self.stub.last()
        self.assertEqual(last['status'], 'ready_for_review', last)
        self.assertEqual(self.stub.steps(), ['check', 'downloaded', 'probed', 'prepared', 'transcribed', 'snapped', 'verified', 'rendered',
                                             'verified-render', 'web720', 'retimed', 'checked-answers', 'uploaded', 'ready'])
        self.assertNotIn('autocut.py', self.w.scripts())
        self.assertNotIn('check_answers.py', self.w.scripts())  # no board examples
        jd = self.w.job_dir(JOB_ID)
        edl = json.loads((jd / 'edl' / f'{VID}.json').read_text(encoding='utf-8'))
        clip = prep.clip_id(self.repo / 'highschool calc videos' / 'uploads' / f'{JOB_ID}.mov')
        self.assertEqual(edl, {'id': VID, 'title': 'The Quotient Rule', 'segments': [{'clip': clip, 'in': 0, 'out': 12.5, 'note': 'used as uploaded'}],
                               'marks': [], 'poster_t': 4.17})
        self.assertEqual(json.loads(self.stub.outputs['report.json'])['verify']['snapped'], 0)
        # every output is named by the media id, never by the slug
        self.assertTrue((jd / 'web' / f'{VID}-720p.mp4').exists())
        self.assertFalse(any(R_SLUG + '.' in p.name or p.name == f'{R_SLUG}-720p.mp4' for p in jd.rglob('*')))
        self.assertEqual(sorted(self.stub.outputs), sorted(worker.OUTPUT_NAMES))
        report = json.loads(self.stub.outputs['report.json'])
        self.assertEqual(report['mediaId'], VID)
        retime = json.loads(self.stub.outputs['retime.json'])
        self.assertEqual([m['key'] for m in retime['moments']], ['chapter:1', 'notes:qr-ex-example', 'rewatch:30.9'])
        self.assertEqual(retime['moments'][0]['proposed'], 9.8)
        self.assertEqual((retime['liveDurationSec'], retime['newDurationSec']), (188.9, 98.8))
        self.assertEqual(last['result']['retime'], {'coverage': report['retime']['coverage'], 'sameTiming': False, 'moments': 3,
                                                    'needLook': report['retime']['needLook']})
        retime_run = next(c for c in self.w.calls if c[0] == sys.executable and c[1].endswith('retime.py'))
        self.assertEqual(Path(retime_run[retime_run.index('--old') + 1]), self.repo / 'site' / 'media' / 'captions' / 'quotient-rule.vtt')
        self.assertEqual(Path(retime_run[retime_run.index('--new-render') + 1]), jd / 'edl' / f'{VID}.render.json')
        self.assertEqual(Path(retime_run[retime_run.index('--work') + 1]), self.w.work_root)
        # this repo has no render map of the current video, and the upload's transcript has no words: captions on both sides
        self.assertNotIn('--old-render', retime_run)

    def test_the_proposals_use_each_words_own_time(self) -> None:
        said = [f'word{k}' for k in range(80)]  # a word every 0.5 s
        # the current video: its clip's transcript through its render map (the clip from 1 s on)
        (self.w.work_root / 'IMG_0001_10MB').mkdir(parents=True)
        (self.w.work_root / 'IMG_0001_10MB' / 'transcript.json').write_text(
            json.dumps(transcript([(1.0 + 0.5 * k, w) for k, w in enumerate(said)])), encoding='utf-8')
        live_map = self.repo / 'media' / 'edl' / 'quotient-rule.render.json'
        live_map.parent.mkdir(parents=True, exist_ok=True)
        live_map.write_text(json.dumps({'id': 'quotient-rule', 'duration': 188.9, 'segments': [
            {'clip': 'IMG_0001_10MB', 'in': 1.0, 'out': 189.9, 'final_start': 0.0, 'final_end': 188.9}]}), encoding='utf-8')
        # the upload, a finished video, says it all 1.37 s later (its captions, from the setUp, say 2 s: not used)
        self.w.transcript = transcript([(1.37 + 0.5 * k, w) for k, w in enumerate(said)])
        self.w.duration = self.w.render_duration = 42.0
        self.run_job(rjob())
        self.assertEqual(self.stub.last()['status'], 'ready_for_review', self.stub.last())
        retime_run = next(c for c in self.w.calls if c[0] == sys.executable and c[1].endswith('retime.py'))
        self.assertEqual(Path(retime_run[retime_run.index('--old-render') + 1]), live_map)
        retime = json.loads(self.stub.outputs['retime.json'])
        self.assertEqual([(m['key'], m['proposed'], m['confidence']) for m in retime['moments']],
                         [('chapter:1', 9.2, 'high'), ('notes:qr-ex-example', 9.2, 'high'), ('rewatch:30.9', 32.3, 'high')])
        self.assertEqual(retime['coverage'], 1.0)

    def test_the_current_videos_render_map(self) -> None:
        rep = worker.check_job(rjob(), need_upload=True)['replaces']
        self.assertIsNone(self.w.live_render_map(rep))  # none here: retime.py uses the current captions
        edl = self.repo / 'media' / 'edl'
        edl.mkdir(parents=True, exist_ok=True)
        (edl / 'quotient-rule.render.json').write_text('{}', encoding='utf-8')
        self.assertEqual(self.w.live_render_map(rep), edl / 'quotient-rule.render.json')
        # a replacement plays now: its render map from media/edl once published, else from its job folder
        prev = '9f8e7d6c-1111-4222-8333-444455556666'
        over = rjob()
        over['replaces']['base']['overrideJobId'] = prev
        over['replaces']['base']['live']['src'] = f'https://media.stayonthetangent.ca/videos/{R_SLUG}-{prev[:8]}-720p.mp4'
        rep = worker.check_job(over, need_upload=True)['replaces']
        self.assertIsNone(self.w.live_render_map(rep))
        kept = self.w.job_dir(prev) / 'edl' / f'{R_SLUG}-{prev[:8]}.render.json'
        kept.parent.mkdir(parents=True)
        kept.write_text('{}', encoding='utf-8')
        self.assertEqual(self.w.live_render_map(rep), kept)
        (edl / f'{R_SLUG}-{prev[:8]}.render.json').write_text('{}', encoding='utf-8')
        self.assertEqual(self.w.live_render_map(rep), edl / f'{R_SLUG}-{prev[:8]}.render.json')

    def test_a_raw_recording_is_cut_with_the_media_id(self) -> None:
        self.run_job(rjob(mode='raw'))
        self.assertEqual(self.stub.last()['status'], 'ready_for_review', self.stub.last())
        autocut = next(c for c in self.w.calls if c[0] == sys.executable and c[1].endswith('autocut.py'))
        self.assertEqual(autocut[autocut.index('--id') + 1], VID)
        self.assertIn('autocut', self.stub.steps())
        self.assertIn('retime.json', self.stub.outputs)

    def test_keeping_the_captions_needs_a_video_of_the_same_length(self) -> None:
        # a finished video's length is known at the probe: it fails before anything is rendered
        self.run_job(rjob(captions='keep'))
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'probe'))
        self.assertIn("the new video is 176.4 s shorter, so the current captions can't be kept", last['message'])
        self.assertNotIn('render.py', self.w.scripts())
        # a raw recording's only after the render
        self.stub.statuses.clear()
        shutil.rmtree(self.w.job_dir(JOB_ID))
        self.run_job(rjob(mode='raw', captions='keep'))
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'retime'))
        self.assertIn('the new video is 90.1 s shorter', last['message'])
        # within a second it is fine
        self.stub.statuses.clear()
        shutil.rmtree(self.w.job_dir(JOB_ID))
        self.w.duration = self.w.render_duration = 189.5
        self.run_job(rjob(captions='keep'))
        self.assertEqual(self.stub.last()['status'], 'ready_for_review', self.stub.last())

    def test_a_replacement_that_no_longer_fits_the_lesson_fails_before_the_download(self) -> None:
        stale = rjob()
        stale['replaces']['base']['durationSec'] = 190.0
        self.run_job(stale)
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'check'))
        self.assertIn("the lesson file's video is 188.9 s", last['message'])
        self.assertFalse(any(r['path'].endswith('/raw') for r in self.stub.requests))

    def test_missing_current_captions_fail_the_retime(self) -> None:
        (self.repo / 'site' / 'media' / 'captions' / 'quotient-rule.vtt').unlink()
        self.run_job(rjob())
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'retime'))
        self.assertIn('/media/captions/quotient-rule.vtt are not in this repo', last['message'])


class ReplacePublishing(PublishingBase):
    def setUp(self) -> None:
        super().setUp()
        # as replace_repo(): an (empty) video-overrides index and the current captions, committed and on GitHub
        mvo.reindex(self.repo)
        (self.repo / 'site' / 'media' / 'captions' / 'quotient-rule.vtt').write_text(LIVE_VTT, encoding='utf-8')
        git(self.repo, 'add', '-A')
        git(self.repo, 'commit', '-q', '-m', 'overrides index')
        git(self.repo, 'push', '-q', 'origin', 'master:main')
        self.start = self.master()
        self.lesson = (self.repo / 'site/src/content/mcv4u/lessons/quotient-rule.ts').read_bytes()
        jd = self.w.job_dir(JOB_ID)
        (jd / 'edl' / f'{VID}.json').write_text(json.dumps({'id': VID, 'segments': []}), encoding='utf-8')
        (jd / 'edl' / f'{VID}.render.json').write_text(json.dumps({'id': VID, 'duration': 192.37}), encoding='utf-8')
        for ext, data in (('mp4', b'1080p'), ('jpg', b'\xff\xd8poster'), ('vtt', b'WEBVTT\n')):
            (jd / 'render' / f'{VID}.{ext}').write_bytes(data)
        (jd / 'web' / f'{VID}-720p.mp4').write_bytes(b'720p video')
        self.stub.override[('POST', f'/api/worker/jobs/{JOB_ID}/publish-video')] = \
            lambda req: Stub.json(200, {'ok': True, 'url': VID_URL})

    def rels(self, poster: bool = True, captions: bool = True) -> list[str]:
        return sorted(ml.rel(self.repo, p) for p in mvo.override_paths(self.repo, R_SLUG, VID, poster=poster, captions=captions).values())

    def assert_tree_untouched(self) -> None:
        super().assert_tree_untouched()
        self.assertEqual(mvo.index_source([]), (mvo.overrides_dir(self.repo) / 'index.ts').read_text(encoding='utf-8'))
        self.assertFalse((mvo.overrides_dir(self.repo) / f'{R_SLUG}.ts').exists())

    def test_replacement_dry_run_writes_only_the_override_paths(self) -> None:
        seen: dict[str, str] = {}

        def on_publish(args: list[str]) -> None:
            branch = args[-1]
            seen['files'] = git(self.repo, 'show', '--name-only', '--format=', branch)
            seen['override'] = git(self.repo, 'show', f'{branch}:site/src/content/mcv4u/lessons/video-overrides/{R_SLUG}.ts')
            seen['index'] = git(self.repo, 'show', f'{branch}:site/src/content/mcv4u/lessons/video-overrides/index.ts')

        self.w.on_publish = on_publish
        self.run_job(j=rjob('publishing'))
        last = self.stub.last()
        self.assertEqual(last['status'], 'published', last)
        self.assertEqual((last['result']['dryRun'], last['result']['lessonId'], last['result']['mediaUrl']), (True, R_LESSON, VID_URL))
        self.assertEqual(last['result']['url'], 'https://stayonthetangent.ca/course/calculus-and-vectors/derivatives/quotient-rule')
        self.assertEqual(sorted(seen['files'].split()), self.rels())
        self.assertIn(f'"src": "{VID_URL}"', seen['override'])
        self.assertIn(f"from './{R_SLUG}'", seen['index'])
        self.assert_tree_untouched()
        self.assertEqual((self.repo / 'site/src/content/mcv4u/lessons/quotient-rule.ts').read_bytes(), self.lesson)
        self.assertEqual(git(self.repo, 'branch', '--list', 'dry-run/*'), '')
        self.assertFalse(any(r['path'].endswith('/publish-video') for r in self.stub.requests))
        reindex = [c for c in self.w.calls if c[0] == sys.executable and '--reindex' in c]
        self.assertTrue(reindex and all(c[1].endswith('make_video_override.py') for c in reindex))

    def test_replacement_live_commits_the_override_and_publishes_the_media_id_video(self) -> None:
        w = self.live()
        self.run_job(w, rjob('publishing', posterT=42.5))
        last = self.stub.last()
        self.assertEqual(last['status'], 'published', last)
        self.assertEqual(last['result']['mediaUrl'], VID_URL)
        sha = self.master()
        self.assertEqual(git(self.repo, 'log', '-1', '--format=%s', sha).strip(), f'Replace the video of {R_LESSON} (admin job {JOB_ID})')
        self.assertEqual(sorted(git(self.repo, 'show', '--name-only', '--format=', sha).split()), self.rels())
        self.assertEqual(self.github_main(), sha)
        self.assertTrue(any(r['path'] == f'/api/worker/jobs/{JOB_ID}/publish-video' for r in self.stub.requests))
        # the poster is the frame at posterT, from the 1080p render
        [frame] = [c for c in w.calls if Path(c[0]).name.lower().startswith('ffmpeg')]
        self.assertEqual(frame[frame.index('-ss') + 1], '42.50')
        self.assertEqual(Path(frame[frame.index('-i') + 1]).name, f'{VID}.mp4')
        committed = subprocess.run(['git', 'cat-file', 'blob', f'{sha}:site/media/posters/{VID}.jpg'], cwd=self.repo,
                                   capture_output=True, check=True).stdout
        self.assertEqual(committed, b'\xff\xd8frame at 42.50')
        self.assertEqual((self.repo / 'site/src/content/mcv4u/lessons/quotient-rule.ts').read_bytes(), self.lesson)
        self.assertEqual(git(self.repo, 'status', '--porcelain', '--untracked-files=all'), '')

    def test_a_poster_frame_at_the_very_end_is_taken_just_inside_the_render(self) -> None:
        # the server allows a posterT up to the length rounded to 0.1 s; ffmpeg finds no frame at the end
        self.run_job(j=rjob('publishing', posterT=192.4))
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        [frame] = [c for c in self.w.calls if Path(c[0]).name.lower().startswith('ffmpeg')]
        self.assertEqual(frame[frame.index('-ss') + 1], '192.27')  # the render map's 192.37 s, less 0.1 s
        render_json = self.w.job_dir(JOB_ID) / 'edl' / f'{VID}.render.json'
        self.assertEqual(worker.poster_time(42.5, render_json), 42.5)
        self.assertEqual(worker.poster_time(-1.0, render_json), 0.0)
        self.assertEqual(worker.poster_time(500.0, self.root / 'missing.render.json'), 500.0)  # make_video_override refuses it

    def test_a_replacement_whose_site_build_gives_up_after_the_push_still_tells_the_server_it_is_live(self) -> None:
        w = self.live()
        w.pending_limit = 2
        w.publish_failures = 100
        self.stub.jobs.append(rjob('publishing'))
        self.assertEqual(w.loop(once=True), 1)  # try 1: kept
        self.assertEqual(w.loop(once=True), 0)  # try 2: given up
        last = self.stub.last()
        self.assertEqual((last['status'], last['step']), ('failed', 'publish-site'), last)
        self.assertIn('is on GitHub main but the site was not rebuilt', last['message'])
        sha = self.master()
        self.assertEqual(self.github_main(), sha)  # the override ships with the next site publish
        # the `pushed` step carried the commit, and nothing after it replaced that result
        [pushed] = [s for s in self.stub.statuses if s.get('step') == 'pushed']
        self.assertEqual(pushed['result'], {
            'stage': 'publishing', 'dryRun': False, 'pushed': True, 'lessonId': R_LESSON, 'commit': sha, 'mediaUrl': VID_URL,
            'url': 'https://stayonthetangent.ca/course/calculus-and-vectors/derivatives/quotient-rule'})
        after = self.stub.statuses[self.stub.statuses.index(pushed) + 1:]
        self.assertFalse(any('result' in s for s in after), after)

    def test_kept_poster_and_captions_are_not_written(self) -> None:
        self.run_job(j=rjob('publishing', poster='keep', captions='keep', posterT=10.0))
        self.assertEqual(self.stub.last()['status'], 'published', self.stub.last())
        self.assertFalse(any(Path(c[0]).name.lower().startswith('ffmpeg') for c in self.w.calls))
        call = next(c for c in self.w.calls if c[0] == sys.executable and c[1].endswith('make_video_override.py') and '--job' in c)
        self.assertNotIn('--poster', call)
        self.assertNotIn('--captions', call)
        self.assert_tree_untouched()

    def test_a_stray_override_blocks_publishing(self) -> None:
        stray = mvo.overrides_dir(self.repo) / 'power-rule.ts'
        stray.write_text('// tangent-video-override {"jobId":"x","lessonId":"mcv4u.u2.power-rule"}\n', encoding='utf-8')
        for j in (rjob('publishing'), job('publishing')):
            with self.subTest(job=j['slug']):
                self.stub.statuses.clear()
                self.run_job(j=j)
                last = self.stub.last()
                self.assertEqual((last['status'], last['step']), ('failed', 'git-check'))
                self.assertIn('lessons/video-overrides/power-rule.ts', last['message'])
        self.assertEqual(self.master(), self.start)


if __name__ == '__main__':
    unittest.main()
