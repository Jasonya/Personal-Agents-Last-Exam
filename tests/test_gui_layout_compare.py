"""Regression checks for the layout tool's evidence and coverage, using only the stdlib."""
import copy
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import unittest
import zlib

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / 'skills/env/skills/gui-layout-compare/scripts'
sys.path.insert(0, str(SCRIPTS))
from layout_compare import evaluate, load, score_page
from layout_facts import parse_jobs, shot_name
from layout_report import build


def facts(**updates):
    value = {'facts_version': 9, 'url': 'https://example.test/page', 'viewport': 1336,
             'scroll_h': 950, 'top': {'h': 0, 'bg': None}, 'side': {'w': 0},
             'columns': {'n': 1, 'w': 800}, 'content': {'x': 40, 'w': 800},
             'cards': None, 'rows': None, 'pictures': 0,
             'type': {'body_px': 16, 'heading_px': None},
             'palette': {'page_bg': 'rgb(255, 255, 255)', 'text': 'rgb(0, 0, 0)'}}
    value.update(updates)
    return value


def png(rgb):
    def chunk(kind, data):
        return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', 1, 1, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b'\0' + bytes(rgb))) + chunk(b'IEND', b''))


class LayoutComparisonTests(unittest.TestCase):
    def test_existing_identity_and_blank_scores_are_preserved(self):
        reference = facts()
        self.assertEqual(score_page(reference, reference)[0], 1)
        self.assertEqual(score_page(facts(content=None), reference)[0], 0)
        _, summary = evaluate({'home': reference}, {'home': copy.deepcopy(reference)})
        self.assertEqual(summary['status'], 'pass')
        self.assertTrue(summary['complete'])

    def test_complete_different_pages_still_fail_on_score(self):
        _, summary = evaluate({'home': facts()}, {'home': facts(content=None)})
        self.assertTrue(summary['complete'])
        self.assertEqual(summary['status'], 'fail')
        self.assertEqual(summary['average'], 0)

    def test_missing_candidate_cannot_hide_behind_one_perfect_page(self):
        report, summary = evaluate({name: facts() for name in ['home', 'checkout', 'confirmation']},
                                   {'home': facts()})
        self.assertEqual(summary['average'], 1)
        self.assertFalse(summary['pass'])
        self.assertEqual(summary['status'], 'incomplete')
        self.assertEqual(summary['expected_pairs'], 3)
        self.assertEqual(summary['scored_pages'], 1)
        self.assertEqual(summary['reference_only'], ['checkout', 'confirmation'])
        self.assertEqual(report['checkout']['unscored_reason'], 'missing candidate page')

    def test_missing_reference_is_also_incomplete(self):
        report, summary = evaluate({'home': facts()}, {'home': facts(), 'checkout': facts()})
        self.assertEqual(summary['status'], 'incomplete')
        self.assertEqual(report['checkout']['unscored_reason'], 'missing reference page')

    def test_failed_capture_on_both_sides_keeps_the_expected_pair(self):
        failed = {'facts_version': 9, 'url': 'https://example.test/checkout',
                  'measurement_error': 'control not found'}
        report, summary = evaluate({'home': facts(), 'checkout': failed},
                                   {'home': facts(), 'checkout': copy.deepcopy(failed)})
        self.assertEqual(summary['status'], 'incomplete')
        self.assertEqual(summary['expected_pairs'], 2)
        self.assertEqual(summary['unscored_pages'], ['checkout'])
        self.assertIn('reference measurement failed', report['checkout']['unscored_reason'])
        self.assertIn('candidate measurement failed', report['checkout']['unscored_reason'])

    def test_empty_and_unscorable_runs_are_incomplete(self):
        for reference, candidate in [({}, {}), ({'page': facts(content=None)}, {'page': facts()})]:
            with self.subTest(reference=reference):
                _, summary = evaluate(reference, candidate)
                self.assertEqual(summary['status'], 'incomplete')
                self.assertIsNone(summary['average'])
                self.assertFalse(summary['pass'])

    def test_duplicate_names_and_empty_parts_are_rejected(self):
        for values in [['home=https://example.test/one', 'home=https://example.test/two'],
                       ['=https://example.test'], ['home=']]:
            with self.subTest(values=values), self.assertRaises(ValueError):
                parse_jobs(values)
        self.assertEqual(parse_jobs(['page=https://example.test/?a=b']),
                         [('page', 'https://example.test/?a=b')])

    def test_duplicate_cli_name_leaves_existing_output_untouched(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'facts.json'
            output.write_text('existing evidence')
            result = subprocess.run([sys.executable, str(SCRIPTS / 'layout_facts.py'), str(output),
                                     'home=file:///one.html', 'home=file:///two.html'], capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('duplicate page NAME', result.stderr)
            self.assertEqual(output.read_text(), 'existing evidence')

    def test_duplicate_names_in_imported_facts_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'facts.json'
            entry = json.dumps(facts())
            source.write_text('{"home":' + entry + ',"home":' + entry + '}')
            with self.assertRaisesRegex(SystemExit, 'duplicate JSON key: home'):
                load(source)

    def test_sanitized_and_unicode_names_keep_distinct_screenshot_paths(self):
        names = ['checkout/confirmation', 'checkout:confirmation', '支付', '确认']
        paths = [shot_name(name) for name in names]
        self.assertEqual(len(set(paths)), len(names))
        for name, filename in zip(names, paths):
            self.assertEqual(filename, shot_name(name))
            self.assertEqual(os.path.basename(filename), filename)
            self.assertRegex(filename, r'^[A-Za-z0-9._-]+\.jpg$')

    def test_html_displays_missing_names_and_incomplete_verdict(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            reference = root / 'reference.json'; candidate = root / 'candidate.json'
            reference.write_text(json.dumps({name: facts() for name in ['home', 'checkout', 'confirmation']}))
            candidate.write_text(json.dumps({'home': facts()}))
            output = build(str(reference), str(candidate), str(root / 'report'), 'Review', .5, .97)
            page = Path(output).read_text()
            self.assertIn('>Incomplete</div>', page)
            self.assertNotIn('>Pass</div>', page)
            for name in ['checkout', 'confirmation']:
                self.assertIn(f'<h3>{name}</h3>', page)
            self.assertIn('missing candidate page', page)
            self.assertIn('1 of 3 requested pairs', page)

    def test_html_keeps_images_with_equal_basenames_separate(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            reference = {}
            images = [png((255, 0, 0)), png((0, 0, 255))]
            for (name, image) in zip(['list', 'detail'], images):
                folder = root / name; folder.mkdir()
                (folder / 'page.png').write_bytes(image)
                reference[name] = facts(shot=f'{name}/page.png')
            ref_path = root / 'reference.json'; cand_path = root / 'candidate.json'
            ref_path.write_text(json.dumps(reference)); cand_path.write_text(json.dumps(reference))
            output = build(str(ref_path), str(cand_path), str(root / 'report'), 'Images', .5, .97)
            sources = re.findall(r'<img src="(shots/ref-[^"]+)"', Path(output).read_text())
            self.assertEqual(len(set(sources)), 2)
            self.assertEqual({(root / 'report' / src).read_bytes() for src in sources}, set(images))


if __name__ == '__main__':
    unittest.main()
