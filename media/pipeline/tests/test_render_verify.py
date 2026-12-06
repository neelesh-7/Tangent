"""Tests for the render.py and verify_cuts.py changes (stdlib unittest). Nothing is rendered: ffmpeg
and Whisper are replaced by fakes.

Run from the repo root:  python media/pipeline/tests/test_render_verify.py
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
sys.path.insert(0, str(PIPELINE))
import render  # noqa: E402
import verify_cuts  # noqa: E402

WORDS = [{'start': 1.0, 'end': 1.4, 'word': ' first', 'p': 0.9}, {'start': 1.5, 'end': 1.9, 'word': ' second', 'p': 0.9},
         {'start': 5.0, 'end': 5.4, 'word': ' third', 'p': 0.9}]


def fake_work(root: Path, clip: str = 'clip') -> Path:
    d = root / clip
    d.mkdir(parents=True)
    (d / 'probe.json').write_text(json.dumps({'file': str(root / 'raw.mov'), 'duration': 8.0}), encoding='utf-8')
    (d / 'transcript.json').write_text(json.dumps({'duration': 8.0, 'segments': [{'start': 1, 'end': 5.4, 'text': 'x', 'words': WORDS}]}),
                                       encoding='utf-8')
    return root


def write_edl(path: Path, segments: list[dict], vid: str = 'test-video') -> Path:
    path.write_text(json.dumps({'id': vid, 'title': 'T', 'segments': segments, 'marks': [], 'poster_t': 2.0}), encoding='utf-8')
    return path


class FakeRun:
    """Stands in for subprocess.run inside render.py: records commands, answers ffprobe."""

    def __init__(self) -> None:
        self.calls: list[list[str]] = []

    def __call__(self, cmd: list[str], **kw):
        self.calls.append(cmd)
        if cmd[0] == 'ffmpeg' and '-f' in cmd and cmd[cmd.index('-f') + 1] == 'null':
            raise AssertionError('the NVENC probe must not run here')
        if cmd[0] == 'ffprobe':
            return subprocess.CompletedProcess(cmd, 0, stdout='4.5\n', stderr='')
        Path(cmd[-1]).write_bytes(b'video')  # the output file
        return subprocess.CompletedProcess(cmd, 0, stdout='', stderr='')


class Render(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.work = fake_work(self.root / 'work')
        self.out = self.root / 'out'
        self.edl = write_edl(self.root / 'test-video.json', [{'clip': 'clip', 'in': 0.8, 'out': 2.2}, {'clip': 'clip', 'in': 2.2, 'out': 4.8, 'speed': 2},
                                                              {'clip': 'clip', 'in': 4.8, 'out': 5.7}])
        self.patches = [mock.patch.object(render, 'WORK', self.work)]
        for p in self.patches:
            p.start()

    def tearDown(self) -> None:
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def test_video_args_per_encoder(self) -> None:
        for encoder in render.ENCODERS:
            for preview in (True, False):
                args = render.video_args(encoder, preview)
                self.assertEqual(args[:2], ['-c:v', encoder])
        self.assertIn('-crf', render.video_args('libx264', False))
        self.assertIn('-cq', render.video_args('h264_nvenc', False))
        cmd = render.build_cmd(json.loads(self.edl.read_text()), self.out / 'x.mp4', False, 'libx264')
        self.assertEqual(cmd[cmd.index('-c:v') + 1], 'libx264')
        self.assertIn('atempo=2.0000', ' '.join(cmd))  # the sped-up segment

    def test_out_dir_gets_video_poster_captions_and_the_render_map_names_the_encoder(self) -> None:
        run = FakeRun()
        with mock.patch.object(render.subprocess, 'run', run):
            render.main([str(self.edl), '--out-dir', str(self.out), '--encoder', 'libx264'])
        self.assertTrue((self.out / 'test-video.mp4').exists())
        self.assertTrue((self.out / 'test-video.jpg').exists())
        vtt = (self.out / 'test-video.vtt').read_text(encoding='utf-8')
        self.assertTrue(vtt.startswith('WEBVTT'))
        self.assertIn('third', vtt)
        rmap = json.loads(self.edl.with_suffix('.render.json').read_text())
        self.assertEqual(rmap['encoder'], 'libx264')
        self.assertEqual(rmap['output'], str((self.out / 'test-video.mp4').resolve()))
        self.assertEqual(rmap['duration'], 4.5)
        self.assertEqual([s['final_end'] for s in rmap['segments']], [1.4, 2.7, 3.6])
        ffmpeg = run.calls[0]
        self.assertEqual(ffmpeg[ffmpeg.index('-c:v') + 1], 'libx264')

    def test_falls_back_to_libx264_without_nvenc_unless_an_encoder_is_given(self) -> None:
        run = FakeRun()
        with mock.patch.object(render.subprocess, 'run', run), mock.patch.object(render, 'nvenc_works', return_value=False) as probe:
            render.main([str(self.edl), '--out-dir', str(self.out)])
        probe.assert_called_once()
        self.assertEqual(json.loads(self.edl.with_suffix('.render.json').read_text())['encoder'], 'libx264')
        run = FakeRun()
        with mock.patch.object(render.subprocess, 'run', run), mock.patch.object(render, 'nvenc_works', return_value=True):
            render.main([str(self.edl), '--out-dir', str(self.out), '--force'])
        self.assertEqual(json.loads(self.edl.with_suffix('.render.json').read_text())['encoder'], 'h264_nvenc')
        with mock.patch.object(render.subprocess, 'run', FakeRun()), mock.patch.object(render, 'nvenc_works') as probe:
            render.main([str(self.edl), '--out-dir', str(self.out), '--force', '--encoder', 'h264_nvenc'])
        probe.assert_not_called()

    def test_refuses_to_overwrite_without_force(self) -> None:
        for existing in ('test-video.mp4', 'test-video.vtt'):
            with self.subTest(existing=existing):
                self.out.mkdir(exist_ok=True)
                for f in self.out.iterdir():
                    f.unlink()
                (self.out / existing).write_text('hand-fixed', encoding='utf-8')
                run = mock.Mock(side_effect=AssertionError('nothing may run'))
                with mock.patch.object(render.subprocess, 'run', run), self.assertRaises(SystemExit) as ctx:
                    render.main([str(self.edl), '--out-dir', str(self.out), '--encoder', 'libx264'])
                self.assertIn('refusing to overwrite', str(ctx.exception))
                self.assertIn(existing, str(ctx.exception))
                self.assertEqual((self.out / existing).read_text(encoding='utf-8'), 'hand-fixed')

    def test_the_default_outputs_are_site_media(self) -> None:
        video, poster, vtt = render.outputs('quotient-rule', False, None)
        self.assertEqual(video, render.SITE_MEDIA / 'videos' / 'quotient-rule.mp4')
        self.assertEqual(poster, render.SITE_MEDIA / 'posters' / 'quotient-rule.jpg')
        self.assertEqual(vtt, render.SITE_MEDIA / 'captions' / 'quotient-rule.vtt')
        self.assertEqual(render.outputs('x', True, None)[1:], (None, None))
        if video.exists():  # a hand-built lesson's render on this laptop is protected
            run = mock.Mock(side_effect=AssertionError('nothing may run'))
            with mock.patch.object(render.subprocess, 'run', run), self.assertRaises(SystemExit):
                render.main([str(write_edl(self.root / 'quotient-rule.json', [{'clip': 'clip', 'in': 1, 'out': 2}], 'quotient-rule'))])


class VerifyCuts(unittest.TestCase):
    def test_the_model_is_loaded_by_transcribe_load(self) -> None:
        fake = types.ModuleType('transcribe')
        fake.load = mock.Mock(return_value='the model')
        with mock.patch.dict(sys.modules, {'transcribe': fake}):
            self.assertEqual(verify_cuts.load_model(), 'the model')
        fake.load.assert_called_once_with()

    def test_rendered_check_uses_load_model_and_writes_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work = fake_work(root / 'work')
            edl = write_edl(root / 'v.json', [{'clip': 'clip', 'in': 0.8, 'out': 2.2}, {'clip': 'clip', 'in': 4.7, 'out': 5.7}])
            edl.with_suffix('.render.json').write_text(json.dumps({'output': 'v.mp4', 'segments': [
                {'final_start': 0.0}, {'final_start': 1.4}]}), encoding='utf-8')
            heard = [types.SimpleNamespace(word=' first', start=0.2), types.SimpleNamespace(word=' second', start=0.7),
                     types.SimpleNamespace(word=' fourth', start=1.5)]
            model = mock.Mock()
            model.transcribe.return_value = ([types.SimpleNamespace(words=heard)], None)
            out = root / 'rendered.json'
            argv = ['verify_cuts.py', str(edl), '--rendered', '--json', str(out)]
            with mock.patch.object(verify_cuts, 'WORK', work), mock.patch.object(verify_cuts, 'load_model', return_value=model), \
                    mock.patch.object(sys, 'argv', argv):
                verify_cuts.main()
            data = json.loads(out.read_text(encoding='utf-8'))
            self.assertEqual(data['cuts'], 1)
            self.assertEqual(data['nearCut'], 1)
            self.assertEqual(data['differences'][0]['expected'], 'third')
            self.assertLess(data['ratio'], 1)
            self.assertEqual(data['words'], 3)
            self.assertNotIn('noSpeech', data)
            # the render is transcribed with the source's voice filter, so a tone or music isn't heard as words
            kwargs = model.transcribe.call_args.kwargs
            self.assertIs(kwargs['vad_filter'], True)
            self.assertEqual(kwargs['vad_parameters'], {'min_silence_duration_ms': 700})

    def test_the_voice_filter_is_transcribe_pys(self) -> None:
        # transcribe.py loads faster-whisper on import, so its call is read as text
        source = (PIPELINE / 'transcribe.py').read_text(encoding='utf-8')
        self.assertIn('vad_filter=True', source)
        self.assertIn(f"vad_parameters={json.dumps(verify_cuts.VAD['vad_parameters'])}", source)

    def test_an_edit_with_no_speech_is_not_compared(self) -> None:
        # a steady tone: the source transcript has no words (transcribe.py's filter), so autocut keeps
        # everything; Whisper without the filter made words up on the render, and the ratio was 0
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work = root / 'work'
            (work / 'clip').mkdir(parents=True)
            (work / 'clip' / 'transcript.json').write_text(json.dumps({'duration': 8.0, 'segments': []}), encoding='utf-8')
            edl = write_edl(root / 'v.json', [{'clip': 'clip', 'in': 0.0, 'out': 8.0}])
            edl.with_suffix('.render.json').write_text(json.dumps({'output': 'v.mp4', 'segments': [{'final_start': 0.0}]}), encoding='utf-8')
            model = mock.Mock()
            model.transcribe.return_value = ([types.SimpleNamespace(words=[types.SimpleNamespace(word=' thank', start=1.0)])], None)
            out = root / 'rendered.json'
            argv = ['verify_cuts.py', str(edl), '--rendered', '--json', str(out)]
            with mock.patch.object(verify_cuts, 'WORK', work), mock.patch.object(verify_cuts, 'load_model', return_value=model), \
                    mock.patch.object(sys, 'argv', argv):
                verify_cuts.main()
            data = json.loads(out.read_text(encoding='utf-8'))
            self.assertEqual(data, {'ratio': None, 'noSpeech': True, 'words': 0, 'nearCut': 0, 'cuts': 0, 'differences': []})
            model.transcribe.assert_not_called()

    def test_check_and_snap_write_json(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work = fake_work(root / 'work')
            edl = write_edl(root / 'v.json', [{'clip': 'clip', 'in': 1.2, 'out': 1.7}])  # both edges inside words
            with mock.patch.object(verify_cuts, 'WORK', work):
                with mock.patch.object(sys, 'argv', ['verify_cuts.py', str(edl), '--json', str(root / 'a.json')]):
                    verify_cuts.main()
                self.assertEqual(json.loads((root / 'a.json').read_text())['clipped'], 2)
                with mock.patch.object(sys, 'argv', ['verify_cuts.py', str(edl), '--snap', '--json', str(root / 'b.json')]):
                    verify_cuts.main()
                self.assertEqual(json.loads((root / 'b.json').read_text())['snapped'], 2)
                with mock.patch.object(sys, 'argv', ['verify_cuts.py', str(edl), '--json', str(root / 'c.json')]):
                    verify_cuts.main()
            self.assertEqual(json.loads((root / 'c.json').read_text()), {'segments': 1, 'boundaries': 2, 'clipped': 0, 'snapped': 0})
            seg = json.loads(edl.read_text())['segments'][0]
            self.assertLessEqual(seg['in'], 1.0)
            self.assertGreaterEqual(seg['out'], 1.9)


if __name__ == '__main__':
    unittest.main()
