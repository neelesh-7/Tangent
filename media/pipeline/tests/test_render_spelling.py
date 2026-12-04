"""Tests for the Canadian spelling of render.py's captions (stdlib unittest). Nothing is rendered.

Run from the repo root:  python media/pipeline/tests/test_render_spelling.py

Whisper writes US spellings; render.py's captions (and the transcript under the video, built from
them) are Canadian. The rule is US_FORMS in site/src/spelling.test.ts, the check every caption file
must pass: these tests read it, so WORD_FIXES fixes exactly the words it bans.
"""

from __future__ import annotations

import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
PIPELINE = HERE.parent
REPO = PIPELINE.parents[1]
SPELLING_TEST = REPO / 'site' / 'src' / 'spelling.test.ts'
sys.path.insert(0, str(PIPELINE))
import render  # noqa: E402


def us_forms() -> list[str]:
    """The patterns of US_FORMS in site/src/spelling.test.ts (one quoted string a line)."""
    text = SPELLING_TEST.read_text(encoding='utf-8')
    block = re.search(r'const US_FORMS = \[\r?\n(.*?)\r?\n\]', text, re.S)
    if block is None:
        raise AssertionError(f'no US_FORMS list in {SPELLING_TEST}')
    forms = []
    for line in block.group(1).splitlines():
        m = re.match(r"\s*'((?:[^'\\]|\\.)*)',?", line)  # the last one may have no comma
        if m:
            forms.append(re.sub(r'\\(.)', r'\1', m.group(1)))
    return forms


def expand(pattern: str) -> set[str]:
    """Every word a pattern made of letters, (?:a|b) groups and ? matches (all US_FORMS uses)."""
    pos = 0

    def alternatives() -> set[str]:
        nonlocal pos
        out = sequence()
        while pos < len(pattern) and pattern[pos] == '|':
            pos += 1
            out |= sequence()
        return out

    def sequence() -> set[str]:
        nonlocal pos
        words = {''}
        while pos < len(pattern) and pattern[pos] not in '|)':
            if pattern.startswith('(?:', pos):
                pos += 3
                part = alternatives()
                if pos >= len(pattern) or pattern[pos] != ')':
                    raise ValueError(f'no closing bracket in {pattern!r}')
                pos += 1
            elif pattern[pos].isalpha():
                part = {pattern[pos]}
                pos += 1
            else:
                raise ValueError(f'expand() does not know {pattern[pos]!r} in {pattern!r}: teach it')
            if pos < len(pattern) and pattern[pos] == '?':
                pos += 1
                part = part | {''}
            words = {w + p for w in words for p in part}
        return words

    words = alternatives()
    if pos != len(pattern):
        raise ValueError(f'unmatched bracket in {pattern!r}')
    return words


FORMS = us_forms()
US = re.compile(r'\b(?:' + '|'.join(FORMS) + r')\b', re.I)  # the site test's check, as Python
BANNED = set().union(*(expand(f) for f in FORMS))

# Canadian already, or other words: whole-word matching leaves them as they are
KEEP = ('parameters parameter diameter diameters perimeter speedometer thermometer metre metres kilometre kilometres '
        'centimetre centimetres millimetres litre litres colour colours coloured favourite neighbourhood behaviour '
        'centre centres centred fibre grey defence travelled travelling traveller labelled modelled modelling '
        'cancelled totalled equalled funnelled rigour rigorous humorous honorary laborious vaporize recognize '
        'memorize visualize minimize optimize analyze practice practiced practicing travel label model cancel total '
        'level equal funnel tunnel channel signal fuel dial meteor metric geometry symmetry centrifugal x dx').split()


class Rule(unittest.TestCase):
    def test_the_site_rule_is_read(self) -> None:
        self.assertGreaterEqual(len(FORMS), 8)
        self.assertGreater(len(BANNED), 300)
        for word in ('kilometers', 'centimeter', 'meters', 'liters', 'traveled', 'labeled', 'favorite', 'color',
                     'center', 'gray', 'neighborhood', 'behavior', 'canceled', 'modeled', 'totaled', 'fiber', 'defense'):
            self.assertIn(word, BANNED)
            self.assertTrue(US.fullmatch(word), word)

    def test_word_fixes_holds_exactly_the_words_the_site_bans(self) -> None:
        self.assertEqual(sorted(set(render.WORD_FIXES) - BANNED), [], 'fixed but not banned by site/src/spelling.test.ts')
        self.assertEqual(sorted(BANNED - set(render.WORD_FIXES)), [], 'banned by site/src/spelling.test.ts but not fixed')

    def test_every_fix_is_canadian(self) -> None:
        for us, ca in render.WORD_FIXES.items():
            with self.subTest(us=us):
                self.assertEqual((us, ca), (us.lower(), ca.lower()))
                self.assertNotEqual(us, ca)
                self.assertIsNone(US.search(ca), f'{us} -> {ca} is still a US form')
                self.assertFalse(ca.startswith(('practice', 'practi' + 's')), ca)  # "practice" is never touched
                self.assertFalse(us.endswith(('ize', 'ized', 'izing', 'ise', 'ised', 'ising')), us)

    def test_the_real_words_are_spelled_right(self) -> None:
        want = {
            'meter': 'metre', 'meters': 'metres', 'kilometers': 'kilometres', 'centimeter': 'centimetre',
            'millimeters': 'millimetres', 'liter': 'litre', 'milliliters': 'millilitres', 'color': 'colour',
            'colored': 'coloured', 'colorful': 'colourful', 'favorite': 'favourite', 'favorable': 'favourable',
            'behavior': 'behaviour', 'behavioral': 'behavioural', 'neighborhood': 'neighbourhood', 'rigor': 'rigour',
            'center': 'centre', 'centers': 'centres', 'centered': 'centred', 'centering': 'centring',
            'maneuvering': 'manoeuvring', 'fiber': 'fibre', 'gray': 'grey', 'grayish': 'greyish',
            'defense': 'defence', 'offenses': 'offences', 'traveled': 'travelled', 'traveling': 'travelling',
            'travelers': 'travellers', 'labeled': 'labelled', 'labeling': 'labelling', 'modeled': 'modelled',
            'modeling': 'modelling', 'canceled': 'cancelled', 'canceling': 'cancelling', 'totaled': 'totalled',
            'equaled': 'equalled', 'leveled': 'levelled', 'funneled': 'funnelled', 'fueled': 'fuelled',
        }
        self.assertEqual({us: render.WORD_FIXES[us] for us in want}, want)


class FixWord(unittest.TestCase):
    def test_every_banned_word_is_fixed_in_every_case(self) -> None:
        for word in sorted(BANNED):
            for shown in (word, word.capitalize(), word.upper()):
                with self.subTest(word=shown):
                    fixed = render.fix_word(shown)
                    self.assertNotEqual(fixed, shown)
                    self.assertIsNone(US.search(fixed), fixed)

    def test_whole_words_only(self) -> None:
        for word in KEEP:
            with self.subTest(word=word):
                self.assertEqual(render.fix_word(word), word)
        self.assertEqual(render.fix_word('parametersmeters'), 'parametersmeters')  # one word, not "meters"

    def test_capitals_and_punctuation_are_kept(self) -> None:
        cases = {
            'kilometers': 'kilometres',
            'Kilometers,': 'Kilometres,',
            'METERS.': 'METRES.',
            '"Color"': '"Colour"',
            '(centimeters)?': '(centimetres)?',
            "meter's": "metre's",
            '30-kilometer': '30-kilometre',
            'centimeters/second': 'centimetres/second',
            'well-labeled': 'well-labelled',
            ' traveled': ' travelled',
            'Traveled...': 'Travelled...',
            'Parameters,': 'Parameters,',
            'Diameter.': 'Diameter.',
            '20': '20',
            '': '',
        }
        self.assertEqual({w: render.fix_word(w) for w in cases}, cases)


class Captions(unittest.TestCase):
    """captions() runs every Whisper word through fix_word."""

    SAID = ('So it traveled 30 kilometers, as I labeled. Meters? Not my favorite unit; the parameters, the '
            'diameter and the perimeter. Practice the gray CENTER.')

    def test_the_captions_are_canadian(self) -> None:
        words = [{'start': 0.5 + 0.3 * k, 'end': 0.7 + 0.3 * k, 'word': f' {w}', 'p': 0.9} for k, w in enumerate(self.SAID.split())]
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            (work / 'clip').mkdir()
            (work / 'clip' / 'transcript.json').write_text(json.dumps({'duration': 20.0, 'segments': [
                {'start': 0.5, 'end': words[-1]['end'], 'text': self.SAID, 'words': words}]}), encoding='utf-8')
            edl = {'id': 'v', 'segments': [{'clip': 'clip', 'in': 0.0, 'out': 20.0}]}
            with mock.patch.object(render, 'WORK', work):
                vtt = render.captions(edl)
        text = [line for line in vtt.split('\n')[1:] if line and '-->' not in line]
        said = ' '.join(text)
        self.assertEqual(said, 'So it travelled 30 kilometres, as I labelled. Metres? Not my favourite unit; the parameters, '
                               'the diameter and the perimeter. Practice the grey CENTRE.')
        self.assertEqual([line for line in text if US.search(line)], [])


if __name__ == '__main__':
    unittest.main()
