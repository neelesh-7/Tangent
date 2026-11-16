"""SymPy answer checks for Tangent's practice problems, board examples and new lessons.

Three modes (combine them freely). Exit code: 0 all checks passed; 1 a check failed; 2 bad input (a
file missing, not UTF-8, not JSON or the wrong shape; argparse usage errors too); 3 the checker itself
crashed. With --report the JSON report is written in every case; a mode with bad input or a crash has
an "error" field instead of results.

  python media/pipeline/check_answers.py --problems <problems.json>
      Problems exported by `npx tsx scripts/export-problems.ts --out <problems.json>` (run from site/).
      For every problem, the per-skill table SKILLS below says what each `meta` key means and which
      part's answer it is. Each problem is checked two ways:
        * meta against the engine: the meta expression for a part, evaluated by SymPy, must equal the
          site's own reading of that part's answer (the exported answerSamples) at the same points;
        * meta against itself: where a key IS a derivative (the table says so), simplify(diff(f, x) -
          answer) == 0, plus the skill's other relations (f(x+h), product/quotient/chain pieces,
          values at a point, implicit dy/dx, related-rates formulas, wrong answers that must differ).
      A skill missing from the table, an undocumented meta key, or a free-response part no check
      covers is a failure, so a new lesson's generators must be added to the table.

  python media/pipeline/check_answers.py --analysis media/analysis/*.json
      Every examples[] entry with problem_latex and final_answer_latex, read with
      sympy.parsing.latex.parse_latex. When a statement's left (or right) side is a derivative of a
      function the problem defines (f'(x), y', y'', f^{(3)}(x), dy/dx, d^2y/dx^2, y''(1)), every `=`
      segment of it is checked against diff of that function (implicit relations use -F_x/F_y).
      Everything else (related-rates d/dt answers, tangent lines, m = 3) is reported as skipped,
      never as passed, and so is a statement with any segment it cannot read (a \\lim line is
      evaluated first; one that stays a limit, or f(x+h), is unreadable). A checked example with
      skipped lines prints each of them as "partly skipped": check those by hand.
      The LaTeX is read the way the site and the lessons mean it: a bare \\log is base 10; \\ln(2x+1)^{3}
      and \\log_{4}(4x+7)^{2} are the log OF the power (\\ln(7)^{2} of a bare number is (\\ln 7)^2);
      \\ln 7(7^{2x}) is (\\ln 7)(7^{2x}); 2x\\ln 4 keeps its x; x(...) is a product, not a call.

  python media/pipeline/check_answers.py --job <answers.json>
      Board examples for an admin job: a list (or {"answers": [...]}) of
        {label, kind: 'derivative'|'equal'|'value', f, answer, var, at?, order?}
      in SymPy syntax (the same convention as Problem.meta; ^ and 3x are accepted, e is Euler's number):
        derivative: answer == d^order/dvar^order f (at var = at, when `at` is given);
        equal:      answer == f;
        value:      answer == f at var = at (or f itself when no `at`).
      Single letters other than var (a, b, k) are constants; a run-together name such as xsin(x),
      ax or xe^x is rejected with a hint (write x*sin(x), a*x, x*e^x).

  --report <path> writes the full JSON report. Python 3.11 + sympy 1.14 (+ antlr4 4.11 for
  --analysis); run it with plain `python`, see media/pipeline/requirements.txt. Output is UTF-8
  whatever the console (setting PYTHONIOENCODING=utf-8 too does no harm).
"""

from __future__ import annotations

import argparse
import fnmatch
import json
import keyword
import math
import re
import sys
import time
import traceback
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Iterable

import sympy as sp
from sympy.core.function import AppliedUndef
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication,
    parse_expr,
    standard_transformations,
)

# ---------------------------------------------------------------------------
# Tolerances and sample points
# ---------------------------------------------------------------------------

REL_TOL = 1e-6  # engine samples are float64 evaluations of the answer LaTeX
EXACT_TOL = 1e-9  # two SymPy expressions, or a meta number against its exact form
NUMERIC_POINTS = [0.37, 0.61, 0.89, 1.23, 1.71, 2.13, 2.57, 3.09, 3.41]
MIN_POINTS = 4
MAX_PRINTED_FAILURES = 25
MAX_JOB_PAIRS = 50
MAX_JOB_STRING = 300

# ---------------------------------------------------------------------------
# Parsing (SymPy syntax): meta strings, table templates and admin-job pairs
# ---------------------------------------------------------------------------

_SYMBOL_CACHE: dict[tuple[str, bool], sp.Symbol] = {}


def symbol(name: str, positive: bool = False) -> sp.Symbol:
    key = (name, positive)
    if key not in _SYMBOL_CACHE:
        _SYMBOL_CACHE[key] = sp.Symbol(name, positive=True) if positive else sp.Symbol(name)
    return _SYMBOL_CACHE[key]


def _root(e: Any, n: Any) -> sp.Expr:
    return sp.root(e, n)


SAFE_FUNCTIONS: dict[str, Any] = {
    'sqrt': sp.sqrt,
    'root': _root,
    'exp': sp.exp,
    'log': sp.log,
    'ln': sp.log,
    'sin': sp.sin,
    'cos': sp.cos,
    'tan': sp.tan,
    'sec': sp.sec,
    'csc': sp.csc,
    'cot': sp.cot,
    'asin': sp.asin,
    'acos': sp.acos,
    'atan': sp.atan,
    'Abs': sp.Abs,
    'abs': sp.Abs,
    'Rational': sp.Rational,
    'pi': sp.pi,
    'E': sp.E,
    'e': sp.E,
}

# what parse_expr's generated code may call; no builtins, so a string can't reach Python itself
_PARSER_GLOBALS: dict[str, Any] = {
    '__builtins__': {},
    'Integer': sp.Integer,
    'Float': sp.Float,
    'Rational': sp.Rational,
    'Symbol': sp.Symbol,
    'Function': sp.Function,
}

_BAD_TOKENS = re.compile(r'__|\.\s*[A-Za-z_]|[\[\]{}:;@$`\\"\'!&|~<>#?]|\blambda\b')
_IDENT = re.compile(r'[A-Za-z_][A-Za-z_0-9]*')

META_TRANSFORMS = standard_transformations + (convert_xor,)
JOB_TRANSFORMS = standard_transformations + (implicit_multiplication, convert_xor)


class ParseError(ValueError):
    pass


class BadInput(Exception):
    """An input file that is missing, not UTF-8, not JSON or the wrong shape: exit 2, not a failed check."""


def load_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding='utf-8-sig'))  # -sig: a file saved by PowerShell has a BOM
    except FileNotFoundError:
        raise BadInput(f'{path}: no such file') from None
    except UnicodeDecodeError:
        raise BadInput(f'{path}: not UTF-8 text') from None
    except json.JSONDecodeError as e:
        raise BadInput(f'{path}: not JSON ({e.msg} at line {e.lineno} column {e.colno})') from None
    except OSError as e:
        raise BadInput(f'{path}: cannot read it ({type(e).__name__})') from None


def safe_parse(text: str, local: dict[str, Any], *, transforms: tuple = META_TRANSFORMS, max_len: int = 4000) -> sp.Expr:
    """Parse SymPy syntax without giving the string access to Python (no attributes, no builtins)."""
    if not isinstance(text, str):
        text = str(text)
    s = text.strip()
    if not s:
        raise ParseError('empty expression')
    if len(s) > max_len:
        raise ParseError(f'expression longer than {max_len} characters')
    if _BAD_TOKENS.search(s):
        raise ParseError(f'unsupported characters in {s!r}')
    for name in _IDENT.findall(s):
        if keyword.iskeyword(name):
            raise ParseError(f'unsupported word {name!r}')
    try:
        out = parse_expr(s, local_dict=dict(local), global_dict=dict(_PARSER_GLOBALS), transformations=transforms, evaluate=True)
    except Exception as e:  # SyntaxError, TypeError, TokenError ...
        raise ParseError(f'cannot read {s!r}: {type(e).__name__}: {e}') from None
    if not isinstance(out, sp.Basic):
        raise ParseError(f'{s!r} is not an expression')
    return out


# ---------------------------------------------------------------------------
# Template helpers (the table's expressions may call these)
# ---------------------------------------------------------------------------


@dataclass
class Ctx:
    """Symbols for one problem: x, h, y, t (positive when meta.positive is true)."""

    positive: bool = False

    @property
    def x(self) -> sp.Symbol:
        return symbol('x', self.positive)

    @property
    def h(self) -> sp.Symbol:
        return symbol('h', False)

    @property
    def y(self) -> sp.Symbol:
        return symbol('y', self.positive)

    @property
    def t(self) -> sp.Symbol:
        return symbol('t', False)

    def local(self) -> dict[str, Any]:
        x, h, y, t = self.x, self.h, self.y, self.t
        d = dict(SAFE_FUNCTIONS)
        d.update(
            {
                'x': x,
                'h': h,
                'y': y,
                't': t,
                # f(x+h)
                'shift': lambda e: sp.sympify(e).subs(x, x + h),
                # e at x = v
                'at': lambda e, v: sp.sympify(e).subs(x, v),
                # e at (x, y) = (a, b)
                'at2': lambda e, a, b: sp.sympify(e).subs({x: a, y: b}),
                # n-th derivative
                'deriv': lambda e, v, n=1: sp.diff(sp.sympify(e), v, int(n)),
                # dy/dx of lhs = rhs
                'implicit': lambda lhs, rhs: -sp.diff(sp.sympify(lhs) - sp.sympify(rhs), x) / sp.diff(sp.sympify(lhs) - sp.sympify(rhs), y),
                # numerator of a quotient as written
                'top': lambda e: sp.fraction(sp.sympify(e))[0],
            }
        )
        return d


_PARSE_CACHE: dict[tuple[str, bool], sp.Expr] = {}


def parse_in(text: str, ctx: Ctx) -> sp.Expr:
    key = (text, ctx.positive)
    hit = _PARSE_CACHE.get(key)
    if hit is None:
        hit = safe_parse(text, ctx.local())
        if len(_PARSE_CACHE) > 200_000:
            _PARSE_CACHE.clear()
        _PARSE_CACHE[key] = hit
    return hit


# ---------------------------------------------------------------------------
# Numeric evaluation and equality
# ---------------------------------------------------------------------------

_LAMBDA_CACHE: dict[tuple[str, tuple[str, ...]], Any] = {}
_NO_LAMBDA = object()  # neither printer can compile it (e.g. an unevaluated Limit): use SymPy itself


def compiled(expr: sp.Expr, syms: tuple[sp.Symbol, ...]) -> Callable[..., Any] | None:
    """A fast numeric function for expr, or None. The cmath printer cannot print E (x**E, E*x**2),
    so mpmath is the second try."""
    key = (sp.srepr(expr), tuple(sp.srepr(s) for s in syms))
    fn = _LAMBDA_CACHE.get(key)
    if fn is None:
        fn = _NO_LAMBDA
        for modules in (['cmath'], ['mpmath']):
            try:
                fn = sp.lambdify(syms, expr, modules=modules)
                break
            except Exception:
                continue
        if len(_LAMBDA_CACHE) > 50_000:
            _LAMBDA_CACHE.clear()
        _LAMBDA_CACHE[key] = fn
    return None if fn is _NO_LAMBDA else fn


def _exact_value(expr: sp.Expr, syms: tuple[sp.Symbol, ...], args: list[complex]) -> complex:
    return complex(sp.N(expr.subs(dict(zip(syms, args))), 30))


def evaluate(expr: sp.Expr, syms: tuple[sp.Symbol, ...], values: Iterable[float]) -> complex | None:
    """Value of expr at the point (principal branches), or None where it is undefined or infinite
    (or where neither the fast function nor SymPy can give a number: never a pass on its own)."""
    try:
        if not expr.free_symbols:
            v = complex(sp.N(expr, 30))
        else:
            args = [complex(a) for a in values]
            fn = compiled(expr, syms)
            if fn is None:
                v = _exact_value(expr, syms, args)
            else:
                try:
                    v = complex(fn(*args))
                except (ZeroDivisionError, OverflowError, ValueError):
                    return None  # undefined at this point
                except Exception:  # a function the fast printer left unknown, ...: ask SymPy
                    v = _exact_value(expr, syms, args)
    except Exception:
        return None
    if not (math.isfinite(v.real) and math.isfinite(v.imag)):
        return None
    return v


def close(a: complex, b: complex, tol: float) -> bool:
    return abs(a - b) <= tol * max(1.0, abs(a), abs(b))


def is_real(v: complex) -> bool:
    return abs(v.imag) <= 1e-9 * max(1.0, abs(v.real))


def numeric_compare(a: sp.Expr, b: sp.Expr, syms: tuple[sp.Symbol, ...], *, tol: float = EXACT_TOL) -> str:
    """'equal' at >= MIN_POINTS of the fixed positive sample points (complex values allowed),
    'differ' as soon as one point where both are defined disagrees, else 'unknown'."""
    if not syms:
        va, vb = evaluate(a, (), []), evaluate(b, (), [])
        if va is None or vb is None:
            return 'unknown'
        return 'equal' if close(va, vb, tol) else 'differ'
    compared = 0
    n = len(NUMERIC_POINTS)
    for i in range(n):
        point = [NUMERIC_POINTS[(i + 3 * k) % n] + 0.05 * k for k in range(len(syms))]
        va, vb = evaluate(a, syms, point), evaluate(b, syms, point)
        if va is None or vb is None:
            continue
        compared += 1
        if not close(va, vb, tol):
            return 'differ'
    return 'equal' if compared >= MIN_POINTS else 'unknown'


def _sorted_syms(*exprs: sp.Expr) -> tuple[sp.Symbol, ...]:
    out: set[sp.Symbol] = set()
    for e in exprs:
        out |= e.free_symbols
    return tuple(sorted(out, key=lambda s: s.name))


_EQUAL_CACHE: dict[tuple[str, str], tuple[bool, str]] = {}


def sym_equal(a: sp.Expr, b: sp.Expr) -> tuple[bool, str]:
    """(equal?, how): 'symbolic' when SymPy simplifies a - b to 0, 'numeric' when only the sample
    points agree (symbolic simplification inconclusive), 'mismatch' otherwise."""
    key = (sp.srepr(a), sp.srepr(b))
    hit = _EQUAL_CACHE.get(key)
    if hit is not None:
        return hit
    syms = _sorted_syms(a, b)
    if not syms:  # two numbers, to EXACT_TOL
        res = (True, 'value') if numeric_compare(a, b, ()) == 'equal' else (False, 'mismatch')
    else:
        res = _symbolic_then_numeric(a, b, syms)
    if len(_EQUAL_CACHE) > 100_000:
        _EQUAL_CACHE.clear()
    _EQUAL_CACHE[key] = res
    return res


def _symbolic_then_numeric(a: sp.Expr, b: sp.Expr, syms: tuple[sp.Symbol, ...]) -> tuple[bool, str]:
    # a quick numeric screen first: a point where they disagree settles it without the (slow) simplify
    screen = numeric_compare(a, b, syms)
    if screen == 'differ':
        return False, 'mismatch'
    d = a - b
    attempts: list[Callable[[sp.Expr], sp.Expr]] = [
        lambda e: e,
        lambda e: sp.cancel(sp.together(e)),
        lambda e: sp.expand(e),
        sp.simplify,
        lambda e: sp.simplify(sp.expand_log(sp.powdenest(e, force=True), force=True)),
    ]
    for f in attempts:
        try:
            if f(d) == 0:
                return True, 'symbolic'
        except Exception:
            continue
    return (True, 'numeric') if screen == 'equal' else (False, 'mismatch')


# ---------------------------------------------------------------------------
# Results
# ---------------------------------------------------------------------------


@dataclass
class Report:
    checks: int = 0
    passed: int = 0
    failed: int = 0
    numeric_only: int = 0
    skipped: int = 0
    by_kind: dict[str, dict[str, int]] = field(default_factory=dict)
    failures: list[dict[str, Any]] = field(default_factory=list)

    def add(self, kind: str, ok: bool, how: str = '', **info: Any) -> None:
        self.checks += 1
        k = self.by_kind.setdefault(kind, {'passed': 0, 'failed': 0, 'numeric_only': 0})
        if ok:
            self.passed += 1
            k['passed'] += 1
            if how == 'numeric':
                self.numeric_only += 1
                k['numeric_only'] += 1
        else:
            self.failed += 1
            k['failed'] += 1
            self.failures.append({'check': kind, **info})


# ---------------------------------------------------------------------------
# The per-skill table: what every meta key means, and the checks
# ---------------------------------------------------------------------------
#
# 'keys' documents each meta key (fnmatch patterns allowed, e.g. 'if:*'). 'checks' are tuples:
#   ('derivative', key, template[, order[, var]])  key == d^n/dvar^n template; simplify(diff - key) == 0
#   ('equal', left, right)       left (a key, or a template with {key}s) equals the right template
#   ('differs', key, template)   a wrong answer: must NOT equal the template (key may be a pattern)
#   ('differs?', key, template)  the same, only when meta has the key
#   ('engine', part, template)   the engine's samples of that part's answer equal the template
#   ('engine?', part, template)  the same, only when the problem has that part
#   ('latex_equal', key, template)    parse_latex(meta[key]) equals the template
#   ('latex_differs', key, template)  parse_latex(meta[key]), when readable, must not equal it
#   ('content', key, template)   key == signed content of the template's numerator (an integer)
#   ('in', key, [values])        key is one of the values
# Templates are SymPy syntax with {key} replaced by "(meta[key])" and <p> by each part id, and may call
# shift(e) = e(x+h), at(e, v) = e at x=v, at2(e, a, b) = e at (x,y)=(a,b), deriv(e, var, n),
# implicit(lhs, rhs) = -F_x/F_y and top(e) = numerator. A callable entry gets the meta dict and returns
# more checks (for meta whose meaning depends on its own 'kind'/'shape').

Check = tuple
CheckSpec = Any  # a Check, or a callable meta -> list[Check]

COMMON_KEYS = {
    'var': 'the variable (always x)',
    'vars': 'the variables of the answers, e.g. "x,h" or "x,y"',
    'positive': 'true when the sample range is x > 0 (roots, logs): x is a positive symbol',
}

# --- first principles (skills/first-principles.ts) -------------------------
FP = 'mcv4u.first-principles.'

# --- related rates helpers ---------------------------------------------------
SHAPE_Q = {
    'sphere-sa': '4*pi*x**2',
    'sphere-v': 'Rational(4, 3)*pi*x**3',
    'circle-a': 'pi*x**2',
    'square-a': 'x**2',
    'cube-v': 'x**3',
}
FINDS_Q = {'Q-at-x', 'Q-at-Q'}
GIVEN_Q = {'Q-at-Q', 'x-at-Q'}
RR_KEYS = {
    'shape': 'sphere-sa | sphere-v | circle-a | square-a | cube-v: Q(x) = 4 pi r^2, 4/3 pi r^3, pi r^2, s^2, s^3',
    'kind': "'Q-at-x' | 'Q-at-Q' (find dQ/dt from dx/dt) or 'x-at-x' | 'x-at-Q' (find dx/dt from dQ/dt); *-at-Q first finds x",
    'x0': 'r or s at the instant',
    'rate': 'the given rate: dx/dt for Q-at-*, dQ/dt for x-at-*',
    'value_at_instant': 'Q(x0)',
    'answer': 'dQ/dt = Q\'(x0)*rate, or dx/dt = rate/Q\'(x0) (a float)',
    'answer_latex': 'the exact answer as LaTeX, e.g. 80\\pi',
}


def rr_shape_checks(m: dict[str, Any], *, mistake: bool = False) -> list[Check]:
    shape, kind = str(m.get('shape')), str(m.get('kind'))
    if shape not in SHAPE_Q or kind not in FINDS_Q | {'x-at-x', 'x-at-Q'}:
        return [('in', 'shape', list(SHAPE_Q)), ('in', 'kind', ['Q-at-x', 'Q-at-Q', 'x-at-x', 'x-at-Q'])]
    q = SHAPE_Q[shape]
    slope = f'at(deriv({q}, x, 1), {{x0}})'
    out: list[Check] = [('equal', 'value_at_instant', f'at({q}, {{x0}})')]
    out.append(('equal', 'answer', f'{slope}*{{rate}}' if kind in FINDS_Q else f'{{rate}}/{slope}'))
    if 'answer_latex' in m:
        out.append(('latex_equal', 'answer_latex', '{answer}'))
    if mistake:
        out += [('differs', 'shown_answer', '{answer}'), ('engine', 'b', '{answer}')]
    elif kind in GIVEN_Q:
        out += [('engine', 'a', '{x0}'), ('engine', 'b', '{answer}')]
    else:
        out.append(('engine', 'a', '{answer}'))
    return out


CARS_KEYS = {
    'kind': "'same' | 'later' (B leaves `delay` h after A) | 'head' (A had `head` km when B left)",
    'vA': 'speed of A (km/h)',
    'vB': 'speed of B (km/h)',
    'T': 'hours since A left (the instant)',
    'delay': 'hours B left after A',
    'head': 'km A had travelled when B left',
    'a': "A's distance = head + vA*T",
    'b': "B's distance = vB*(T - delay)",
    'c': 'distance between them = sqrt(a^2 + b^2) (part a)',
    'answer': 'dc/dt at the instant (part b)',
    'answer_latex': 'the exact answer as LaTeX',
}
# c as a function of time t (the variable here, not x); the answer is dc/dt at t = T
CARS_C = 'sqrt(({head} + {vA}*t)**2 + ({vB}*(t - {delay}))**2)'
CARS_CHECKS: list[Check] = [
    ('equal', 'a', '{head} + {vA}*{T}'),
    ('equal', 'b', '{vB}*({T} - {delay})'),
    ('equal', 'c', 'sqrt({a}**2 + {b}**2)'),
    ('derivative_at', 'answer', CARS_C, 't', '{T}'),
]


def ladder_checks(m: dict[str, Any]) -> list[Check]:
    return [
        ('equal', 'y2', '{L}**2 - {x0}**2'),
        ('derivative_at', 'answer', 'sqrt({L}**2 - ({x0} + {v}*t)**2)', 't', '0'),
        ('latex_equal', 'answer_latex', '{answer}'),
        ('engine', 'a', '{x0}' if m.get('by_height') else 'sqrt({y2})'),
        ('engine', 'b', '{answer}'),
    ]


CONE_KEYS = {
    'kind': "'ratio' (r = k h stated in words) | 'tank' | 'tank-rates' (k = R/H; tank-rates also asks dr/dt)",
    'k': 'r = k*h (a fraction string)',
    'H': 'full depth of the tank (0 for ratio)',
    'R': 'top radius of the tank (0 for ratio)',
    'diameter': 'the top size is stated as a diameter (R is still the radius)',
    'Q': 'dV/dt',
    'h0': 'depth at the instant',
    'answer': 'dh/dt = Q / (d/dh (pi/3 (k h)^2 h) at h0)',
    'answer_latex': 'the exact answer as LaTeX',
    'drdt': 'dr/dt = k * dh/dt (part c, tank-rates)',
    'error': 'the misconception shown',
    'shown_answer': "the student's (wrong) answer",
}
CONE_ANSWER = '{Q}/at(deriv(pi/3*({k}*x)**2*x, x, 1), {h0})'


def cone_checks(m: dict[str, Any], *, mistake: bool = False) -> list[Check]:
    out: list[Check] = [('equal', 'answer', CONE_ANSWER)]
    if m.get('kind') != 'ratio':
        out.append(('equal', 'k', '{R}/{H}'))
    if mistake:
        return out + [('differs', 'shown_answer', '{answer}'), ('engine', 'b', '{answer}')]
    return out + [
        ('equal', 'drdt', '{k}*{answer}'),
        ('latex_equal', 'answer_latex', '{answer}'),
        ('engine', 'a', '{k}*h'),
        ('engine', 'b', '{answer}'),
        ('engine?', 'c', '{drdt}'),
    ]


def value_at_point_checks(m: dict[str, Any]) -> list[Check]:
    fn = '{f}' if 'f' in m else '{y}'
    return [('derivative', 'second', fn, 2), ('equal', 'value', 'at({second}, {a})'), ('equal', 'answer', '{value}'), ('engine', 'a', '{answer}')]


PRODUCT_KEYS = {
    'f': 'the FIRST FACTOR f(x) (not the function: the function is f*g)',
    'g': 'the second factor g(x)',
    'fprime': "f'(x)",
    'gprime': "g'(x)",
    'answer': "d/dx (f*g), expanded",
}
PRODUCT_BASE: list[Check] = [('derivative', 'fprime', '{f}'), ('derivative', 'gprime', '{g}'), ('derivative', 'answer', '{f}*{g}')]

QUOTIENT_KEYS = {
    'num': 'the numerator f(x)',
    'den': 'the denominator g(x)',
    'fprime': "f'(x) (of the numerator)",
    'gprime': "g'(x) (of the denominator)",
    'answer': "h'(x) = d/dx (num/den), collected top over (g)^2",
}
QUOTIENT_BASE: list[Check] = [('derivative', 'fprime', '{num}'), ('derivative', 'gprime', '{den}'), ('derivative', 'answer', '{num}/{den}')]

CHAIN_KEYS = {
    'inner': 'g(x), the inside',
    'inner_prime': "g'(x)",
    'n': 'the power (outer f(u) = u^n)',
    'function': 'the function g(x)^n',
    'answer': 'd/dx g(x)^n',
}
CHAIN_BASE: list[Check] = [
    ('derivative', 'inner_prime', '{inner}'),
    ('equal', 'function', '{inner}**{n}'),
    ('derivative', 'answer', '{function}'),
]
OUTER_AT_INNER = '{n}*{inner}**({n} - 1)'

IMPLICIT_KEYS = {
    'lhs': 'left side of the curve, in x and y',
    'rhs': 'right side of the curve',
    'dydx': 'dy/dx = -F_x/F_y with F = lhs - rhs, as the top/bottom he gets',
}
IMPLICIT_BASE: list[Check] = [('equal', 'dydx', 'implicit({lhs}, {rhs})')]

DERIV_F_KEYS = {'f': 'the function', 'answer': "f'(x)"}
LATEX_WRONG = {'error': 'the misconception shown', 'shown_wrong': "the student's wrong line as LaTeX (not SymPy)"}
WORKSHEET_KEYS = {
    'parts': 'the part ids, e.g. "a,b,c"',
    'f': 'the parts\' functions joined by " ; " (session de-duplication only)',
    'f_*': 'the function of that part',
    'answer_*': "the derivative of that part's function (the part's answer)",
}
WORKSHEET_CHECKS: list[Check] = [('derivative', 'answer_<p>', '{f_<p>}'), ('engine', '<p>', '{answer_<p>}')]

SKILLS: dict[str, dict[str, Any]] = {
    # ----- first principles: meta in x and h -----
    FP + 'fxh': {
        'keys': {'f': 'f(x)', 'answer': 'f(x+h) expanded (NOT a derivative), vars x,h'},
        'checks': [('equal', 'answer', 'shift({f})'), ('engine', 'a', '{answer}')],
    },
    FP + 'poly-derivative': {
        'keys': {'f': 'f(x)', 'fxh': 'f(x+h) expanded (part a)', 'dq': '(f(x+h) - f(x))/h with one h divided out (part b)', 'answer': "f'(x) (part c)"},
        'checks': [
            ('equal', 'fxh', 'shift({f})'),
            ('equal', 'dq', '(shift({f}) - {f})/h'),
            ('derivative', 'answer', '{f}'),
            ('engine', 'a', '{fxh}'),
            ('engine', 'b', '{dq}'),
            ('engine', 'c', '{answer}'),
        ],
    },
    FP + 'root-derivative': {
        'keys': {
            'f': 'f(x) = c sqrt(ax + b)',
            'fxh': 'f(x+h)',
            'num': 'the numerator after multiplying by the conjugate (part a), vars x,h',
            'den': 'h*(f(x+h) + f(x)), the denominator kept as h(...)',
            'answer': "f'(x) (part b)",
        },
        'checks': [
            ('equal', 'fxh', 'shift({f})'),
            ('equal', '{num}/{den}', '(shift({f}) - {f})/h'),
            # num is part (a)'s graded answer: pin it (and den) to f, not only their ratio
            ('equal', 'num', 'shift({f})**2 - {f}**2'),
            ('equal', 'den', 'h*(shift({f}) + {f})'),
            ('derivative', 'answer', '{f}'),
            ('engine', 'a', '{num}'),
            ('engine', 'b', '{answer}'),
        ],
    },
    FP + 'slope-at-point': {
        'keys': {'f': 'f(x)', 'x0': 'the x-value a', 'fa': 'f(a) (a wrong answer: used f(a))', 'fprime': "f'(x) (part a)", 'answer': "f'(a) (part b)"},
        'checks': [
            ('derivative', 'fprime', '{f}'),
            ('equal', 'fa', 'at({f}, {x0})'),
            ('equal', 'answer', 'at({fprime}, {x0})'),
            ('engine', 'a', '{fprime}'),
            ('engine', 'b', '{answer}'),
        ],
    },
    FP + 'error-analysis': {
        'keys': {
            'f': 'f(x)',
            'error': 'the misconception planted in the work',
            'errorLine': 'the line number of the first error (part a)',
            'answer': "f'(x) (part b)",
            'correctLine': 'what the erroneous line should read (a step of the work: not checked)',
            'wrongLine': 'the erroneous line as shown (not checked)',
            'wrongAnswer': 'the final answer the error leads to',
        },
        'checks': [('derivative', 'answer', '{f}'), ('differs?', 'wrongAnswer', '{answer}'), ('engine', 'b', '{answer}')],
    },
    FP + 'notation': {
        'keys': {'f': 'f(x)', 'answer': "f'(x)", 'after': '(f(x+h) - f(x))/h after dividing out h (or after the conjugate): the line the parts ask about'},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'after', '(shift({f}) - {f})/h')],
    },
    # ----- power rule -----
    'mcv4u.power-rule.basic-polynomial': {'keys': WORKSHEET_KEYS, 'checks': WORKSHEET_CHECKS},
    'mcv4u.power-rule.negative-exponents': {'keys': WORKSHEET_KEYS, 'checks': WORKSHEET_CHECKS},
    'mcv4u.power-rule.roots': {'keys': WORKSHEET_KEYS, 'checks': WORKSHEET_CHECKS},
    'mcv4u.power-rule.mixed': {'keys': WORKSHEET_KEYS, 'checks': WORKSHEET_CHECKS},
    'mcv4u.power-rule.tangent-slope': {
        'keys': {
            'f': 'f(x)',
            'fprime': "f'(x)",
            'a': 'the x-value',
            'value': "f'(a) as a number",
            'fa': 'f(a) (a wrong answer)',
            'answer': "f'(a), exact (part a)",
            'answerPart': 'the part the answer belongs to',
        },
        'checks': [
            ('derivative', 'fprime', '{f}'),
            ('equal', 'value', 'at({fprime}, {a})'),
            ('equal', 'fa', 'at({f}, {a})'),
            ('equal', 'answer', '{value}'),
            ('in', 'answerPart', ['a']),
            ('engine', 'a', '{answer}'),
        ],
    },
    'mcv4u.power-rule.error-analysis': {
        'keys': {
            'f': 'f(x)',
            'error': 'the misconception shown',
            'answer': "f'(x) (part b)",
            'correct': "f'(x)",
            'shownWrong': "the student's (wrong) derivative",
            'answerPart': 'the part the answer belongs to',
            'if:*': 'what each wrong statement in part a would have produced (must differ from shownWrong)',
        },
        'checks': [
            ('derivative', 'answer', '{f}'),
            ('equal', 'correct', '{answer}'),
            ('differs', 'shownWrong', '{answer}'),
            ('differs', 'if:*', '{shownWrong}'),
            ('in', 'answerPart', ['b']),
            ('engine', 'b', '{answer}'),
        ],
    },
    'mcv4u.power-rule.notation': {
        'keys': {'f': 'f(x)', 'fprime': "f'(x)", 'expr': 'a power of x with a negative exponent (part b)', 'back': 'the same term (part b rewrites it with fractions and roots)'},
        'checks': [('derivative', 'fprime', '{f}'), ('equal', 'expr', '{back}')],
    },
    # ----- product rule: f and g are the FACTORS -----
    'mcv4u.product-rule.step-by-step': {
        'keys': {**PRODUCT_KEYS, 'part_a': "f'(x)", 'part_b': "g'(x)", 'part_c': "d/dx (f*g)"},
        'checks': PRODUCT_BASE
        + [('equal', 'part_a', '{fprime}'), ('equal', 'part_b', '{gprime}'), ('equal', 'part_c', '{answer}')]
        + [('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}'), ('engine', 'c', '{part_c}')],
    },
    'mcv4u.product-rule.differentiate': {'keys': PRODUCT_KEYS, 'checks': PRODUCT_BASE + [('engine', 'a', '{answer}')]},
    'mcv4u.product-rule.root': {
        'keys': {**PRODUCT_KEYS, 'part_a': "f'(x)", 'part_b': 'd/dx (f*g)'},
        'checks': PRODUCT_BASE + [('equal', 'part_a', '{fprime}'), ('equal', 'part_b', '{answer}'), ('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.product-rule.error-analysis': {
        'keys': {**PRODUCT_KEYS, 'error': 'the misconception shown', 'shown_wrong': "the student's (wrong) derivative", 'part_b': 'd/dx (f*g)'},
        'checks': PRODUCT_BASE + [('differs', 'shown_wrong', '{answer}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.product-rule.expand-collect': {
        'keys': {**PRODUCT_KEYS, 'start_line': "f'g + fg' before expanding", 'wrong_*': 'a wrong collected answer (a choice)'},
        'checks': PRODUCT_BASE + [('equal', 'start_line', '{answer}'), ('differs', 'wrong_*', '{answer}')],
    },
    # ----- quotient rule: num and den -----
    'mcv4u.quotient-rule.linear-over-quadratic': {
        'keys': {**QUOTIENT_KEYS, 'part_a': "f'(x)", 'part_b': "g'(x)", 'part_c': "h'(x)"},
        'checks': QUOTIENT_BASE
        + [('equal', 'part_a', '{fprime}'), ('equal', 'part_b', '{gprime}'), ('equal', 'part_c', '{answer}')]
        + [('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}'), ('engine', 'c', '{part_c}')],
    },
    'mcv4u.quotient-rule.differentiate': {'keys': QUOTIENT_KEYS, 'checks': QUOTIENT_BASE + [('engine', 'a', '{answer}')]},
    'mcv4u.quotient-rule.tangent-slope': {
        'keys': {
            **QUOTIENT_KEYS,
            'answer': "h'(a), a number (part a)",
            'derivative': "h'(x)",
            'a': 'the x-value',
            'value': "h'(a)",
            'h_of_a': 'h(a) (a wrong answer)',
            'part_a': "h'(a)",
        },
        'checks': [
            ('derivative', 'fprime', '{num}'),
            ('derivative', 'gprime', '{den}'),
            ('derivative', 'derivative', '{num}/{den}'),
            ('equal', 'value', 'at({derivative}, {a})'),
            ('equal', 'h_of_a', 'at({num}/{den}, {a})'),
            ('equal', 'part_a', '{value}'),
            ('equal', 'answer', '{value}'),
            ('engine', 'a', '{answer}'),
        ],
    },
    'mcv4u.quotient-rule.error-analysis': {
        'keys': {
            **QUOTIENT_KEYS,
            'error': 'the misconception shown',
            'shown_wrong': "the student's (wrong) answer",
            'shown_line': 'the line with the error, as shown (not checked)',
            'correct_line': "f'g - fg' over g^2, unexpanded",
            'part_b': "h'(x)",
        },
        'checks': QUOTIENT_BASE + [('differs', 'shown_wrong', '{answer}'), ('equal', 'correct_line', '{answer}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.quotient-rule.simplify': {
        'keys': {
            **QUOTIENT_KEYS,
            'collected': "h'(x) with the top collected (the right choice)",
            'start_line': 'where the student got to',
            'factor': "the signed common factor of the collected top's coefficients",
            'wrong_*': 'a wrong simplification (a choice)',
        },
        'checks': QUOTIENT_BASE + [('equal', 'collected', '{answer}'), ('equal', 'start_line', '{answer}'), ('content', 'factor', '{collected}'), ('differs', 'wrong_*', '{answer}')],
    },
    'mcv4u.quotient-rule.notation': {
        'keys': {**QUOTIENT_KEYS, 'correct_line': "f'g - fg' over g^2, unexpanded", 'expanded_line': 'the top expanded, not collected'},
        'checks': QUOTIENT_BASE + [('equal', 'correct_line', '{answer}'), ('equal', 'expanded_line', '{answer}')],
    },
    # ----- chain rule: inner**n -----
    'mcv4u.chain-rule.name-f-and-g': {
        'keys': {**CHAIN_KEYS, 'f_of_g_prime': "f'(g(x)) = n g(x)^(n-1): the OUTER derivative only (part b)"},
        'checks': CHAIN_BASE + [('equal', 'f_of_g_prime', OUTER_AT_INNER), ('equal', 'answer', '{f_of_g_prime}*{inner_prime}'), ('engine', 'b', '{f_of_g_prime}')],
    },
    'mcv4u.chain-rule.f-and-g': {
        'keys': {**CHAIN_KEYS, 'part_a': "f'(g(x))", 'part_b': "g'(x)", 'part_c': 'd/dx g(x)^n'},
        'checks': CHAIN_BASE
        + [('equal', 'part_a', OUTER_AT_INNER), ('equal', 'part_b', '{inner_prime}'), ('equal', 'part_c', '{answer}')]
        + [('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}'), ('engine', 'c', '{part_c}')],
    },
    'mcv4u.chain-rule.power-case': {'keys': CHAIN_KEYS, 'checks': CHAIN_BASE + [('engine', 'a', '{answer}')]},
    'mcv4u.chain-rule.rewrite': {
        'keys': {**CHAIN_KEYS, 'part_b': 'd/dx g(x)^n'},
        'checks': CHAIN_BASE + [('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.chain-rule.error-analysis': {
        'keys': {**CHAIN_KEYS, 'error': 'the misconception shown', 'shown_wrong': "the student's (wrong) derivative", 'part_b': 'd/dx g(x)^n'},
        'checks': CHAIN_BASE + [('differs', 'shown_wrong', '{answer}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    # ----- higher-order derivatives -----
    'mcv4u.higher-order-derivatives.second-derivative': {
        'keys': {'f': 'f(x)', 'part_a': "f'(x)", 'part_b': "f''(x)", 'answer': "f''(x)"},
        'checks': [('derivative', 'part_a', '{f}'), ('derivative', 'part_b', '{f}', 2), ('derivative', 'answer', '{f}', 2), ('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.higher-order-derivatives.third-derivative': {
        'keys': {'f': 'f(x)', 'part_a': "f'(x)", 'part_b': "f''(x)", 'part_c': "f'''(x)", 'answer': "f'''(x)"},
        'checks': [
            ('derivative', 'part_a', '{f}'),
            ('derivative', 'part_b', '{f}', 2),
            ('derivative', 'part_c', '{f}', 3),
            ('derivative', 'answer', '{f}', 3),
            ('engine', 'a', '{part_a}'),
            ('engine', 'b', '{part_b}'),
            ('engine', 'c', '{part_c}'),
        ],
    },
    'mcv4u.higher-order-derivatives.quotient-twice': {
        'keys': {'y': 'y as a quotient', 'part_a': "y'", 'part_b': "y''", 'answer': "y''"},
        'checks': [('derivative', 'part_a', '{y}'), ('derivative', 'part_b', '{y}', 2), ('equal', 'answer', '{part_b}'), ('engine', 'a', '{part_a}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.higher-order-derivatives.value-at-a-point': {
        'keys': {'f': 'f(x) (polynomial case)', 'y': 'y as a quotient (quotient case)', 'second': "f''(x) or y''", 'a': 'the x-value', 'value': "f''(a)", 'answer': "f''(a) (part a)"},
        'checks': [value_at_point_checks],
    },
    'mcv4u.higher-order-derivatives.notation': {
        'keys': {'f': 'f(x)', 'first': "f'(x)", 'second': "f''(x)", 'order': 'the order the question names (2 or 3)'},
        'checks': [('derivative', 'first', '{f}'), ('derivative', 'second', '{f}', 2), ('in', 'order', [2, 3])],
    },
    'mcv4u.higher-order-derivatives.error-analysis': {
        'keys': {'f': 'f(x)', 'first': "f'(x)", 'answer': "f''(x)", 'part_b': "f''(x)", 'error': 'the misconception shown', 'shown_wrong': "the student's (wrong) f''(x)"},
        'checks': [('derivative', 'first', '{f}'), ('derivative', 'answer', '{f}', 2), ('equal', 'part_b', '{answer}'), ('differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    # ----- implicit differentiation: x and y -----
    'mcv4u.implicit-differentiation.sum-of-powers': {
        'keys': {**IMPLICIT_KEYS, 'answer': 'dy/dx simplified', 'part_a': 'dy/dx simplified'},
        'checks': IMPLICIT_BASE + [('equal', 'answer', '{dydx}'), ('equal', 'part_a', '{answer}'), ('engine', 'a', '{part_a}')],
    },
    'mcv4u.implicit-differentiation.roots-and-fractions': {
        'keys': {**IMPLICIT_KEYS, 'answer': 'dy/dx simplified', 'part_a': 'dy/dx simplified'},
        'checks': IMPLICIT_BASE + [('equal', 'answer', '{dydx}'), ('equal', 'part_a', '{answer}'), ('engine', 'a', '{part_a}')],
    },
    'mcv4u.implicit-differentiation.products': {
        'keys': {**IMPLICIT_KEYS, 'answer': 'dy/dx simplified', 'part_a': 'dy/dx simplified'},
        'checks': IMPLICIT_BASE + [('equal', 'answer', '{dydx}'), ('equal', 'part_a', '{answer}'), ('engine', 'a', '{part_a}')],
    },
    'mcv4u.implicit-differentiation.slope-at-point': {
        'keys': {**IMPLICIT_KEYS, 'a': 'x of the point', 'b': 'y of the point', 'part_a': 'dy/dx simplified', 'slope': 'dy/dx at (a, b)', 'part_b': 'the slope', 'answer': 'the slope'},
        'checks': IMPLICIT_BASE
        + [
            ('equal', 'at2({lhs}, {a}, {b})', 'at2({rhs}, {a}, {b})'),
            ('equal', 'part_a', '{dydx}'),
            ('equal', 'slope', 'at2({dydx}, {a}, {b})'),
            ('equal', 'part_b', '{slope}'),
            ('equal', 'answer', '{slope}'),
            ('engine', 'a', '{part_a}'),
            ('engine', 'b', '{part_b}'),
        ],
    },
    'mcv4u.implicit-differentiation.tangent-line': {
        'keys': {
            **IMPLICIT_KEYS,
            'a': 'x of the point',
            'b': 'y of the point',
            'dydx_final': 'dy/dx simplified',
            'slope': 'dy/dx at (a, b) (part a)',
            'part_a': 'the slope',
            'line': 'the tangent as y = m x + k',
            'part_b': 'the tangent as y = m x + k (part b)',
            'A': 'standard form A x + B y + C = 0',
            'B': 'standard form',
            'C': 'standard form',
        },
        'checks': IMPLICIT_BASE
        + [
            ('equal', 'at2({lhs}, {a}, {b})', 'at2({rhs}, {a}, {b})'),
            ('equal', 'dydx_final', '{dydx}'),
            ('equal', 'slope', 'at2({dydx}, {a}, {b})'),
            ('equal', 'part_a', '{slope}'),
            ('equal', 'at({line}, {a})', '{b}'),
            ('equal', 'deriv({line}, x, 1)', '{slope}'),
            ('equal', 'line', '-({A}*x + {C})/({B})'),
            ('equal', 'part_b', '{line}'),
            ('engine', 'a', '{part_a}'),
            ('engine', 'b', '{part_b}'),
        ],
    },
    'mcv4u.implicit-differentiation.leibniz-layout': {
        'keys': {**IMPLICIT_KEYS, 'answer_a': 'the right Leibniz line as LaTeX (a choice label, not SymPy)', 'answer_b': 'the right differentiated line as LaTeX (a choice label)'},
        'checks': IMPLICIT_BASE,
    },
    'mcv4u.implicit-differentiation.error-analysis': {
        'keys': {**IMPLICIT_KEYS, **LATEX_WRONG, 'answer': 'dy/dx simplified', 'part_b': 'dy/dx simplified'},
        'checks': IMPLICIT_BASE + [('equal', 'answer', '{dydx}'), ('equal', 'part_b', '{answer}'), ('latex_differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    # ----- related rates: numbers, the formula lives in the table -----
    'mcv4u.related-rates.sphere-surface-area': {'keys': RR_KEYS, 'checks': [rr_shape_checks]},
    'mcv4u.related-rates.circle-square-area': {'keys': RR_KEYS, 'checks': [rr_shape_checks]},
    'mcv4u.related-rates.sphere-cube-volume': {'keys': RR_KEYS, 'checks': [rr_shape_checks]},
    'mcv4u.related-rates.balloon-mistake': {
        'keys': {**RR_KEYS, 'error': 'the misconception shown', 'shown_answer': "the student's (wrong) answer"},
        'checks': [lambda m: rr_shape_checks(m, mistake=True)],
    },
    'mcv4u.related-rates.two-cars': {'keys': CARS_KEYS, 'checks': CARS_CHECKS + [('latex_equal', 'answer_latex', '{answer}'), ('engine', 'a', '{c}'), ('engine', 'b', '{answer}')]},
    'mcv4u.related-rates.cars-mistake': {
        'keys': {**CARS_KEYS, 'error': 'the misconception shown', 'shown_answer': "the student's (wrong) answer"},
        'checks': CARS_CHECKS + [('latex_equal', 'answer_latex', '{answer}'), ('differs', 'shown_answer', '{answer}'), ('engine', 'b', '{answer}')],
    },
    'mcv4u.related-rates.ladder': {
        'keys': {
            'L': 'ladder length',
            'x0': "the base's distance from the wall",
            'y2': 'y^2 = L^2 - x0^2 at the instant',
            'v': 'dx/dt',
            'by_height': 'the height is given instead of x0 (part a then asks for x0)',
            'answer': 'dy/dt = -x0 v / y (part b)',
            'answer_latex': 'the exact answer as LaTeX',
        },
        'checks': [ladder_checks],
    },
    'mcv4u.related-rates.conical-tank': {'keys': CONE_KEYS, 'checks': [cone_checks]},
    'mcv4u.related-rates.cone-mistake': {'keys': CONE_KEYS, 'checks': [lambda m: cone_checks(m, mistake=True)]},
    # ----- the number e -----
    'mcv4u.number-e.rule': {'keys': {**WORKSHEET_KEYS}, 'checks': WORKSHEET_CHECKS},
    'mcv4u.number-e.composition': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'b', '{answer}')]},
    'mcv4u.number-e.leibniz': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'b', '{answer}')]},
    'mcv4u.number-e.product': {
        'keys': {**DERIV_F_KEYS, 'factored': "f'(x) with the common factor taken out (the right choice)"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'factored', '{answer}'), ('engine', 'a', '{answer}')],
    },
    'mcv4u.number-e.second-derivative': {
        'keys': {'f': 'the function', 'answer_a': "f'(x) (part a)", 'answer': "f''(x) (part b)", 'factored': "f''(x) factored"},
        'checks': [('derivative', 'answer_a', '{f}'), ('derivative', 'answer', '{f}', 2), ('equal', 'factored', '{answer}'), ('engine', 'a', '{answer_a}'), ('engine', 'b', '{answer}')],
    },
    'mcv4u.number-e.error-analysis': {
        'keys': {**DERIV_F_KEYS, **LATEX_WRONG},
        'checks': [('derivative', 'answer', '{f}'), ('latex_differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{answer}')],
    },
    # ----- b^x -----
    'mcv4u.b-to-the-x.rule': {'keys': {**WORKSHEET_KEYS}, 'checks': WORKSHEET_CHECKS},
    'mcv4u.b-to-the-x.chain': {
        'keys': {**DERIV_F_KEYS, 'part_b': "f'(x)"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.b-to-the-x.product': {
        'keys': {**DERIV_F_KEYS, 'factored': "f'(x) with the common factor taken out"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'factored', '{answer}'), ('engine', 'a', '{answer}')],
    },
    'mcv4u.b-to-the-x.triple-chain': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'a', '{answer}')]},
    'mcv4u.b-to-the-x.error-analysis': {
        'keys': {**DERIV_F_KEYS, **LATEX_WRONG},
        'checks': [('derivative', 'answer', '{f}'), ('latex_differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{answer}')],
    },
    # ----- log_b -----
    'mcv4u.log-b.rule': {'keys': {**WORKSHEET_KEYS}, 'checks': WORKSHEET_CHECKS},
    'mcv4u.log-b.chain': {
        'keys': {**DERIV_F_KEYS, 'part_b': "f'(x)"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.log-b.product-natural-logs': {
        'keys': {**DERIV_F_KEYS, 'natural': "f'(x) as one fraction over ln b (the right choice)"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'natural', '{answer}'), ('engine', 'a', '{answer}')],
    },
    'mcv4u.log-b.triple-chain': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'a', '{answer}')]},
    'mcv4u.log-b.error-analysis': {
        'keys': {**DERIV_F_KEYS, **LATEX_WRONG},
        'checks': [('derivative', 'answer', '{f}'), ('latex_differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{answer}')],
    },
    # ----- ln -----
    'mcv4u.ln.leibniz': {
        'keys': {**DERIV_F_KEYS, 'part_b': "f'(x)"},
        'checks': [('derivative', 'answer', '{f}'), ('equal', 'part_b', '{answer}'), ('engine', 'b', '{part_b}')],
    },
    'mcv4u.ln.chain': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'a', '{answer}')]},
    'mcv4u.ln.quotient': {
        'keys': {'f': 'h(x) = ln(a x^n) / (c x^m)', 'answer': "h'(x) (part b)", 'f_prime': "f'(x) of the TOP f = ln(a x^n) only (part a)"},
        'checks': [('derivative', 'answer', '{f}'), ('derivative', 'f_prime', 'top({f})'), ('engine', 'a', '{f_prime}'), ('engine', 'b', '{answer}')],
    },
    'mcv4u.ln.product-inside': {'keys': DERIV_F_KEYS, 'checks': [('derivative', 'answer', '{f}'), ('engine', 'b', '{answer}')]},
    'mcv4u.ln.error-analysis': {
        'keys': {**DERIV_F_KEYS, **LATEX_WRONG},
        'checks': [('derivative', 'answer', '{f}'), ('latex_differs', 'shown_wrong', '{answer}'), ('engine', 'b', '{answer}')],
    },
}

# ---------------------------------------------------------------------------
# --problems
# ---------------------------------------------------------------------------

_TEMPLATE_KEY = re.compile(r'\{([A-Za-z_][A-Za-z0-9_:-]*)\}')


class CheckError(Exception):
    pass


def meta_text(m: dict[str, Any], key: str) -> str:
    if key not in m:
        raise CheckError(f'meta has no {key!r}')
    v = m[key]
    if isinstance(v, bool):
        raise CheckError(f'meta {key!r} is a boolean')
    if isinstance(v, float):
        return repr(v)
    return str(v)


def fill(template: str, m: dict[str, Any]) -> str:
    return _TEMPLATE_KEY.sub(lambda mo: f'({meta_text(m, mo.group(1))})', template)


_KEY_NAME = re.compile(r'[A-Za-z_][A-Za-z0-9_:-]*')


def side(text: str, m: dict[str, Any], ctx: Ctx) -> sp.Expr:
    """A meta key name, or a template with {key}s."""
    if _KEY_NAME.fullmatch(text):
        return parse_in(meta_text(m, text), ctx)
    return parse_in(fill(text, m), ctx)


def expand_checks(specs: list[CheckSpec], m: dict[str, Any], part_ids: list[str]) -> list[Check]:
    out: list[Check] = []
    for spec in specs:
        items = spec(m) if callable(spec) else [spec]
        for c in items:
            if any('<p>' in str(a) for a in c):
                for p in part_ids:
                    out.append(tuple(a.replace('<p>', p) if isinstance(a, str) else a for a in c))
            elif c[0] in ('differs', 'equal') and '*' in str(c[1]) and '{' not in str(c[1]):
                keys = sorted(k for k in m if fnmatch.fnmatchcase(k, c[1]))
                out += [(c[0], k, *c[2:]) for k in keys]
            else:
                out.append(c)
    return out


def documented(key: str, docs: dict[str, str]) -> bool:
    return key in docs or key in COMMON_KEYS or any(('*' in d and fnmatch.fnmatchcase(key, d)) for d in docs)


def latex_value(text: str) -> sp.Expr:
    from sympy.parsing.latex import parse_latex  # needs antlr4-python3-runtime

    return board_constants(parse_latex(prep_latex(text)))


def reevaluate(e: sp.Basic) -> sp.Basic:
    """parse_latex builds unevaluated nodes (log(x, E), 2*(3*x)); rebuild them evaluated."""
    if not e.args:
        return e
    return e.func(*[reevaluate(a) for a in e.args])


def board_constants(expr: sp.Expr) -> sp.Expr:
    """parse_latex reads e and pi as plain symbols: make them Euler's number and pi."""
    return reevaluate(expr.xreplace({sp.Symbol('e'): sp.E, sp.Symbol('pi'): sp.pi}))


def engine_samples_check(sample: dict[str, Any], expected: sp.Expr, ctx: Ctx) -> tuple[bool, str]:
    kind = sample.get('kind')
    if kind == 'numeric':
        v = evaluate(expected, (), []) if not expected.free_symbols else None
        if v is None:
            return False, f'expected a number, got {expected}'
        ok = is_real(v) and close(v.real, float(sample['value']), REL_TOL)
        return ok, '' if ok else f'engine {sample["value"]} vs meta {v.real if is_real(v) else v}'
    if kind == 'expression':
        if sample.get('parseError'):
            return False, f'the engine could not read the answer ({sample["parseError"]})'
        names = list(sample.get('vars') or [])
        syms = tuple(symbol(n, ctx.positive and n in ('x', 'y')) for n in names)
        extra = expected.free_symbols - set(syms)
        if extra:
            return False, f'meta uses {sorted(str(s) for s in extra)}, the answer only {names}'
        compared = 0
        for point, value in zip(sample['points'], sample['values']):
            if value is None:
                continue
            v = evaluate(expected, syms, [point[n] for n in names])
            if v is None:
                return False, f'meta undefined at {point} where the engine gives {value}'
            if not is_real(v) or not close(v.real, float(value), REL_TOL):
                return False, f'at {point}: engine {value} vs meta {v.real if is_real(v) else v}'
            compared += 1
        if compared < 3:
            return False, f'only {compared} comparable points'
        return True, ''
    if kind in ('tuple', 'set'):
        return False, f'{kind} answers are not supported by the table yet'
    return False, f'no engine value for a {kind} part'


def run_check(c: Check, m: dict[str, Any], problem: dict[str, Any], ctx: Ctx) -> tuple[bool, str, str]:
    """(ok, how, message)."""
    kind = c[0]
    if kind == 'derivative':
        key, template = c[1], c[2]
        order = int(c[3]) if len(c) > 3 else 1
        var = symbol(c[4]) if len(c) > 4 else ctx.x
        f = side(template, m, ctx)
        got = side(key, m, ctx)
        d = sp.diff(f, var, order)
        ok, how = sym_equal(got, d)  # simplify(diff(f) - answer) == 0, else the sample points
        return ok, how, '' if ok else f'{key} = {got} but d^{order}/d{var}^{order} {f} = {sp.simplify(d)}'
    if kind == 'derivative_at':
        key, template, var_name, at_template = c[1], c[2], c[3], c[4]
        var = symbol(var_name)
        f = side(template, m, ctx)
        d = sp.diff(f, var).subs(var, side(at_template, m, ctx))
        got = side(key, m, ctx)
        ok, how = sym_equal(got, d)
        return ok, how, '' if ok else f'{key} = {got} but d/d{var_name} at {at_template} = {sp.nsimplify(d)}'
    if kind == 'equal':
        left, right = side(c[1], m, ctx), side(c[2], m, ctx)
        ok, how = sym_equal(left, right)
        return ok, how, '' if ok else f'{c[1]} = {left} but {c[2]} = {right}'
    if kind == 'differs?' and c[1] not in m:
        return True, 'skipped', ''
    if kind in ('differs', 'differs?'):
        left, right = side(c[1], m, ctx), side(c[2], m, ctx)
        same, _ = sym_equal(left, right)
        return (not same), '', '' if not same else f'{c[1]} = {left} should differ from {c[2]}'
    if kind in ('latex_equal', 'latex_differs'):
        try:
            left = latex_value(meta_text(m, c[1]))
        except Exception as e:  # unreadable LaTeX
            if kind == 'latex_differs':
                return True, 'skipped', ''
            return False, '', f'cannot read {c[1]} {m.get(c[1])!r}: {e}'
        right = side(c[2], m, ctx)
        left = left.subs({sp.Symbol(n): symbol(n, ctx.positive and n in ('x', 'y')) for n in ('x', 'y')})
        same, how = sym_equal(left, right)
        if kind == 'latex_equal':
            return same, how, '' if same else f'{c[1]} reads {left}, not {right}'
        return (not same), '', '' if not same else f'{c[1]} reads {left}, the right answer'
    if kind == 'content':
        key, template = c[1], c[2]
        expr = side(template, m, ctx)
        top = sp.fraction(expr)[0]
        poly = sp.Poly(sp.expand(top), ctx.x)
        coeffs = [sp.Integer(a) for a in poly.coeffs()]
        content = sp.gcd_list(coeffs)
        expected = content if coeffs[0] > 0 else -content
        got = side(key, m, ctx)
        ok = got == expected
        return ok, '', '' if ok else f'{key} = {got}, the signed content of the top {top} is {expected}'
    if kind == 'in':
        ok = m.get(c[1]) in c[2]
        return ok, '', '' if ok else f'{c[1]} = {m.get(c[1])!r} is not one of {c[2]}'
    if kind in ('engine', 'engine?'):
        pid, template = c[1], c[2]
        sample = next((s for s in problem.get('answerSamples', []) if s.get('partId') == pid), None)
        if sample is None:
            if kind == 'engine?':
                return True, 'skipped', ''
            return False, '', f'the problem has no part {pid!r}'
        expected = side(template, m, ctx)
        ok, msg = engine_samples_check(sample, expected, ctx)
        return ok, '', msg
    return False, '', f'unknown check {kind!r}'


def problem_label(p: dict[str, Any]) -> str:
    return f'{p.get("skillId")} d{p.get("difficulty")} seed {p.get("seed")}{" target " + p["target"] if p.get("target") else ""}'


def check_problem(p: dict[str, Any], rep: Report, skill_counts: dict[str, dict[str, int]]) -> None:
    if not isinstance(p, dict):
        rep.add('table', False, problem=repr(p)[:80], message='each problem must be an object')
        return
    sid = str(p.get('skillId'))
    sc = skill_counts.setdefault(sid, {'problems': 0, 'checks': 0, 'failed': 0})
    sc['problems'] += 1
    label = problem_label(p)
    spec = SKILLS.get(sid)
    m = p.get('meta')
    if spec is None:
        rep.add('table', False, problem=label, message=f'skill {sid} is not in check_answers.SKILLS: add its meta key meanings and checks')
        sc['failed'] += 1
        return
    if not isinstance(m, dict):
        rep.add('table', False, problem=label, message='problem has no meta')
        sc['failed'] += 1
        return
    for key in m:
        if not documented(key, spec['keys']):
            rep.add('table', False, problem=label, message=f'meta key {key!r} is not documented for {sid}')
            sc['failed'] += 1
    ctx = Ctx(positive=bool(m.get('positive')))
    part_ids = [s.get('partId') for s in p.get('answerSamples', [])]
    checks = expand_checks(spec['checks'], m, part_ids)
    covered = {c[1] for c in checks if c[0] in ('engine', 'engine?')}
    for s in p.get('answerSamples', []):
        if s.get('kind') != 'choice' and s.get('partId') not in covered:
            rep.add('table', False, problem=label, message=f'part {s.get("partId")} ({s.get("kind")}) has no engine check in the table')
            sc['failed'] += 1
    for c in checks:
        try:
            ok, how, msg = run_check(c, m, p, ctx)
        except (CheckError, ParseError) as e:
            ok, how, msg = False, '', str(e)
        except Exception as e:  # a SymPy failure is a failed check, never a pass
            ok, how, msg = False, '', f'{type(e).__name__}: {e}'
        if ok and how == 'skipped':  # unreadable wrong-answer LaTeX, or an optional part this problem lacks
            rep.skipped += 1
            continue
        sc['checks'] += 1
        if not ok:
            sc['failed'] += 1
        rep.add(c[0].rstrip('?'), ok, how, problem=label, spec=' '.join(str(a) for a in c[1:]), message=msg)


def run_problems(path: Path, report: dict[str, Any], *, quiet: bool = False) -> bool:
    data = load_json(path)
    problems = data.get('problems') if isinstance(data, dict) else data
    if not isinstance(problems, list):
        raise BadInput(f'{path}: expected {{"problems": [...]}} or a list of problems')
    rep = Report()
    skill_counts: dict[str, dict[str, int]] = {}
    started = time.time()
    with_meta = 0
    for i, p in enumerate(problems):
        if isinstance(p, dict) and p.get('meta'):
            with_meta += 1
        check_problem(p, rep, skill_counts)
        if not quiet and (i + 1) % 2000 == 0:
            print(f'  {i + 1}/{len(problems)} problems, {rep.failed} failed, {time.time() - started:.0f}s', flush=True)
    lessons = {p.get('lessonId') for p in problems if isinstance(p, dict) and p.get('lessonId')}
    summary = {
        'file': str(path),
        'problems': len(problems),
        'withMeta': with_meta,
        'skills': len(skill_counts),
        'lessons': len(lessons),
        'checks': rep.checks,
        'passed': rep.passed,
        'failed': rep.failed,
        'numericOnly': rep.numeric_only,
        'skippedChecks': rep.skipped,
        'byKind': rep.by_kind,
        'bySkill': skill_counts,
        'seconds': round(time.time() - started, 1),
    }
    report['problems'] = {**summary, 'failures': rep.failures}
    print(
        f'--problems {path.name}: {len(problems)} problems ({with_meta} with meta) from {len(skill_counts)} skills in {len(lessons)} lessons; '
        f'{rep.checks} checks, {rep.passed} passed, {rep.failed} failed ({rep.numeric_only} passed numerically only; {rep.skipped} not applicable), {summary["seconds"]}s'
    )
    for kind, k in sorted(rep.by_kind.items()):
        print(f'  {kind:14} passed {k["passed"]:6}  failed {k["failed"]:4}' + (f'  (numeric only {k["numeric_only"]})' if k['numeric_only'] else ''))
    print_failures(rep.failures)
    return rep.failed == 0


def print_failures(failures: list[dict[str, Any]]) -> None:
    for f in failures[:MAX_PRINTED_FAILURES]:
        print('  FAIL ' + ' | '.join(str(v) for v in f.values() if v not in ('', None)))
    if len(failures) > MAX_PRINTED_FAILURES:
        print(f'  ... {len(failures) - MAX_PRINTED_FAILURES} more in the --report file')


# ---------------------------------------------------------------------------
# LaTeX (board examples)
# ---------------------------------------------------------------------------


_LOG_HEAD = re.compile(r'\\ln(?![A-Za-z])|\\log_\{[^{}]*\}')
# a whole command (left as it is), or a variable letter / digit / closing bracket right before \ln or \log
_BEFORE_LOG = re.compile(r'(\\[A-Za-z]+|[A-Za-z0-9}\)])\s*(?=\\(?:ln|log)(?![A-Za-z]))')
# a whole command (left as it is), or a lone x, y or t right before ( or \left(
_VAR_PAREN = re.compile(r'(\\[A-Za-z]+)|([xyt])\s*(?=\(|\\left\()')


def _matching_paren(s: str, open_at: int) -> int | None:
    """Index of the ')' closing the '(' at open_at (\\left( and \\right) count as ( and ))."""
    depth = 0
    for i in range(open_at, len(s)):
        if s[i] == '(':
            depth += 1
        elif s[i] == ')':
            depth -= 1
            if depth == 0:
                return i
    return None


def _exponent_end(s: str, at: int) -> int | None:
    """s[at] is '^': the index just past its exponent ({...} or one character)."""
    i = at + 1
    while i < len(s) and s[i] == ' ':
        i += 1
    if i >= len(s):
        return None
    if s[i] != '{':
        return i + 1
    depth = 0
    for j in range(i, len(s)):
        depth += {'{': 1, '}': -1}.get(s[j], 0)
        if depth == 0:
            return j + 1
    return None


def _log_of_power(s: str) -> str:
    """\\ln(2x+1)^{3} and \\log_{4}\\left(4x+7\\right)^{2} are the log OF the power in this course (the
    generators' meta reads them so, like \\ln x^{2}); parse_latex alone would read (\\ln(2x+1))^{3}.
    A bare number stays a power of the log: \\ln(7)^{2} is (\\ln 7)^{2}."""
    i = 0
    while (mo := _LOG_HEAD.search(s, i)) is not None:
        i = mo.end()
        j = i
        while j < len(s) and s[j] == ' ':
            j += 1
        if s.startswith('\\left(', j):
            open_at = j + len('\\left')
        elif s.startswith('(', j):
            open_at = j
        else:
            continue
        close = _matching_paren(s, open_at)
        if close is None:
            continue
        k = close + 1
        while k < len(s) and s[k] == ' ':
            k += 1
        if k >= len(s) or s[k] != '^':
            continue
        exp_end = _exponent_end(s, k)
        if exp_end is None:
            continue
        inside = re.sub(r'\\[A-Za-z]+', '', s[open_at + 1 : close])
        if not re.search(r'[A-Za-z]', inside):
            continue
        s = s[:i] + '\\left(' + s[j : close + 1] + s[close + 1 : exp_end] + '\\right)' + s[exp_end:]
    return s


def prep_latex(s: str) -> str:
    """Board/MathLive LaTeX → what sympy's parse_latex reads the way the teacher (and the site) means it."""
    s = re.sub(r'\\[td]frac', r'\\frac', s)
    s = re.sub(r'\^\{\\prime\\prime\\prime\}|\^\{\\prime\\prime\}|\^\{\\prime\}|\\prime', lambda mo: "'" * max(1, mo.group(0).count('prime')), s)
    s = re.sub(r'\\[,;:! ]', ' ', s)
    s = s.replace('\\left.', '').replace('\\right.', '')
    # a bare \log is base 10 (the site's parser and the lessons: "log b means base 10"), not ln
    s = re.sub(r'\\log(?![A-Za-z_])', r'\\log_{10}', s)
    s = re.sub(r'\\log_([0-9A-Za-z])', r'\\log_{\1}', s)
    # "\ln 3\left(...\right)", "\ln 7(7^{2x})", "3\ln 7\cdot 7^{x}": ln of the bare number only (sympy
    # would swallow the rest); "\ln 8x" and "\ln 7^{x}" keep their whole argument
    s = re.sub(r'\\ln\s*(\d+(?:\.\d+)?)(?!\s*[\d.a-zA-Z^])', r'\\ln(\1)', s)
    s = re.sub(r'\\log_\{(\w+)\}\s*(\d+(?:\.\d+)?)(?!\s*[\d.a-zA-Z^])', r'\\log_{\1}(\2)', s)
    s = _log_of_power(s)
    # "2x\ln 4\cdot 4^{x^{2}}", "\frac{1}{3x\ln 7}": parse_latex drops the x before \ln of a number
    s = _BEFORE_LOG.sub(lambda mo: mo.group(0) if mo.group(1).startswith('\\') else mo.group(1) + ' \\cdot ', s)
    # "2x(3x-1)^{4}": parse_latex reads x( as a call of a function named x
    s = _VAR_PAREN.sub(lambda mo: mo.group(0) if mo.group(1) else mo.group(2) + ' \\cdot ', s)
    return s.strip()


def split_top(s: str, seps: tuple[str, ...]) -> list[str]:
    """Split on separators outside {...} and (...)."""
    out, depth, cur, i = [], 0, '', 0
    while i < len(s):
        ch = s[i]
        if ch in '{(':
            depth += 1
        elif ch in '})':
            depth -= 1
        if depth == 0:
            hit = next((sep for sep in seps if s.startswith(sep, i)), None)
            if hit is not None and not (hit.startswith('\\') and s[i + len(hit) : i + len(hit) + 1].isalpha()):
                out.append(cur)
                cur = ''
                i += len(hit)
                continue
        cur += ch
        i += 1
    out.append(cur)
    return out


def statements(latex: str) -> list[str]:
    s = re.sub(r'\\[,;:! ]', ' ', latex)  # LaTeX spacing, before splitting on , and ;
    s = re.sub(r'\\text\{[^{}]*\}|\\mathrm\{[^{}]*\}', ',', s)
    s = re.sub(r'\\approx[^,;]*', '', s)  # rounded values are not exact answers
    parts = split_top(s, ('\\qquad', '\\quad', ',', ';'))
    return [p.strip() for p in parts if p.strip()]


@dataclass
class Label:
    name: str  # the function letter (y, f, h, ...)
    order: int
    var: str  # differentiation variable
    at: str | None  # an evaluation point, e.g. y''(1)


_LABEL_PATTERNS = [
    # \frac{dy}{dx}, \frac{d^{2}y}{dx^{2}}, \frac{d^2y}{dx^2}
    (re.compile(r"^\\frac\{d(?:\^\{?(\d+)\}?)?\s*([A-Za-z])\}\{d\s*([A-Za-z])(?:\^\{?\d+\}?)?\}$"), 'leibniz'),
    # f'(x), y', y''(1), P'(x)
    (re.compile(r"^([A-Za-z])('+)(?:\((.+)\))?$"), 'prime'),
    # f^{(3)}(x)
    (re.compile(r"^([A-Za-z])\^\{\((\d+)\)\}(?:\((.+)\))?$"), 'paren'),
]


def derivative_label(seg: str) -> Label | None:
    s = re.sub(r'\s+', '', seg.replace('\\left(', '(').replace('\\right)', ')'))
    for rx, kind in _LABEL_PATTERNS:
        mo = rx.match(s)
        if not mo:
            continue
        if kind == 'leibniz':
            return Label(mo.group(2), int(mo.group(1) or 1), mo.group(3), None)
        if kind == 'prime':
            arg = mo.group(3)
            is_point = arg is not None and not re.fullmatch(r'[A-Za-z]', arg)
            return Label(mo.group(1), len(mo.group(2)), arg if arg and not is_point else 'x', arg if is_point else None)
        arg = mo.group(3)
        is_point = arg is not None and not re.fullmatch(r'[A-Za-z]', arg)
        return Label(mo.group(1), int(mo.group(2)), arg if arg and not is_point else 'x', arg if is_point else None)
    return None


@dataclass
class Definition:
    name: str | None  # None: an implicit relation F(x, y) = 0
    var: str
    expr: sp.Expr  # the function, or F = lhs - rhs for a relation


def analysis_symbols(expr: sp.Expr) -> sp.Expr:
    """Board maths: e is Euler's number; x and y are positive (roots and logs on their domain)."""
    return board_constants(expr).subs({sp.Symbol(n): symbol(n, True) for n in ('x', 'y')})


class Unreadable(ValueError):
    pass


_UNEVALUATED = (sp.Limit, sp.Derivative, sp.Integral)


def board_expr(latex: str) -> sp.Expr:
    """One side of a board line as a plain SymPy expression. A \\lim (or d/dx) line is evaluated;
    raises Unreadable when that leaves a limit, a derivative, an integral or an unknown function
    (f(x+h), a call SymPy can't evaluate), so the caller skips it instead of guessing."""
    from sympy.parsing.latex import parse_latex  # needs antlr4-python3-runtime

    expr = analysis_symbols(parse_latex(prep_latex(latex)))
    if not isinstance(expr, sp.Expr):
        raise Unreadable(f'not an expression ({type(expr).__name__})')
    if expr.has(*_UNEVALUATED):
        expr = expr.doit()
    left = sorted({type(a).__name__ for a in expr.atoms(*_UNEVALUATED)} | {str(a.func) for a in expr.atoms(AppliedUndef)})
    if left:
        raise Unreadable(f'contains {", ".join(left)}')
    return expr


def definitions(problem_latex: str) -> tuple[list[Definition], list[str]]:
    defs: list[Definition] = []
    notes: list[str] = []
    for st in statements(problem_latex):
        segs = split_top(st, ('=',))
        if len(segs) != 2:
            continue
        lhs, rhs = segs[0].strip(), segs[1].strip()
        mo = re.fullmatch(r'([A-Za-z])\s*(?:\(\s*([A-Za-z])\s*\))?', lhs)
        if derivative_label(lhs) is not None:
            continue
        try:
            if mo:
                defs.append(Definition(mo.group(1), mo.group(2) or 'x', board_expr(rhs)))
            else:
                F = board_expr(lhs) - board_expr(rhs)
                if {s.name for s in F.free_symbols} >= {'x', 'y'}:
                    defs.append(Definition(None, 'x', F))
        except Exception as e:
            notes.append(f'could not read {st!r}: {type(e).__name__}{": " + str(e) if isinstance(e, Unreadable) else ""}')
    return defs, notes


def check_statement(st: str, defs: list[Definition]) -> dict[str, Any]:
    """One board statement: 'checked', 'failed' or 'skipped' (with a reason). Never raises."""
    try:
        return _check_statement(st, defs)
    except Exception as e:  # a SymPy failure: say so, never pass it and never stop the run
        return {'latex': st, 'status': 'skipped', 'reason': f'cannot check: {type(e).__name__}'}


def _check_statement(st: str, defs: list[Definition]) -> dict[str, Any]:
    segs = [s.strip() for s in split_top(st, ('=',))]
    out: dict[str, Any] = {'latex': st}
    if len(segs) < 2:
        return {**out, 'status': 'skipped', 'reason': 'not an equation'}
    idx = next((i for i in (0, len(segs) - 1) if derivative_label(segs[i])), None)
    if idx is None:
        return {**out, 'status': 'skipped', 'reason': 'the left side is not a derivative of the function'}
    label = derivative_label(segs[idx])
    assert label is not None
    values = [s for i, s in enumerate(segs) if i != idx]
    d = next((df for df in defs if df.name == label.name), None)
    if d is None and len([df for df in defs if df.name]) == 1 and label.name in ('y',):
        d = next(df for df in defs if df.name)
    if d is None and label.name == 'y' and label.var == 'x':
        d = next((df for df in defs if df.name is None), None)
    if d is None:
        return {**out, 'status': 'skipped', 'reason': f'no function {label.name} defined in the problem'}
    var = symbol(label.var, label.var in ('x', 'y'))
    if d.name is None:
        if label.order != 1:
            return {**out, 'status': 'skipped', 'reason': 'higher derivative of an implicit relation'}
        x, y = symbol('x', True), symbol('y', True)
        expected = -sp.diff(d.expr, x) / sp.diff(d.expr, y)
    else:
        if var not in d.expr.free_symbols:
            return {**out, 'status': 'skipped', 'reason': f'{label.name} is not given as a function of {label.var}'}
        expected = sp.diff(d.expr, var, label.order)
    if label.at is not None:
        try:
            expected = expected.subs(var, board_expr(label.at))
        except Exception:
            return {**out, 'status': 'skipped', 'reason': f'cannot read the point {label.at!r}'}
    results = []
    for v in values:
        try:
            got = board_expr(v)
        except Exception as e:
            results.append({'segment': v, 'ok': None, 'reason': f'unreadable: {type(e).__name__}{": " + str(e) if isinstance(e, Unreadable) else ""}'})
            continue
        try:
            ok, how = sym_equal(got, expected)
        except Exception as e:
            results.append({'segment': v, 'ok': None, 'read': str(got), 'reason': f'cannot compare: {type(e).__name__}'})
            continue
        row: dict[str, Any] = {'segment': v, 'ok': ok, 'how': how, 'read': str(got)}
        if not ok:
            try:
                row['expected'] = str(sp.simplify(expected))
            except Exception:
                row['expected'] = str(expected)
        results.append(row)
    out['segments'] = results
    if any(r['ok'] is False for r in results):
        return {**out, 'status': 'failed'}
    # "checks every = segment": one it could not read leaves the statement unchecked, even when
    # another segment passed (a wrong last line must never hide behind a right first one)
    unread = [r['segment'] for r in results if r['ok'] is None]
    if unread:
        return {**out, 'status': 'skipped', 'reason': 'unreadable segment(s): ' + '; '.join(unread)}
    return {**out, 'status': 'checked'}


def check_example(file: str, ex: dict[str, Any]) -> dict[str, Any]:
    defs, notes = definitions(str(ex['problem_latex']))
    sts = [check_statement(st, defs) for st in statements(str(ex['final_answer_latex']))]
    if any(s['status'] == 'failed' for s in sts):
        status = 'failed'
    elif any(s['status'] == 'checked' for s in sts):
        status = 'checked'
    else:
        status = 'skipped'
    return {
        'file': file,
        'title': ex.get('title'),
        'problem_latex': ex['problem_latex'],
        'final_answer_latex': ex['final_answer_latex'],
        'status': status,
        # a checked example with lines it could not check: those lines need checking by hand
        'skippedStatements': sum(1 for s in sts if s['status'] == 'skipped'),
        'statements': sts,
        **({'notes': notes} if notes else {}),
    }


def run_analysis(paths: list[Path], report: dict[str, Any]) -> bool:
    files: list[tuple[Path, list[Any]]] = []
    bad: list[str] = []
    for path in paths:  # read every file first: bad input checks nothing
        try:
            data = load_json(path)
        except BadInput as e:
            bad.append(str(e))
            continue
        examples = data.get('examples') if isinstance(data, dict) else None
        if not isinstance(examples, list):
            bad.append(f'{path}: expected an object with an "examples" list')
            continue
        files.append((path, examples))
    if bad:
        raise BadInput('; '.join(bad))
    rows: list[dict[str, Any]] = []
    for path, examples in files:
        for ex in examples:
            if isinstance(ex, dict) and ex.get('problem_latex') and ex.get('final_answer_latex'):
                try:
                    rows.append(check_example(path.name, ex))
                except Exception as e:  # never stop the run: the example is unchecked, and says why
                    rows.append({'file': path.name, 'title': ex.get('title'), 'problem_latex': ex['problem_latex'], 'final_answer_latex': ex['final_answer_latex'],
                                 'status': 'skipped', 'skippedStatements': 0, 'statements': [], 'notes': [f'cannot check: {type(e).__name__}']})
    counts = {k: sum(1 for r in rows if r['status'] == k) for k in ('checked', 'skipped', 'failed')}
    partly = sum(1 for r in rows if r['status'] == 'checked' and r['skippedStatements'])
    st_counts = {k: sum(1 for r in rows for s in r['statements'] if s['status'] == k) for k in ('checked', 'skipped', 'failed')}
    report['analysis'] = {'files': len(paths), 'examples': len(rows), **counts, 'checkedWithSkippedLines': partly, 'statements': st_counts, 'results': rows}
    print(
        f'--analysis: {len(paths)} files, {len(rows)} examples: {counts["checked"]} checked ({partly} with lines skipped), {counts["skipped"]} skipped, {counts["failed"]} failed '
        f'(statements: {st_counts["checked"]} checked, {st_counts["skipped"]} skipped, {st_counts["failed"]} failed)'
    )
    for r in rows:
        if r['status'] == 'failed':
            for s in r['statements']:
                if s['status'] == 'failed':
                    wrong = [g for g in s['segments'] if g['ok'] is False]
                    print(f'  FAIL {r["file"]}: {r["problem_latex"]} | {s["latex"]} | ' + '; '.join(f'{g["segment"]} reads {g["read"]}, expected {g.get("expected")}' for g in wrong))
        if r['status'] == 'skipped':
            reasons = sorted({s.get('reason', '') for s in r['statements']}) or r.get('notes', [])
            print(f'  skipped {r["file"]}: {r["final_answer_latex"]} ({"; ".join(reasons)})')
        else:  # checked or failed, with lines it could not check: name each one to check by hand
            for s in r['statements']:
                if s['status'] == 'skipped':
                    print(f'  partly skipped {r["file"]}: {s["latex"]} ({s.get("reason", "")})')
    return counts['failed'] == 0


# ---------------------------------------------------------------------------
# --job
# ---------------------------------------------------------------------------

JOB_KINDS = ('derivative', 'equal', 'value')


def job_parse(text: Any, var: sp.Symbol, field_name: str) -> sp.Expr:
    if isinstance(text, bool) or not isinstance(text, (str, int, float)):
        raise ParseError(f'{field_name} must be a string')
    s = str(text)
    if len(s) > MAX_JOB_STRING:
        raise ParseError(f'{field_name} is longer than {MAX_JOB_STRING} characters')
    local = dict(SAFE_FUNCTIONS)
    local[var.name] = var
    expr = safe_parse(s, local, transforms=JOB_TRANSFORMS, max_len=MAX_JOB_STRING)
    # "3x" is 3*x, but "xsin(x)", "ax" or "xe^x" become made-up names (xsin, ax, xe) that would only
    # give a puzzling mismatch. Single letters (a, b, k) stay: they are constants on purpose.
    unknown = sorted({s.name for s in expr.free_symbols if s.name != var.name and len(s.name) > 1})
    if unknown:
        name = unknown[0]
        raise ParseError(f'unknown name {name!r} in {field_name}: put a space or * between the letters, as in {_split_example(name)}')
    calls = sorted({str(a.func) for a in expr.atoms(AppliedUndef)})
    if calls:
        raise ParseError(f'unknown function {calls[0]!r} in {field_name}')
    return expr


_KNOWN_WORDS = sorted((k for k in SAFE_FUNCTIONS if len(k) > 1), key=len, reverse=True)


def _split_example(name: str) -> str:
    """xsin -> x*sin(...), ax -> a*x."""
    for w in _KNOWN_WORDS:
        if name.endswith(w) and len(name) > len(w):
            return '*'.join(name[: -len(w)]) + '*' + w + ('' if w == 'pi' else '(...)')
    return '*'.join(name)


def check_pair(i: int, pair: Any) -> dict[str, Any]:
    if not isinstance(pair, dict):
        return {'index': i, 'ok': False, 'message': 'each pair must be an object'}
    label = str(pair.get('label') or f'#{i + 1}')[:MAX_JOB_STRING]
    out: dict[str, Any] = {'index': i, 'label': label, 'kind': pair.get('kind')}
    try:
        kind = pair.get('kind')
        if kind not in JOB_KINDS:
            raise ParseError(f'kind must be one of {", ".join(JOB_KINDS)}')
        var_name = str(pair.get('var') or 'x')
        if not re.fullmatch(r'[A-Za-z]', var_name):
            raise ParseError('var must be a single letter')
        var = symbol(var_name, bool(pair.get('positive')))
        f = job_parse(pair.get('f'), var, 'f')
        answer = job_parse(pair.get('answer'), var, 'answer')
        at = job_parse(pair['at'], var, 'at') if pair.get('at') not in (None, '') else None
        if at is not None and at.free_symbols:
            raise ParseError('at must be a number')
        if kind == 'derivative':
            order = int(pair.get('order') or 1)
            if not 1 <= order <= 5:
                raise ParseError('order must be 1 to 5')
            expected = sp.diff(f, var, order)
        else:
            expected = f
        if at is not None and kind != 'equal':
            expected = expected.subs(var, at)
        ok, how = sym_equal(answer, expected)
        shown = sp.simplify(expected)
        if shown.is_polynomial(var):
            shown = sp.expand(shown)
        out.update({'ok': ok, 'how': how, 'expected': str(shown), 'answer': str(answer)})
        if not ok:
            out['message'] = f'{label}: {answer} is not {shown}'
    except ParseError as e:
        out.update({'ok': False, 'message': f'{label}: {e}'})
    except Exception as e:
        out.update({'ok': False, 'message': f'{label}: {type(e).__name__}: {e}'})
    return out


def run_job(path: Path, report: dict[str, Any]) -> bool:
    data = load_json(path)
    pairs = data.get('answers') if isinstance(data, dict) else data
    if not isinstance(pairs, list):
        raise BadInput(f'{path}: expected a list of pairs or {{"answers": [...]}}')
    results = [check_pair(i, p) for i, p in enumerate(pairs[:MAX_JOB_PAIRS])]
    if len(pairs) > MAX_JOB_PAIRS:
        results.append({'index': MAX_JOB_PAIRS, 'ok': False, 'message': f'at most {MAX_JOB_PAIRS} pairs'})
    passed = sum(1 for r in results if r['ok'])
    failed = len(results) - passed
    report['job'] = {'file': str(path), 'pairs': len(pairs), 'passed': passed, 'failed': failed, 'results': results}
    print(f'--job {path.name}: {len(pairs)} pairs, {passed} passed, {failed} failed')
    for r in results:
        if not r['ok']:
            print(f'  FAIL {r.get("message")}')
    return failed == 0


# ---------------------------------------------------------------------------


def main(argv: list[str] | None = None) -> int:
    # captured or piped output is cp1252 on Windows: a label like "P′(x)" must not crash the run
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8', errors='replace')  # type: ignore[union-attr]
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description='SymPy answer checks (see the module docstring).')
    ap.add_argument('--problems', type=Path, help='problems.json from site/scripts/export-problems.ts')
    ap.add_argument('--analysis', type=Path, nargs='+', help='media/analysis/*.json files')
    ap.add_argument('--job', type=Path, help="an admin job's board examples (answers.json)")
    ap.add_argument('--report', type=Path, help='write the full JSON report here')
    ap.add_argument('--quiet', action='store_true', help='no progress lines')
    args = ap.parse_args(argv)
    if not (args.problems or args.analysis or args.job):
        ap.error('give --problems, --analysis or --job')
    report: dict[str, Any] = {'version': 1}
    modes: list[tuple[str, Any, Callable[[], bool]]] = [
        ('problems', args.problems, lambda: run_problems(args.problems, report, quiet=args.quiet)),
        ('analysis', args.analysis, lambda: run_analysis(args.analysis, report)),
        ('job', args.job, lambda: run_job(args.job, report)),
    ]
    ok, bad_input, crashed, finished = True, False, False, False
    try:
        for name, given, run in modes:
            if not given:
                continue
            files = [str(p) for p in given] if isinstance(given, list) else str(given)
            try:
                ok = run() and ok
            except BadInput as e:
                bad_input = True
                report[name] = {'file': files, 'error': str(e)}
                print(f'--{name}: bad input: {e}', file=sys.stderr)
            except Exception as e:  # a bug in the checker: say so apart from a failed check
                crashed = True
                report[name] = {'file': files, 'error': f'internal error: {type(e).__name__}: {e}'}
                traceback.print_exc()
        finished = True
    finally:
        # always written, even when a mode crashed or printing failed, so a caller never loses it
        report['ok'] = finished and ok and not bad_input and not crashed
        if args.report:
            args.report.parent.mkdir(parents=True, exist_ok=True)
            args.report.write_text(json.dumps(report, indent=1, ensure_ascii=False), encoding='utf-8')
    if crashed:
        return 3
    if bad_input:
        return 2
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
