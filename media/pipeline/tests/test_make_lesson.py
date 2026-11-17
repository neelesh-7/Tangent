"""Tests for media/pipeline/make_lesson.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_make_lesson.py
Each test works in a temporary copy of the parts of the repo make_lesson reads (course.ts and the
hand-built lessons), never in the real tree.
"""

from __future__ import annotations

import copy
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
REPO = PIPELINE.parent.parent
sys.path.insert(0, str(PIPELINE))
import make_lesson as ml  # noqa: E402

SCRIPT = PIPELINE / 'make_lesson.py'
CONTENT = Path('site') / 'src' / 'content' / 'mcv4u'
JOB = {
    'id': 'c0ffee00-1111-4222-8333-444455556666',
    'unitId': 'mcv4u.u1',
    'slug': 'equations-of-tangents',
    'title': 'Equations of Tangents',
    'summary': 'Find a tangent line in standard form.',
    'status': 'publishing',
    'createdAt': 1_700_000_000_000,
    'extras': {
        'chapters': [{'t': 30, 'title': 'Example 1'}, {'t': 0, 'title': 'Intro'}],
        'callouts': [{'t': 40, 'until': 45, 'kind': 'correction', 'text': "It's $2x$, not $x^2$."}],
    },
}


def fake_repo(root: Path) -> Path:
    """course.ts and the hand-built lesson files, copied; empty media folders; the generated index."""
    (root / CONTENT / 'lessons').mkdir(parents=True)
    shutil.copyfile(REPO / CONTENT / 'course.ts', root / CONTENT / 'course.ts')
    for f in (REPO / CONTENT / 'lessons').glob('*.ts'):
        shutil.copyfile(f, root / CONTENT / 'lessons' / f.name)
    for d in ('site/media/posters', 'site/media/captions', 'media/edl'):
        (root / d).mkdir(parents=True)
    ml.reindex(root)
    return root


def job_files(folder: Path, slug: str, duration: float = 312.46) -> dict[str, Path]:
    folder.mkdir(parents=True, exist_ok=True)
    edl = folder / f'{slug}.json'
    edl.write_text(json.dumps({'id': slug, 'title': 'x', 'segments': [], 'marks': [], 'poster_t': 1}), encoding='utf-8')
    edl.with_suffix('.render.json').write_text(json.dumps({'id': slug, 'duration': duration, 'segments': []}), encoding='utf-8')
    poster, vtt = folder / f'{slug}.jpg', folder / f'{slug}.vtt'
    poster.write_bytes(b'\xff\xd8 poster ' + slug.encode())
    vtt.write_text('WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nhi\n', encoding='utf-8')
    return {'edl': edl, 'poster': poster, 'captions': vtt}


def lesson_of(source: str) -> dict:
    """The JSON object after `export const lesson: Lesson = `."""
    return json.loads(source.split('export const lesson: Lesson = ', 1)[1])


class MakeLesson(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.repo = fake_repo(Path(self.tmp.name) / 'repo')
        self.jobdir = Path(self.tmp.name) / 'job'

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def make(self, job: dict | None = None, **kw) -> dict:
        job = job or JOB
        files = job_files(self.jobdir / job['slug'], job['slug'], kw.pop('duration', 312.46))
        return ml.make(self.repo, job, **files, **kw)

    def generated(self) -> list[str]:
        return sorted(p.name for p in ml.generated_dir(self.repo).glob('*.ts'))

    def test_writes_the_lesson_the_index_and_the_media(self) -> None:
        s = self.make()
        paths = ml.job_paths(self.repo, 'equations-of-tangents')
        self.assertEqual(sorted(s['written']), sorted(ml.rel(self.repo, p) for p in paths.values()))
        self.assertEqual(s['lessonId'], 'mcv4u.u1.equations-of-tangents')
        self.assertEqual(s['replaces'], 'mcv4u.u1.equations-of-tangents')
        self.assertEqual(s['url'], 'https://stayonthetangent.ca/course/calculus-and-vectors/derivatives/equations-of-tangents')
        self.assertEqual(s['mediaUrl'], 'https://media.stayonthetangent.ca/videos/equations-of-tangents-720p.mp4')
        source = paths['lesson'].read_text(encoding='utf-8')
        self.assertTrue(source.startswith(f"// Generated from admin job {JOB['id']}, do not edit."))
        self.assertEqual(ml.header_of(paths['lesson']), {'jobId': JOB['id'], 'createdAt': JOB['createdAt'], 'lessonId': s['lessonId']})
        self.assertIn("import type { Lesson } from '../../../types'", source)
        lesson = lesson_of(source)
        self.assertEqual(lesson, {
            'id': 'mcv4u.u1.equations-of-tangents',
            'slug': 'equations-of-tangents',
            'title': 'Equations of Tangents',
            'summary': 'Find a tangent line in standard form.',
            'status': 'ready',
            'video': {
                'src': s['mediaUrl'],
                'srcSd': s['mediaUrl'],
                'poster': '/media/posters/equations-of-tangents.jpg',
                'captions': '/media/captions/equations-of-tangents.vtt',
                'durationSec': 312.5,
                'chapters': [{'t': 0, 'title': 'Intro'}, {'t': 30, 'title': 'Example 1'}],
                'callouts': [{'t': 40, 'until': 45, 'kind': 'correction', 'text': "It's $2x$, not $x^2$."}],
            },
            'skills': [],
        })
        self.assertNotIn('practice', lesson)
        index = paths['index'].read_text(encoding='utf-8')
        self.assertIn("import { lesson as lesson1 } from './equations-of-tangents'", index)
        self.assertIn('export const generatedLessons: Lesson[] = [lesson1]', index)
        self.assertEqual(paths['poster'].read_bytes(), (self.jobdir / 'equations-of-tangents' / 'equations-of-tangents.jpg').read_bytes())
        self.assertTrue(paths['edl'].exists() and paths['render'].exists())

    def test_a_second_run_changes_nothing(self) -> None:
        self.make()
        self.assertEqual(self.make()['written'], [])

    def test_the_index_lists_lessons_oldest_job_first(self) -> None:
        self.make()
        older = {**JOB, 'id': 'aaaa0000-1111-4222-8333-444455556666', 'unitId': 'mcv4u.u4', 'slug': 'absolute-extrema',
                 'createdAt': JOB['createdAt'] - 1000, 'extras': {}}
        s = self.make(older)
        self.assertEqual(s['url'], 'https://stayonthetangent.ca/course/calculus-and-vectors/optimization/absolute-extrema')
        index = ml.generated_dir(self.repo).joinpath('index.ts').read_text(encoding='utf-8')
        self.assertLess(index.index("from './absolute-extrema'"), index.index("from './equations-of-tangents'"))
        new = {**JOB, 'id': 'bbbb0000-1111-4222-8333-444455556666', 'unitId': 'mcv4u.u4', 'slug': 'a-new-one', 'extras': {}}
        self.assertIsNone(self.make(new)['replaces'])  # added at the end of the unit

    def test_the_empty_index_is_the_committed_one(self) -> None:
        on_disk = (REPO / CONTENT / 'lessons' / 'generated' / 'index.ts').read_text(encoding='utf-8')
        lessons = sorted(ml.generated_lessons(REPO), key=lambda e: (e[1].get('createdAt') or 0, e[0].stem))
        self.assertEqual(on_disk, ml.index_source([f.stem for f, _ in lessons]))

    def refused(self, job: dict, *needles: str, **kw) -> None:
        before = self.generated()
        with self.assertRaises(ml.Refused) as ctx:
            self.make(job, **kw)
        for n in needles:
            self.assertIn(n, str(ctx.exception))
        self.assertEqual(self.generated(), before)  # nothing written

    def test_refuses_a_hand_built_lesson_id(self) -> None:
        # the power rule's id keeps unit 2 although it sits in unit 1
        self.refused({**JOB, 'unitId': 'mcv4u.u2', 'slug': 'power-rule'}, 'mcv4u.u2.power-rule is a hand-built lesson')

    def test_refuses_a_slug_that_another_lesson_uses(self) -> None:
        self.refused({**JOB, 'unitId': 'mcv4u.u3', 'slug': 'chain-rule'}, "already the hand-built lesson mcv4u.u1.chain-rule's")
        self.refused({**JOB, 'unitId': 'mcv4u.u3', 'slug': 'limit-laws'}, 'planned for mcv4u.u1.limit-laws')

    def test_refuses_a_unit_that_does_not_exist(self) -> None:
        self.refused({**JOB, 'unitId': 'mcv4u.u42'}, 'unit mcv4u.u42 is not in course.ts')

    def test_refuses_media_files_no_generated_lesson_owns(self) -> None:
        # a hand-built lesson's media id that is not a lesson slug (its EDL and poster are named this way)
        (self.repo / 'site/media/posters/related-rates-spheres.jpg').write_bytes(b'hand-made poster')
        (self.repo / 'media/edl/related-rates-spheres.json').write_text('{}', encoding='utf-8')
        self.refused({**JOB, 'unitId': 'mcv4u.u4', 'slug': 'related-rates-spheres'},
                     'site/media/posters/related-rates-spheres.jpg already exists', 'media/edl/related-rates-spheres.json')

    def test_another_jobs_lesson_needs_force(self) -> None:
        self.make()
        other = {**JOB, 'id': 'dddd0000-1111-4222-8333-444455556666'}
        self.refused(other, f"generated from admin job {JOB['id']}")
        s = self.make(other, force=True)
        self.assertEqual(ml.header_of(ml.job_paths(self.repo, JOB['slug'])['lesson'])['jobId'], other['id'])
        self.assertIn(ml.rel(self.repo, ml.job_paths(self.repo, JOB['slug'])['lesson']), s['written'])

    def test_bad_chapters_and_callouts_write_nothing(self) -> None:
        late = copy.deepcopy(JOB)
        late['extras']['chapters'].append({'t': 999, 'title': 'After the end'})
        self.refused(late, 'outside the')
        backwards = copy.deepcopy(JOB)
        backwards['extras']['callouts'] = [{'t': 50, 'until': 40, 'kind': 'correction', 'text': 'x'}]
        self.refused(backwards, 'must end after it starts')
        kind = copy.deepcopy(JOB)
        kind['extras']['callouts'] = [{'t': 5, 'until': 9, 'kind': 'title', 'text': 'x'}]
        self.refused(kind, 'kind must be one of correction, key-step')
        self.assertFalse(ml.job_paths(self.repo, JOB['slug'])['poster'].exists())

    def test_times_just_past_the_end_move_onto_it(self) -> None:
        # the dashboard checks times against the 720p preview, which can be a little longer than the render map says
        edge = copy.deepcopy(JOB)
        edge['extras'] = {'chapters': [{'t': 0, 'title': 'Intro'}, {'t': 312.9, 'title': 'Wrap-up'}],
                          'callouts': [{'t': 312.8, 'until': 315, 'kind': 'key-step', 'text': 'Done.'}]}
        self.make(edge)
        video = lesson_of(ml.job_paths(self.repo, JOB['slug'])['lesson'].read_text(encoding='utf-8'))['video']
        self.assertEqual(video['chapters'][-1], {'t': 312.46, 'title': 'Wrap-up'})
        self.assertEqual(video['callouts'], [{'t': 311.46, 'until': 312.46, 'kind': 'key-step', 'text': 'Done.'}])
        late = copy.deepcopy(JOB)
        late['extras']['chapters'] = [{'t': 313.6, 'title': 'Too late'}]
        self.refused(late, 'outside the')

    def test_bad_ids_and_text(self) -> None:
        for bad, needle in (({'slug': 'Not-OK'}, 'slug'), ({'slug': '../x'}, 'slug'), ({'id': '../../x'}, 'job id'),
                            ({'unitId': 'mcv4u.u1; rm'}, 'unitId'), ({'title': '   '}, 'title is empty'), ({'summary': 'x' * 700}, 'longer than')):
            with self.subTest(bad=bad), self.assertRaises(ml.Refused) as ctx:
                ml.validate_job({**JOB, **bad})
            self.assertIn(needle, str(ctx.exception))

    def test_a_render_map_for_another_video_is_refused(self) -> None:
        files = job_files(self.jobdir / 'x', JOB['slug'])
        files['edl'].with_suffix('.render.json').write_text(json.dumps({'id': 'power-rule', 'duration': 10}), encoding='utf-8')
        with self.assertRaises(ml.Refused):
            ml.make(self.repo, JOB, **files)

    def test_text_is_emitted_with_json_dumps(self) -> None:
        tricky = {**JOB, 'title': 'f′(x) = "2x" \\ done', 'summary': "It's <b>fine</b> really"}
        self.make(tricky)
        source = ml.job_paths(self.repo, JOB['slug'])['lesson'].read_text(encoding='utf-8')
        self.assertNotIn(' ', source)
        lesson = lesson_of(source)
        self.assertEqual(lesson['title'], 'f′(x) = "2x" \\ done')
        self.assertEqual(lesson['summary'], "It's <b>fine</b> really")  # whitespace runs become one space


class Cli(unittest.TestCase):
    def run_cli(self, *args: str) -> subprocess.CompletedProcess:
        return subprocess.run([sys.executable, str(SCRIPT), *args], capture_output=True, text=True,
                              env={**os.environ, 'PYTHONIOENCODING': 'utf-8'}, encoding='utf-8')

    def test_check_make_and_exit_codes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            repo = fake_repo(Path(tmp) / 'repo')
            files = job_files(Path(tmp) / 'job', JOB['slug'])
            job = Path(tmp) / 'job.json'
            job.write_text(json.dumps(JOB), encoding='utf-8')
            self.assertEqual(self.run_cli('--repo', str(repo), '--check', '--job', str(job)).returncode, 0)
            summary = Path(tmp) / 'summary.json'
            done = self.run_cli('--repo', str(repo), '--job', str(job), '--edl', str(files['edl']), '--poster', str(files['poster']),
                                '--captions', str(files['captions']), '--summary', str(summary))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertEqual(json.loads(summary.read_text(encoding='utf-8'))['lessonId'], 'mcv4u.u1.equations-of-tangents')
            bad = Path(tmp) / 'bad.json'
            bad.write_text(json.dumps({**JOB, 'unitId': 'mcv4u.u2', 'slug': 'power-rule'}), encoding='utf-8')
            check = self.run_cli('--repo', str(repo), '--check', '--job', str(bad))
            self.assertEqual(check.returncode, 1)
            self.assertIn('BLOCKED', check.stdout)
            self.assertEqual(self.run_cli('--repo', str(repo), '--job', str(Path(tmp) / 'missing.json')).returncode, 2)
            reindex = self.run_cli('--repo', str(repo), '--reindex')
            self.assertEqual(reindex.returncode, 0)
            self.assertIn('unchanged', reindex.stdout)


if __name__ == '__main__':
    unittest.main()
