"""Run with the pinned Playwright dependency; CI requires these real-browser regressions."""
import contextlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'skills/env/skills/gui-layout-compare/scripts'))
from playwright.async_api import async_playwright
from layout_compare import evaluate
from layout_facts import FACTS, measure


def page_html(style='', inner_style=''):
    paragraphs = ''.join(f'<p>Article paragraph {i} has enough text to measure its layout.</p>' for i in range(18))
    return ('<!doctype html><style>body{margin:0}main{padding:40px}p{font:16px Arial;margin:10px 0}</style>'
            f'<main style="{style}"><section style="{inner_style}">{paragraphs}</section></main>')


class BrowserChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.playwright = await async_playwright().start()
        channel = os.environ.get('LAYOUT_BROWSER_CHANNEL', 'chromium')
        self.launch = {'channel': channel} if channel != 'chromium' else {}
        self.browser = await self.playwright.chromium.launch(headless=True, **self.launch)
        self.page = await self.browser.new_page(viewport={'width': 1336, 'height': 950})

    async def asyncTearDown(self):
        await self.browser.close()
        await self.playwright.stop()

    async def get_facts(self, html):
        await self.page.set_content(html)
        return await self.page.evaluate(FACTS)

    async def test_transparent_ancestors_produce_blank_candidate_score(self):
        reference = await self.get_facts(page_html())
        for style, inner in [('opacity:0', ''), ('opacity:.2', 'opacity:.2')]:
            with self.subTest(style=style, inner=inner):
                candidate = await self.get_facts(page_html(style, inner))
                self.assertIsNone(candidate['content'])
                self.assertIsNone(candidate['cards'])
                self.assertIsNone(candidate['rows'])
                report, summary = evaluate({'page': reference}, {'page': candidate})
                self.assertEqual(report['page']['score'], 0)
                self.assertEqual(summary['status'], 'fail')

    async def test_visible_override_of_visibility_hidden_still_counts(self):
        reference = await self.get_facts(page_html())
        candidate = await self.get_facts(page_html('visibility:hidden', 'visibility:visible'))
        self.assertEqual(candidate['content'], reference['content'])
        self.assertEqual(evaluate({'page': reference}, {'page': candidate})[1]['average'], 1)

    async def test_capture_keeps_failed_pages_and_noncolliding_screenshots(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); shots = root / 'shots'; shots.mkdir()
            url = 'data:text/html,' + quote(page_html())
            jobs = [('checkout/confirmation', url), ('checkout:confirmation', url),
                    ('load-failure', (root / 'not-present.html').as_uri()),
                    ('click-failure', url), ('bot-check', 'data:text/html,<title>Verify you are human</title>')]
            channel = 'chrome' if self.launch.get('channel') == 'chrome' else 'chromium'
            with contextlib.redirect_stdout(io.StringIO()):
                result = await measure(jobs, 1336, 950, channel, 0,
                                       clicks={'click-failure': ['Missing control']}, shots=(str(shots), 'shots'))
            self.assertEqual(set(result), {name for name, _ in jobs})
            for name in ['load-failure', 'click-failure', 'bot-check']:
                self.assertIn('measurement_error', result[name])
            image_paths = [result[name]['shot'] for name in ['checkout/confirmation', 'checkout:confirmation']]
            self.assertEqual(len(set(image_paths)), 2)
            for relative in image_paths:
                self.assertTrue((root / relative).read_bytes().startswith(b'\xff\xd8'))
            _, summary = evaluate(result, json.loads(json.dumps(result)))
            self.assertEqual(summary['expected_pairs'], 5)
            self.assertEqual(summary['scored_pages'], 2)
            self.assertEqual(summary['status'], 'incomplete')


if __name__ == '__main__':
    unittest.main(verbosity=2)
