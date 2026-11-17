"""Tests for media/pipeline/make_video_override.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_make_video_override.py
Each test works in a temporary copy of the parts of the repo it reads (course.ts and the hand-built
lessons, see test_make_lesson.fake_repo), never in the real tree.
"""

from __future__ import annotations

import copy
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
REPO = PIPELINE.parent.parent
sys.path.insert(0, str(PIPELINE))
sys.path.insert(0, str(HERE))
import make_lesson as ml  # noqa: E402
import make_video_override as mvo  # noqa: E402
from test_make_lesson import JOB as NEW_LESSON_JOB, fake_repo as lesson_repo, job_files as lesson_files  # noqa: E402

SCRIPT = PIPELINE / 'make_video_override.py'
JOB_ID = '3f2a9c1b-1111-4222-8333-444455556666'
SLUG = 'quotient-rule'
MEDIA_ID = f'{SLUG}-3f2a9c1b'
LESSON_ID = 'mcv4u.u2.quotient-rule'
LESSON_FILE = Path('site') / 'src' / 'content' / 'mcv4u' / 'lessons' / 'quotient-rule.ts'
FILE_VIDEO = mvo.lesson_video(REPO, LESSON_ID, SLUG)  # 188.9 s, 7 chapters, the notes follow them
NEW_CHAPTERS = [{'t': c['t'] + 2 if c['t'] else 0, 'title': c['title']} for c in FILE_VIDEO['chapters']]
NEW_DURATION = 192.37  # the render map's; the override says 192.4


def job(**over: Any) -> dict[str, Any]:
    """The quotient rule's video replaced: a finished video 3.5 s longer, its chapters 2 s later."""
    j = {
        'id': JOB_ID, 'unitId': 'mcv4u.u1', 'slug': SLUG, 'title': 'The Quotient Rule', 'summary': 'Differentiate a quotient.',
        'status': 'publishing', 'createdAt': 1_800_000_000_000,
        'replaces': {
            'lessonId': LESSON_ID, 'mode': 'final', 'captions': 'new', 'poster': 'new', 'mediaId': MEDIA_ID,
            'base': {
                'overrideJobId': None, 'durationSec': 188.9, 'srcSd': '/media/videos/quotient-rule-720p.mp4',
                'live': {'src': '/media/videos/quotient-rule.mp4', 'poster': '/media/posters/quotient-rule.jpg',
                         'captions': '/media/captions/quotient-rule.vtt', 'durationSec': 188.9, 'callouts': []},
                'chapters': [{'t': c['t'], 'title': c['title']} for c in FILE_VIDEO['chapters']],
                'chaptersLocked': True,
                'moments': [{'kind': 'notes', 'key': 'notes:qr-ex-example', 'label': 'Example', 'base': 7.8, 'live': 7.8}],
            },
        },
        'extras': {
            'chapters': NEW_CHAPTERS,
            'callouts': [{'t': 0.3, 'until': 7.7, 'kind': 'title', 'text': 'Derivatives Using the Quotient Rule'},
                         {'t': 25.4, 'until': 32.6, 'kind': 'key-step', 'text': "Product rule: $(fg)' = f'g + fg'$\n\nQuotient rule: next"}],
            'moments': [[7.8, 9.8], [30.9, None], [100.25, 103.5]],
            'posterT': None,
        },
    }
    for key, value in over.items():
        if key in ('replaces', 'base', 'extras'):
            target = j['replaces'] if key == 'replaces' else j['replaces']['base'] if key == 'base' else j['extras']
            target.update(value)
        else:
            j[key] = value
    return j


def other_job(job_id: str, created: int, **over: Any) -> dict[str, Any]:
    return job(id=job_id, createdAt=created, replaces={'mediaId': f'{SLUG}-{job_id[:8]}', **over.pop('replaces', {})}, **over)


def fake_repo(root: Path) -> Path:
    lesson_repo(root)
    mvo.reindex(root)
    return root


def job_files(folder: Path, media_id: str, duration: float = NEW_DURATION) -> dict[str, Path]:
    folder.mkdir(parents=True, exist_ok=True)
    edl = folder / f'{media_id}.json'
    edl.write_text(json.dumps({'id': media_id, 'title': 'x', 'segments': [{'clip': 'c', 'in': 0, 'out': duration}], 'marks': [],
                               'poster_t': 20}), encoding='utf-8')
    edl.with_suffix('.render.json').write_text(json.dumps({'id': media_id, 'duration': duration, 'segments': []}), encoding='utf-8')
    poster, vtt = folder / f'{media_id}.jpg', folder / f'{media_id}.vtt'
    poster.write_bytes(b'\xff\xd8 poster ' + media_id.encode())
    vtt.write_text('WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nhi\n', encoding='utf-8')
    return {'edl': edl, 'poster': poster, 'captions': vtt}


def override_of(path: Path) -> dict[str, Any]:
    """The JSON object after `export const override: VideoOverride = `."""
    return json.loads(path.read_text(encoding='utf-8').split('export const override: VideoOverride = ', 1)[1])


class MakeOverride(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.repo = fake_repo(Path(self.tmp.name) / 'repo')
        self.jobdir = Path(self.tmp.name) / 'job'
        self.lesson_bytes = (self.repo / LESSON_FILE).read_bytes()

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def make(self, j: dict[str, Any] | None = None, **kw: Any) -> dict[str, Any]:
        j = j or job()
        files = job_files(self.jobdir / j['id'], j['replaces']['mediaId'], kw.pop('duration', NEW_DURATION))
        r = j['replaces']
        if r['poster'] == 'keep':
            files.pop('poster')
        if r['captions'] == 'keep':
            files.pop('captions')
        return mvo.make(self.repo, j, **{**files, **kw})

    def overrides(self) -> list[str]:
        return sorted(p.name for p in mvo.overrides_dir(self.repo).glob('*.ts'))

    def test_writes_the_override_the_index_and_the_media(self) -> None:
        s = self.make()
        paths = mvo.override_paths(self.repo, SLUG, MEDIA_ID)
        self.assertEqual(sorted(s['written']), sorted(ml.rel(self.repo, p) for p in paths.values()))
        self.assertEqual(sorted(s['paths']), sorted(s['written']))
        url = f'https://media.stayonthetangent.ca/videos/{MEDIA_ID}-720p.mp4'
        self.assertEqual({k: s[k] for k in ('jobId', 'lessonId', 'slug', 'mediaId', 'mediaUrl', 'durationSec', 'url')}, {
            'jobId': JOB_ID, 'lessonId': LESSON_ID, 'slug': SLUG, 'mediaId': MEDIA_ID, 'mediaUrl': url, 'durationSec': 192.4,
            # the quotient rule sits in Unit 1 although its id says u2: the job's unitId builds the address
            'url': 'https://stayonthetangent.ca/course/calculus-and-vectors/derivatives/quotient-rule',
        })
        source = paths['override'].read_text(encoding='utf-8')
        self.assertTrue(source.startswith(f'// Generated from admin job {JOB_ID}, do not edit.'))
        self.assertIn('\n// tangent-video-override {"jobId":"', source)
        self.assertEqual(mvo.header_of(paths['override']), {
            'jobId': JOB_ID, 'createdAt': 1_800_000_000_000, 'lessonId': LESSON_ID, 'mediaId': MEDIA_ID, 'overrideJobId': None,
            'replacesSrcSd': '/media/videos/quotient-rule-720p.mp4'})
        self.assertIn("import type { VideoOverride } from '../../../videoOverride'", source)
        o = override_of(paths['override'])
        self.assertEqual(list(o), ['lessonId', 'jobId', 'createdAt', 'mediaId', 'base', 'video', 'anchors', 'moments'])
        self.assertEqual(o['base'], {'overrideJobId': None, 'durationSec': 188.9, 'srcSd': '/media/videos/quotient-rule-720p.mp4'})
        self.assertEqual(o['video'], {
            'src': url, 'srcSd': url, 'poster': f'/media/posters/{MEDIA_ID}.jpg', 'captions': f'/media/captions/{MEDIA_ID}.vtt',
            'durationSec': 192.4, 'chapters': NEW_CHAPTERS,
            'callouts': [{'t': 0.3, 'until': 7.7, 'kind': 'title', 'text': 'Derivatives Using the Quotient Rule'},
                         {'t': 25.4, 'until': 32.6, 'kind': 'key-step', 'text': "Product rule: $(fg)' = f'g + fg'$\n\nQuotient rule: next"}],
        })
        # chapter starts as anchors (the notes follow the chapters), then the two ends
        file_t = [c['t'] for c in FILE_VIDEO['chapters']]
        self.assertEqual(o['anchors'], [[0, 0], *[[t, t + 2] for t in file_t[1:]], [188.9, 192.4]])
        self.assertEqual(o['moments'], [[7.8, 9.8], [30.9, None], [100.25, 103.5]])
        index = paths['index'].read_text(encoding='utf-8')
        self.assertIn(f"import {{ override as override1 }} from './{SLUG}'", index)
        self.assertIn('export const videoOverrides: VideoOverride[] = [override1]', index)
        self.assertEqual(paths['poster'].read_bytes(), (self.jobdir / JOB_ID / f'{MEDIA_ID}.jpg').read_bytes())
        self.assertTrue(paths['edl'].exists() and paths['render'].exists())
        # the hand-built lesson is never touched, and nothing is named by the slug alone
        self.assertEqual((self.repo / LESSON_FILE).read_bytes(), self.lesson_bytes)
        self.assertFalse((self.repo / 'site/media/posters/quotient-rule.jpg').exists())
        self.assertFalse((self.repo / 'media/edl/quotient-rule.json').exists())

    def test_a_second_run_changes_nothing(self) -> None:
        self.make()
        again = self.make()
        self.assertEqual(again['written'], [])
        self.assertEqual(len(again['paths']), 6)
        self.assertEqual((self.repo / LESSON_FILE).read_bytes(), self.lesson_bytes)

    def test_the_empty_index_is_the_committed_one(self) -> None:
        on_disk = (mvo.overrides_dir(REPO) / 'index.ts').read_text(encoding='utf-8')
        entries = sorted(mvo.current_overrides(REPO), key=lambda e: (e[1].get('createdAt') or 0, e[0].stem))
        self.assertEqual(on_disk, mvo.index_source([f.stem for f, _ in entries]))
        self.assertEqual(mvo.index_source([]), (self.repo / mvo.overrides_dir(self.repo) / 'index.ts').read_text(encoding='utf-8'))

    def test_keeping_the_poster_and_captions_writes_neither(self) -> None:
        s = self.make(job(replaces={'poster': 'keep', 'captions': 'keep'}))
        self.assertEqual(len(s['paths']), 4)
        self.assertFalse(any(p.endswith(('.jpg', '.vtt')) for p in s['paths']))
        video = override_of(mvo.overrides_dir(self.repo) / f'{SLUG}.ts')['video']
        self.assertEqual((video['poster'], video['captions']), ('/media/posters/quotient-rule.jpg', '/media/captions/quotient-rule.vtt'))
        self.assertEqual(mvo.job_paths(self.repo, mvo.validate_job(job(replaces={'poster': 'keep'}))).keys(),
                         {'override', 'index', 'captions', 'edl', 'render'})

    def test_untied_chapters_anchor_only_the_ends(self) -> None:
        j = job(base={'chaptersLocked': False}, extras={'chapters': [{'t': 0, 'title': 'Intro'}, {'t': 50, 'title': 'All of it'}]})
        self.make(j)
        o = override_of(mvo.overrides_dir(self.repo) / f'{SLUG}.ts')
        self.assertEqual(o['anchors'], [[0, 0], [188.9, 192.4]])
        self.assertEqual([c['title'] for c in o['video']['chapters']], ['Intro', 'All of it'])

    def test_a_newer_override_replaces_an_older_one(self) -> None:
        first = self.make()
        second_id = 'b0b0b0b0-1111-4222-8333-444455556666'
        second = other_job(second_id, 1_800_000_100_000, base={'overrideJobId': JOB_ID})
        s = self.make(second)
        self.assertEqual(self.overrides(), ['index.ts', f'{SLUG}.ts'])
        path = mvo.overrides_dir(self.repo) / f'{SLUG}.ts'
        self.assertEqual(mvo.header_of(path)['jobId'], second_id)
        self.assertEqual(override_of(path)['base']['overrideJobId'], JOB_ID)
        self.assertEqual(override_of(path)['mediaId'], 'quotient-rule-b0b0b0b0')
        self.assertEqual(mvo.index_source([SLUG]), (mvo.overrides_dir(self.repo) / 'index.ts').read_text(encoding='utf-8'))
        # the first video's files stay, for a rollback
        for p in first['paths']:
            if MEDIA_ID in p:
                self.assertTrue((self.repo / p).exists(), p)
        self.assertNotIn(ml.rel(self.repo, mvo.overrides_dir(self.repo) / 'index.ts'), s['written'])
        # a third one that starts from the first (a stale dashboard) is refused
        third = other_job('c0c0c0c0-1111-4222-8333-444455556666', 1_800_000_200_000, base={'overrideJobId': JOB_ID})
        self.refused(third, f'plays the video of admin job {second_id}', f'started from the video of admin job {JOB_ID}')

    def test_reindex_lists_overrides_oldest_job_first(self) -> None:
        power = mvo.lesson_video(REPO, 'mcv4u.u2.power-rule', 'power-rule')
        pj_id = 'a1a1a1a1-1111-4222-8333-444455556666'
        pj = job(id=pj_id, slug='power-rule', createdAt=1_700_000_000_000,
                 replaces={'lessonId': 'mcv4u.u2.power-rule', 'mediaId': f'power-rule-{pj_id[:8]}'},
                 base={'durationSec': power['durationSec'], 'srcSd': power['srcSd'], 'chaptersLocked': False, 'chapters': []},
                 extras={'chapters': [], 'callouts': [], 'moments': []})
        self.make()
        self.make(pj)
        index = (mvo.overrides_dir(self.repo) / 'index.ts').read_text(encoding='utf-8')
        self.assertLess(index.index("from './power-rule'"), index.index("from './quotient-rule'"))
        self.assertIn('export const videoOverrides: VideoOverride[] = [override1, override2]', index)
        (mvo.overrides_dir(self.repo) / 'index.ts').write_text('// stale\n', encoding='utf-8')
        self.assertTrue(mvo.reindex(self.repo))
        self.assertEqual((mvo.overrides_dir(self.repo) / 'index.ts').read_text(encoding='utf-8'), index)

    def test_a_generated_lesson_can_be_replaced(self) -> None:
        ml.make(self.repo, NEW_LESSON_JOB, **lesson_files(self.jobdir / 'gen', NEW_LESSON_JOB['slug']))
        slug = NEW_LESSON_JOB['slug']
        gen_file = ml.generated_dir(self.repo) / f'{slug}.ts'
        before = gen_file.read_bytes()
        jid = 'd1d1d1d1-1111-4222-8333-444455556666'
        gj = job(id=jid, slug=slug, unitId='mcv4u.u1', replaces={'lessonId': f'mcv4u.u1.{slug}', 'mediaId': f'{slug}-{jid[:8]}'},
                 base={'durationSec': 312.5, 'srcSd': f'https://media.stayonthetangent.ca/videos/{slug}-720p.mp4',
                       'chapters': [{'t': 0, 'title': 'Intro'}, {'t': 30, 'title': 'Example 1'}]},
                 extras={'chapters': [{'t': 0, 'title': 'Intro'}, {'t': 31, 'title': 'Example 1'}], 'callouts': [], 'moments': []})
        s = self.make(gj)
        self.assertEqual(s['lessonId'], f'mcv4u.u1.{slug}')
        self.assertEqual(override_of(mvo.overrides_dir(self.repo) / f'{slug}.ts')['anchors'], [[0, 0], [30, 31], [312.5, 192.4]])
        self.assertEqual(gen_file.read_bytes(), before)

    # -------------------------------------------------------------- refusals

    def refused(self, j: dict[str, Any], *needles: str, **kw: Any) -> None:
        before = {p: p.read_bytes() for p in mvo.overrides_dir(self.repo).glob('*.ts')}
        with self.assertRaises(ml.Refused) as ctx:
            self.make(j, **kw)
        for n in needles:
            self.assertIn(n, str(ctx.exception))
        self.assertEqual({p: p.read_bytes() for p in mvo.overrides_dir(self.repo).glob('*.ts')}, before)  # nothing written
        self.assertEqual((self.repo / LESSON_FILE).read_bytes(), self.lesson_bytes)

    def test_refuses_a_lesson_that_is_not_hand_built_or_generated(self) -> None:
        jid = 'e1e1e1e1-1111-4222-8333-444455556666'
        self.refused(job(id=jid, slug='limit-laws', replaces={'lessonId': 'mcv4u.u1.limit-laws', 'mediaId': f'limit-laws-{jid[:8]}'}),
                     'mcv4u.u1.limit-laws is not a hand-built or generated lesson')

    def test_refuses_another_slug(self) -> None:
        self.refused(job(slug='quotient-rules', replaces={'mediaId': f'quotient-rules-{JOB_ID[:8]}'}),
                     "slug is 'quotient-rule', not 'quotient-rules'")

    def test_refuses_a_lesson_file_that_changed_since(self) -> None:
        self.refused(job(base={'durationSec': 190.0}), "the lesson file's video is 188.9 s, not the 190 s")
        self.refused(job(base={'srcSd': '/media/videos/quotient-rule-old-720p.mp4'}), 'the lesson file plays /media/videos/quotient-rule-720p.mp4')

    def test_refuses_when_the_live_override_is_not_where_it_started(self) -> None:
        self.refused(job(base={'overrideJobId': 'aaaa0000-1111-4222-8333-444455556666'}),
                     "plays the lesson file's own video", 'started from the video of admin job aaaa0000')

    def test_refuses_a_media_file_with_other_bytes(self) -> None:
        poster = self.repo / 'site' / 'media' / 'posters' / f'{MEDIA_ID}.jpg'
        poster.write_bytes(b'someone else')
        self.refused(job(), f'site/media/posters/{MEDIA_ID}.jpg already exists with other bytes')
        self.assertEqual(poster.read_bytes(), b'someone else')

    def test_refuses_a_render_map_for_another_video(self) -> None:
        files = job_files(self.jobdir / 'x', MEDIA_ID)
        files['edl'].with_suffix('.render.json').write_text(json.dumps({'id': SLUG, 'duration': 10}), encoding='utf-8')
        with self.assertRaises(ml.Refused) as ctx:
            mvo.make(self.repo, job(), **files)
        self.assertIn(f"not '{MEDIA_ID}'", str(ctx.exception))
        self.assertEqual(self.overrides(), ['index.ts'])

    def test_refuses_bad_moments_chapters_and_ids(self) -> None:
        self.refused(job(extras={'moments': [[30.9, None], [7.8, 9.8]]}), 'not sorted')
        self.refused(job(extras={'moments': [[7.8, 9.8], [7.8, 9.9]]}), 'not sorted')
        self.refused(job(extras={'moments': [[200.0, 9.8]]}), "outside the lesson file's 188.9 s video")
        self.refused(job(extras={'moments': [[7.8, 400.0]]}), 'outside the new 192.4 s video')
        renamed = copy.deepcopy(NEW_CHAPTERS)
        renamed[2]['title'] = 'Something else'
        self.refused(job(extras={'chapters': renamed}), 'same 7 chapter titles')
        self.refused(job(extras={'chapters': NEW_CHAPTERS[:-1]}), 'same 7 chapter titles')
        for bad, needle in (({'replaces': {'mediaId': SLUG}}, 'mediaId must be'), ({'replaces': {'lessonId': 'power-rule'}}, 'lessonId'),
                            ({'replaces': {'mode': 'auto'}}, 'mode'), ({'replaces': {'captions': None}}, 'captions'),
                            ({'base': {'overrideJobId': '../x'}}, 'overrideJobId')):
            with self.subTest(bad=bad), self.assertRaises(ml.Refused) as ctx:
                mvo.validate_job(job(**bad))
            self.assertIn(needle, str(ctx.exception))
        with self.assertRaises(ml.Refused):
            mvo.validate_job({**job(), 'replaces': None})

    def test_the_worker_check_before_processing(self) -> None:
        # nothing is copied yet: any file with the media id's name is in the way, unless it is this job's own
        self.assertEqual(mvo.conflicts(self.repo, mvo.validate_job(job())), [])
        (self.repo / 'media' / 'edl' / f'{MEDIA_ID}.json').write_text('{}', encoding='utf-8')
        self.assertEqual(mvo.conflicts(self.repo, mvo.validate_job(job())), [f'media/edl/{MEDIA_ID}.json already exists with other bytes'])
        (self.repo / 'media' / 'edl' / f'{MEDIA_ID}.json').unlink()
        self.make()
        self.assertEqual(mvo.conflicts(self.repo, mvo.validate_job(job())), [])  # a re-run of the same job


class Cli(unittest.TestCase):
    def run_cli(self, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True,
                              env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}, encoding='utf-8')

    def test_check_make_and_exit_codes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = fake_repo(Path(tmp) / 'repo')
            files = job_files(Path(tmp) / 'job', MEDIA_ID)
            path = Path(tmp) / 'job.json'
            path.write_text(json.dumps(job()), encoding='utf-8')
            self.assertEqual(self.run_cli('--repo', str(repo), '--check', '--job', str(path)).returncode, 0)
            summary = Path(tmp) / 'summary.json'
            done = self.run_cli('--repo', str(repo), '--job', str(path), '--edl', str(files['edl']), '--poster', str(files['poster']),
                                '--captions', str(files['captions']), '--summary', str(summary))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertEqual(json.loads(summary.read_text(encoding='utf-8'))['mediaId'], MEDIA_ID)
            stale = Path(tmp) / 'stale.json'
            stale.write_text(json.dumps(job(base={'durationSec': 100.0})), encoding='utf-8')
            check = self.run_cli('--repo', str(repo), '--check', '--job', str(stale))
            self.assertEqual(check.returncode, 1)
            self.assertIn('BLOCKED', check.stdout)
            no_poster = self.run_cli('--repo', str(repo), '--job', str(path), '--edl', str(files['edl']))
            self.assertEqual(no_poster.returncode, 2)
            self.assertIn('--poster', no_poster.stderr)
            reindex = self.run_cli('--repo', str(repo), '--reindex')
            self.assertEqual(reindex.returncode, 0)
            self.assertIn('unchanged', reindex.stdout)


if __name__ == '__main__':
    unittest.main()
