"""Tests for media/pipeline/check_answers.py (stdlib unittest).

Run from the repo root:  python media/pipeline/tests/test_check_answers.py
Fixtures (tests/fixtures/):
  problems_sample.json         11 rows exported by site/scripts/export-problems.ts (one per meta convention)
  problems_extra.json          3 more exported rows: root-derivative (c = 2), b-to-the-x and log-b error analysis
  analysis_newbatch3_wrong.json  newbatch3_274MB's example with the board's wrong P'(x) as the final answer
  job_right.json / job_wrong.json  --job files; job_wrong has one hand-made wrong pair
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

import sympy as sp

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
REPO = PIPELINE.parent.parent
FIXTURES = HERE / 'fixtures'
SCRIPT = PIPELINE / 'check_answers.py'

sys.path.insert(0, str(PIPELINE))
import check_answers as ca  # noqa: E402


def run_cli(*args: str) -> tuple[int, str, dict]:
    with tempfile.TemporaryDirectory() as tmp:
        report = Path(tmp) / 'report.json'
        proc = subprocess.run(
            [sys.executable, str(SCRIPT), *args, '--report', str(report), '--quiet'],
            capture_output=True,
            text=True,
            encoding='utf-8',
            env={**os.environ, 'PYTHONIOENCODING': 'utf-8'},
            timeout=600,
        )
        data = json.loads(report.read_text(encoding='utf-8')) if report.exists() else {}
    return proc.returncode, proc.stdout + proc.stderr, data


def run_cli_on(mode: str, content: str | bytes | None) -> tuple[int, str, dict]:
    """Run one mode on a temporary input file (None: a file that doesn't exist)."""
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'input.json'
        if isinstance(content, bytes):
            path.write_bytes(content)
        elif content is not None:
            path.write_text(content, encoding='utf-8')
        return run_cli(f'--{mode}', str(path))


def analysis_file(*cases: tuple[str, str]) -> str:
    return json.dumps({'examples': [{'title': f'case {i}', 'problem_latex': p, 'final_answer_latex': a} for i, (p, a) in enumerate(cases)]})


def board(problem: str, answer: str) -> list[str]:
    """The status of each statement of a board answer."""
    defs, _ = ca.definitions(problem)
    return [ca.check_statement(st, defs)['status'] for st in ca.statements(answer)]


def sample() -> dict:
    return json.loads((FIXTURES / 'problems_sample.json').read_text(encoding='utf-8'))


def extra() -> dict:
    return json.loads((FIXTURES / 'problems_extra.json').read_text(encoding='utf-8'))


def row(data: dict, skill_id: str) -> dict:
    return next(p for p in data['problems'] if p['skillId'] == skill_id)


def check_rows(rows: list[dict]) -> ca.Report:
    rep = ca.Report()
    for p in rows:
        ca.check_problem(p, rep, {})
    return rep


class ProblemsMode(unittest.TestCase):
    def test_sample_passes(self) -> None:
        code, out, data = run_cli('--problems', str(FIXTURES / 'problems_sample.json'))
        self.assertEqual(code, 0, out)
        self.assertEqual(data['problems']['failed'], 0)
        self.assertEqual(data['problems']['problems'], 11)
        self.assertGreater(data['problems']['checks'], 50)

    def test_every_problem_check_kind_runs(self) -> None:
        rep = check_rows(sample()['problems'])
        self.assertEqual(rep.failed, 0, rep.failures)
        for kind in ('derivative', 'derivative_at', 'equal', 'differs', 'engine', 'latex_equal'):
            self.assertIn(kind, rep.by_kind)

    def test_wrong_meta_derivative_fails(self) -> None:
        data = sample()
        p = copy.deepcopy(row(data, 'mcv4u.product-rule.step-by-step'))
        p['meta']['answer'] = p['meta']['fprime'] + '*' + p['meta']['gprime']  # (fg)' = f'g', the classic slip
        rep = check_rows([p])
        self.assertGreater(rep.failed, 0)
        self.assertTrue(any(f['check'] == 'derivative' and 'answer' in f['spec'] for f in rep.failures), rep.failures)

    def test_fxh_answer_is_f_of_x_plus_h_not_a_derivative(self) -> None:
        p = copy.deepcopy(row(sample(), 'mcv4u.first-principles.fxh'))
        self.assertEqual(check_rows([p]).failed, 0)
        p['meta']['answer'] = '2*x + 7'  # d/dx f: right for other skills, wrong for this key
        self.assertGreater(check_rows([p]).failed, 0)

    def test_engine_mismatch_fails(self) -> None:
        p = copy.deepcopy(row(sample(), 'mcv4u.chain-rule.name-f-and-g'))
        s = next(a for a in p['answerSamples'] if a['partId'] == 'b')
        s['values'] = [v * 2 if v is not None else None for v in s['values']]
        rep = check_rows([p])
        self.assertTrue(any(f['check'] == 'engine' for f in rep.failures), rep.failures)

    def test_related_rates_formula_checked(self) -> None:
        p = copy.deepcopy(row(sample(), 'mcv4u.related-rates.ladder'))
        p['meta']['answer'] = -p['meta']['answer']  # dropped the negative
        rep = check_rows([p])
        self.assertTrue(any(f['check'] == 'derivative_at' for f in rep.failures), rep.failures)

    def test_unknown_skill_and_undocumented_key_fail(self) -> None:
        p = copy.deepcopy(row(sample(), 'mcv4u.ln.quotient'))
        p['meta']['mystery'] = '1'
        rep = check_rows([p])
        self.assertTrue(any('mystery' in f.get('message', '') for f in rep.failures), rep.failures)
        q = copy.deepcopy(p)
        q['skillId'] = 'mcv4u.not-a-lesson.skill'
        rep = check_rows([q])
        self.assertTrue(any('not in check_answers.SKILLS' in f.get('message', '') for f in rep.failures), rep.failures)

    def test_uncovered_free_response_part_fails(self) -> None:
        p = copy.deepcopy(row(sample(), 'mcv4u.ln.quotient'))
        extra = copy.deepcopy(p['answerSamples'][0])
        extra['partId'] = 'z'
        p['answerSamples'].append(extra)
        rep = check_rows([p])
        self.assertTrue(any('part z' in f.get('message', '') for f in rep.failures), rep.failures)

    def test_extra_rows_pass(self) -> None:
        rep = check_rows(extra()['problems'])
        self.assertEqual(rep.failed, 0, rep.failures)

    def test_root_derivative_common_factor_in_num_and_den_fails(self) -> None:
        # part (a) grades num; scaling num AND den keeps their ratio, so only checking num/den missed it
        p = copy.deepcopy(row(extra(), 'mcv4u.first-principles.root-derivative'))
        self.assertFalse(p['meta']['f'].startswith('sqrt'), 'the fixture needs c != 1')
        p['meta']['num'] = f'2*({p["meta"]["num"]})'
        p['meta']['den'] = f'2*({p["meta"]["den"]})'
        s = next(a for a in p['answerSamples'] if a['partId'] == 'a')
        s['values'] = [v * 2 if v is not None else None for v in s['values']]
        rep = check_rows([p])
        self.assertTrue(any(f['check'] == 'equal' and f['spec'].startswith('num ') for f in rep.failures), rep.failures)
        self.assertTrue(any(f['check'] == 'equal' and f['spec'].startswith('den ') for f in rep.failures), rep.failures)

    def test_planted_right_answer_as_shown_wrong_is_caught(self) -> None:
        # f = 7^(2x^2 - 3): the RIGHT answer written the board way must not pass as a "wrong" line
        p = copy.deepcopy(row(extra(), 'mcv4u.b-to-the-x.error-analysis'))
        self.assertEqual(p['meta']['f'], '7**(2*x**2 - 3)')
        p['meta']['shown_wrong'] = r'4x\ln 7\cdot 7^{2x^{2} - 3}'
        rep = check_rows([p])
        self.assertTrue(any(f['check'] == 'latex_differs' for f in rep.failures), rep.failures)

    def test_x_before_ln_of_a_number_is_kept(self) -> None:
        x = sp.Symbol('x')
        self.assertEqual(sp.simplify(ca.latex_value(r'\frac{1}{3x\ln 7}') - 1 / (3 * x * sp.log(7))), 0)
        self.assertEqual(sp.simplify(ca.latex_value(r'2x\ln 4\cdot 4^{x^{2}}') - 2 * x * sp.log(4) * 4 ** (x**2)), 0)
        self.assertEqual(sp.simplify(ca.latex_value(r'\log(3x)') - sp.log(3 * x, 10)), 0)  # a bare log is base 10

    def test_problems_as_a_top_level_list(self) -> None:
        code, out, data = run_cli_on('problems', json.dumps(extra()['problems']))
        self.assertEqual(code, 0, out)
        self.assertEqual(data['problems']['problems'], 3)

    def test_table_only_uses_documented_keys(self) -> None:
        for sid, spec in ca.SKILLS.items():
            for c in spec['checks']:
                if callable(c):
                    continue
                refs = [k.replace('<p>', 'a') for a in c[1:] if isinstance(a, str) for k in ca._TEMPLATE_KEY.findall(a)]
                if c[0] not in ('engine', 'engine?') and ca._KEY_NAME.fullmatch(c[1].replace('<p>', 'a')):
                    refs.append(c[1].replace('<p>', 'a'))
                for k in refs:
                    self.assertTrue(ca.documented(k, spec['keys']), f'{sid}: {k} used in {c} but not documented')


class AnalysisMode(unittest.TestCase):
    def test_board_answer_fixture_fails(self) -> None:
        code, out, data = run_cli('--analysis', str(FIXTURES / 'analysis_newbatch3_wrong.json'))
        self.assertEqual(code, 1, out)
        self.assertEqual(data['analysis']['failed'], 1)
        self.assertIn('15x^4-3x^2', out)

    def test_corrected_answer_passes(self) -> None:
        code, out, data = run_cli('--analysis', str(REPO / 'media' / 'analysis' / 'newbatch3_274MB.json'))
        self.assertEqual(code, 0, out)
        self.assertEqual(data['analysis']['checked'], 1)

    def test_related_rates_are_skipped_not_passed(self) -> None:
        defs, _ = ca.definitions(r'H = 9,\ R = 3,\ \frac{dV}{dt} = 4\text{ m}^{3}/\text{min},\ h = 6;\ \text{find } \frac{dh}{dt}')
        res = ca.check_statement(r'\frac{dh}{dt} = \frac{1}{\pi}', defs)
        self.assertEqual(res['status'], 'skipped')

    def test_labels(self) -> None:
        self.assertEqual(ca.derivative_label(r'\frac{d^{2}y}{dx^{2}}'), ca.Label('y', 2, 'x', None))
        self.assertEqual(ca.derivative_label("y''(1)"), ca.Label('y', 2, 'x', '1'))
        self.assertEqual(ca.derivative_label('f^{(3)}(x)'), ca.Label('f', 3, 'x', None))
        self.assertEqual(ca.derivative_label("P'(x)"), ca.Label('P', 1, 'x', None))
        self.assertIsNone(ca.derivative_label(r'\frac{d(SA)}{dt}'))

    def test_ln_of_a_number_reads_like_the_board(self) -> None:
        # sympy alone reads \ln 3\left(...\right) as ln(3*(...)); the board means (ln 3)(...)
        defs, _ = ca.definitions('y = 3^{2x^{2}-7}')
        res = ca.check_statement(r'\frac{dy}{dx} = \ln 3\left(3^{2x^{2}-7}\right)(4x)', defs)
        self.assertEqual(res['status'], 'checked', res)
        defs, _ = ca.definitions(r'y = \ln 8x')
        self.assertEqual(ca.check_statement(r'\frac{dy}{dx} = \frac{1}{x}', defs)['status'], 'checked')

    def test_implicit_relation(self) -> None:
        defs, _ = ca.definitions(r'x^{3}+y^{3}=9,\ \text{find}\ \frac{dy}{dx}')
        self.assertEqual(ca.check_statement(r'\frac{dy}{dx}=-\frac{x^{2}}{y^{2}}', defs)['status'], 'checked')
        self.assertEqual(ca.check_statement(r'\frac{dy}{dx}=\frac{x^{2}}{y^{2}}', defs)['status'], 'failed')

    def test_exponential_and_log_notation(self) -> None:
        # (problem, board answer, status): the way the site and the lessons read the notation
        cases = [
            # 2x\ln 4: parse_latex alone dropped the x (a wrong answer passed, a right one failed)
            (r'y = 4^{x^{2}}', r"y' = 2x\ln 4\cdot 4^{x^{2}}", 'checked'),
            (r'y = 4^{2x}', r"y' = 2x\ln 4\cdot 4^{2x}", 'failed'),
            (r'y = 5^{3x}', r"y' = 3x\ln 5 \cdot 5^{3x}", 'failed'),
            (r'y = 4^{2x}', r"y' = 2\ln 4\cdot 4^{2x}", 'checked'),
            # a bare \log is base 10
            (r'y = \log(3x)', r"y' = \frac{1}{x\ln 10}", 'checked'),
            (r'y = \log(3x)', r"y' = \frac{1}{x}", 'failed'),
            # \ln(g)^n and \log_b(g)^n are the log of the power
            (r'y = \ln(2x+1)^{3}', r"y' = \frac{6}{2x+1}", 'checked'),
            (r'y = \ln(2x+1)^{3}', r"y' = \frac{6(\ln(2x+1))^{2}}{2x+1}", 'failed'),
            (r'y = \log_{7}(4x+1)^{3}', r'\frac{dy}{dx} = \frac{12}{(4x+1)\ln 7}', 'checked'),
            (r'y = \ln\left(x^{2}+1\right)^{2}', r"y' = \frac{4x}{x^{2}+1}", 'checked'),
            # \ln 7(...) reads like \ln 7\left(...\right): (ln 7) times the bracket
            (r'y = 7^{2x}', r"y' = 2\ln 7(7^{2x})", 'checked'),
            (r'y = 7^{2x}', r"y' = 2\ln 7\left(7^{2x}\right)", 'checked'),
            (r'y = 7^{x}', r"y'' = (\ln 7)^{2}7^{x}", 'checked'),
        ]
        for problem, answer, want in cases:
            self.assertEqual(board(problem, answer), [want], f'{problem} | {answer}')

    def test_x_next_to_a_bracket_is_a_product(self) -> None:
        # parse_latex alone reads x(...) as a call of a function named x
        self.assertEqual(board(r'y = x^{2}(3x-1)^{4}', r"y' = 2x(3x-1)^{4} + 12x^{2}(3x-1)^{3}"), ['checked'])
        self.assertEqual(board(r'y = x^{2}(3x-1)^{4}', r"y' = 2x(3x-1)^{3}(9x-1)"), ['checked'])
        self.assertEqual(board(r'y = x(2x+1)^{3}', r"y' = (2x+1)^{2}(8x+1)"), ['checked'])
        self.assertEqual(board(r'y = x(2x+1)^{3}', r"y' = (2x+1)^{2}(6x+1)"), ['failed'])

    def test_an_unreadable_segment_leaves_the_statement_unchecked(self) -> None:
        # "checks every = segment": the readable 6x - 5 passing must not vouch for the unreadable rest
        defs, _ = ca.definitions(r'f(x) = 3x^2 - 5x')
        res = ca.check_statement(r"f'(x) = 6x - 5 = 7x \%", defs)
        self.assertEqual(res['status'], 'skipped', res)
        self.assertIn('unreadable', res['reason'])
        self.assertEqual([g['ok'] for g in res['segments']], [True, None])

    def test_awkward_board_lines_never_crash_the_run(self) -> None:
        content = analysis_file(
            (r'y = x^{e}', r"y' = ex^{e-1}"),  # E: the cmath printer can't print it
            (r'f(x) = 3x^2 - 5x', r"f'(x) = \lim_{h \to 0}(6x + 3h - 5) = 6x - 5"),  # a limit line is evaluated
            (r'f(x) = 3x^2 - 5x', r"f'(x) = \lim_{h \to 0}\frac{f(x+h) - f(x)}{h} = 6x - 5"),  # f(x+h): unreadable
            (r'y = x(2x+1)^{3}', r"y' = (2x+1)^{2}(8x+1)"),
        )
        code, out, data = run_cli_on('analysis', content)
        self.assertEqual(code, 0, out)
        self.assertNotIn('Traceback', out)
        self.assertEqual([r['status'] for r in data['analysis']['results']], ['checked', 'checked', 'skipped', 'checked'], out)
        self.assertEqual(data['analysis']['failed'], 0)
        self.assertIn('f(x+h)', data['analysis']['results'][2]['statements'][0]['reason'])

    def test_partly_skipped_lines_are_named(self) -> None:
        content = analysis_file((r'f(x) = x^{2}', r"f'(x) = 2x,\ m = 4"))
        code, out, data = run_cli_on('analysis', content)
        self.assertEqual(code, 0, out)
        self.assertEqual(data['analysis']['checked'], 1)
        self.assertEqual(data['analysis']['checkedWithSkippedLines'], 1)
        self.assertIn('partly skipped input.json: m = 4', out)

    def test_bad_analysis_input_exits_2(self) -> None:
        for content in ('not json', None, '[1, 2]', '{"examples": 3}'):
            code, out, data = run_cli_on('analysis', content)
            self.assertEqual(code, 2, (content, out))
            self.assertIn('error', data['analysis'], content)


class JobMode(unittest.TestCase):
    def test_wrong_pair_exits_1(self) -> None:
        code, out, data = run_cli('--job', str(FIXTURES / 'job_wrong.json'))
        self.assertEqual(code, 1, out)
        self.assertEqual(data['job']['failed'], 1)
        self.assertEqual(data['job']['passed'], 1)

    def test_right_pairs_exit_0(self) -> None:
        code, out, data = run_cli('--job', str(FIXTURES / 'job_right.json'))
        self.assertEqual(code, 0, out)
        self.assertEqual(data['job']['failed'], 0)

    def test_hostile_strings_are_rejected(self) -> None:
        for bad in ("__import__('os').system('echo hi')", 'x.__class__', 'lambda: 1', '(1).real', 'open("f")["a"]'):
            res = ca.check_pair(0, {'label': 'bad', 'kind': 'equal', 'f': bad, 'answer': '1', 'var': 'x'})
            self.assertFalse(res['ok'], bad)

    def test_limits(self) -> None:
        res = ca.check_pair(0, {'kind': 'equal', 'f': 'x' + '+x' * 200, 'answer': '1', 'var': 'x'})
        self.assertFalse(res['ok'])
        self.assertIn('longer than', res['message'])
        self.assertFalse(ca.check_pair(0, {'kind': 'integral', 'f': 'x', 'answer': 'x'})['ok'])

    def test_eulers_number(self) -> None:
        # the cmath printer can't print E: these right pairs used to fail with "KeyError: 'Exp1'"
        for f, answer in (('e*x**2', '2*e*x'), ('x**e', 'e*x**(e-1)'), ('x^2 e', '2e x'), ('(x+e)**2', '2*(x+e)')):
            res = ca.check_pair(0, {'kind': 'derivative', 'f': f, 'answer': answer, 'var': 'x'})
            self.assertTrue(res['ok'], res)
        res = ca.check_pair(0, {'kind': 'derivative', 'f': 'e*x**2', 'answer': '3*e*x', 'var': 'x'})
        self.assertFalse(res['ok'], res)
        self.assertNotIn('Error', res['message'])

    def test_run_together_names_are_rejected_with_a_hint(self) -> None:
        res = ca.check_pair(0, {'label': 'p', 'kind': 'derivative', 'f': 'xsin(x)', 'answer': 'sin(x) + x cos(x)', 'var': 'x'})
        self.assertFalse(res['ok'])
        self.assertIn("unknown name 'xsin' in f", res['message'])
        self.assertIn('x*sin', res['message'])
        res = ca.check_pair(0, {'label': 'p', 'kind': 'derivative', 'f': 'a x^2 + b x', 'answer': '2ax + b', 'var': 'x'})
        self.assertIn("unknown name 'ax' in answer", res['message'])
        # single letters are constants on purpose
        self.assertTrue(ca.check_pair(0, {'kind': 'derivative', 'f': 'a x^2 + b x', 'answer': '2a x + b', 'var': 'x'})['ok'])
        self.assertTrue(ca.check_pair(0, {'kind': 'derivative', 'f': 'x sin(x)', 'answer': 'sin(x) + x cos(x)', 'var': 'x'})['ok'])

    def test_bad_job_input_exits_2_with_a_report(self) -> None:
        for content in ('not json', None, '{"a": 1}', b'\xff\xfe[]'):
            code, out, data = run_cli_on('job', content)
            self.assertEqual(code, 2, (content, out))
            self.assertIn('error', data['job'], content)
            self.assertFalse(data['ok'])
        # a file saved with a byte-order mark (PowerShell) is still read
        code, out, data = run_cli_on('job', '﻿' + (FIXTURES / 'job_right.json').read_text(encoding='utf-8'))
        self.assertEqual(code, 0, out)

    def test_a_checker_crash_exits_3_and_still_writes_the_report(self) -> None:
        original = ca.run_job

        def boom(path: Path, report: dict) -> bool:
            raise RuntimeError('simulated bug')

        ca.run_job = boom
        try:
            with tempfile.TemporaryDirectory() as tmp:
                report = Path(tmp) / 'report.json'
                with open(os.devnull, 'w') as sink:
                    saved, sys.stderr = sys.stderr, sink
                    try:
                        code = ca.main(['--job', str(FIXTURES / 'job_right.json'), '--report', str(report)])
                    finally:
                        sys.stderr = saved
                data = json.loads(report.read_text(encoding='utf-8'))
        finally:
            ca.run_job = original
        self.assertEqual(code, 3)
        self.assertFalse(data['ok'])
        self.assertIn('internal error: RuntimeError', data['job']['error'])

    def test_non_ascii_label_with_piped_output(self) -> None:
        # Windows pipes default to cp1252: the prime in the label crashed the FAIL line and lost the report
        pairs = [
            {'label': 'P′(x) for P(x) = (x²+1)(3x³−x)', 'kind': 'derivative', 'f': '(x^2+1)(3x^3-x)', 'answer': '15x^4', 'var': 'x'},
            {'label': 'right', 'kind': 'derivative', 'f': 'x^2', 'answer': '2x', 'var': 'x'},
        ]
        env = {k: v for k, v in os.environ.items() if k not in ('PYTHONIOENCODING', 'PYTHONUTF8')}
        with tempfile.TemporaryDirectory() as tmp:
            job, report = Path(tmp) / 'job.json', Path(tmp) / 'report.json'
            job.write_text(json.dumps(pairs, ensure_ascii=False), encoding='utf-8')
            proc = subprocess.run([sys.executable, str(SCRIPT), '--job', str(job), '--report', str(report)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, timeout=600)
            self.assertEqual(proc.returncode, 1, proc.stderr.decode('utf-8', 'replace'))
            self.assertTrue(report.exists())
            data = json.loads(report.read_text(encoding='utf-8'))
        self.assertFalse(data['job']['results'][0]['ok'])
        self.assertTrue(data['job']['results'][1]['ok'])
        self.assertIn('P′(x)', proc.stdout.decode('utf-8'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
