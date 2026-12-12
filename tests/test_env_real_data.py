"""Tests for skills/env/skills/env-real-data: the check, the local statistics helper and the visual report."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKILL = os.path.join(ROOT, "skills", "env", "skills", "env-real-data")
CHECK = os.path.join(SKILL, "scripts", "check_real_data.py")
STATS = os.path.join(SKILL, "scripts", "collect_stats.py")
EXAMPLES = os.path.join(SKILL, "scripts", "examples")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def save(path, data):
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh)


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def run(*args):
    return subprocess.run([sys.executable, *args], capture_output=True, text=True)


class EnvRealDataTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="env-real-data-")
        for name in ("passing-example", "passing-example-local", "failing-example"):
            shutil.copytree(os.path.join(EXAMPLES, name), os.path.join(self.tmp, name))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def app(self, name):
        return os.path.join(self.tmp, name)

    def test_passing_example_passes_and_writes_the_report(self):
        html = os.path.join(self.tmp, "passing.html")
        r = run(CHECK, "--app", self.app("passing-example"), "--html", html)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("PASS", r.stdout)
        self.assertIn("Local collection against the seed", r.stdout)
        page = read(html)
        self.assertIn("✓ PASS", page)
        self.assertIn("Real share by record kind and month", page)

    def test_failing_example_names_each_problem(self):
        html = os.path.join(self.tmp, "failing.html")
        r = run(CHECK, "--app", self.app("failing-example"), "--html", html)
        self.assertEqual(r.returncode, 1)
        for expected in ("months below 80% real", "below 80% real across all its records",
                         "no local collection statistics", "fewer than 5 records", "phone numbers outside 555-01xx",
                         "email addresses outside example/test domains", "links outside example/test hosts",
                         "no collection date", "no selection rule"):
            self.assertIn(expected, r.stdout)
        self.assertIn("✕ FAIL", read(html))

    def test_relabelled_record_without_a_page_hash_fails(self):
        labels = os.path.join(self.app("passing-example"), "evidence", "data", "labels.json")
        data = load(labels)
        first = next(k for k, v in data.items() if v.get("label") == "real")
        data[first].pop("page_sha256")
        save(labels, data)
        r = run(CHECK, "--app", self.app("passing-example"))
        self.assertEqual(r.returncode, 1)
        self.assertIn("lack source_id or page_sha256", r.stdout)

    def test_clock_far_from_the_collection_fails(self):
        path = os.path.join(self.app("passing-example"), "evidence", "data", "real-data.json")
        man = load(path)
        man["clocks"] = {f: "2027-06-01T09:00:00-07:00" for f in man["seed_files"]}
        save(path, man)
        r = run(CHECK, "--app", self.app("passing-example"))
        self.assertEqual(r.returncode, 1)
        self.assertIn("more than 31 days from every collection date", r.stdout)

    def test_collect_stats_writes_the_local_collection_and_finds_a_leak(self):
        local = self.app("passing-example-local")
        args = ("--app", self.app("passing-example"), "--raw", local, "--parsed", os.path.join(local, "parsed.jsonl"))
        r = run(STATS, *args, "--write")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        man = load(os.path.join(self.app("passing-example"), "evidence", "data", "real-data.json"))
        venues = next(x for x in man["local_collection"] if x["kind"] == "venues")
        self.assertEqual(venues["records"], 1240)
        self.assertEqual(sum(venues["by_source"].values()), venues["records"])
        self.assertIn("venues", man["local_distributions"])
        self.assertEqual(man["leak_scan"]["hits"], 0)
        seed = os.path.join(self.app("passing-example"), "fixtures", "evaluation.json")
        s = load(seed)
        s["data"]["venues"][0]["description"] = "Once called Realname Bistro 5."
        save(seed, s)
        r = run(STATS, *args)
        self.assertEqual(r.returncode, 1)
        self.assertIn("1 found in the seed", r.stdout)


if __name__ == "__main__":
    unittest.main()
