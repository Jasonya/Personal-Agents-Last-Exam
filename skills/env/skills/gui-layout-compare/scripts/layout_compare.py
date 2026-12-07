#!/usr/bin/env python3
"""Score each candidate page against its reference page from their measured structure, and pass or fail the run.

    python3 layout_compare.py REFERENCE.json CANDIDATE.json [--title TITLE] [--report DIR | --no-report]
                              [--pass-mark 0.5] [--ceiling 0.97] [--json] [--quiet]

Both files are written by layout_facts.py. Pages are paired by NAME. Missing, failed or unscored pairs make the
run incomplete; the average of the scored pairs remains available but is not a passing result.

Each page gets a score from 0 to 1: 0 is a blank page, and 1 is as alike as two real pages of one type. The run
passes when every requested pair is scored and the average reaches --pass-mark (default 0.5).

It prints each page's score and structure table, then the average and the verdict, and writes the report page
(layout_report.py) to DIR/index.html, by default report/ beside REFERENCE.json.

How a page's score is made. Thirteen structure facts can be compared: the top bar, the side rail, the columns, the
content column, the card grid, the list rows and the share of pictures (see layout_facts.py). Each counts the same.
Only the structures that at least one of the two pages has are compared:

    on both pages     agreement = 1 - |candidate - reference| / the larger of the two, floored at 0. For the content
                      start the divisor is at least 100 px, and for the picture share at least 0.10, so a small
                      difference in a margin or in a few small pictures does not count in full.
    on one page only  agreement 0: a side rail one page has and the other does not is a difference
    on neither        not compared

The similarity is the mean agreement; a blank page has none of the reference's structures, so it scores 0. The score
is the similarity divided by the ceiling (--ceiling, default 0.97, how alike two real pages of one type with
different content usually are), capped at 1. A reference that shows no content column, card grid or list is
unscored. Colours and type sizes are listed beside the facts but not scored: nearly every page agrees on them.

A hint, not part of the score: when a candidate page scores higher against another reference page than against its
own, the pair may show different pages, and the output says so.
"""
import argparse
import json
import os
import re
import sys

VERSION = 9
# The scored structure facts, in reading order: the frame, the content, the repeated blocks, the pictures.
# None is a structure the page does not have.
LAYOUT = [
    ("top_h", "top bar height", lambda f: f["top"]["h"] or None),
    ("side_w", "side rail width", lambda f: f["side"]["w"] or None),
    ("cols", "columns", lambda f: f["columns"]["n"] if f["columns"]["n"] >= 2 else None),
    ("col_w", "widest column", lambda f: f["columns"]["w"] if f["columns"]["n"] >= 2 else None),
    ("content_x", "content starts at", lambda f: f["content"]["x"] if f["content"] else None),
    ("content_w", "content width", lambda f: f["content"]["w"] if f["content"] else None),
    ("cards", "cards across", lambda f: f["cards"]["cols"] if f["cards"] else None),
    ("card_w", "card width", lambda f: f["cards"]["w"] if f["cards"] else None),
    ("card_h", "card height", lambda f: f["cards"]["h"] if f["cards"] else None),
    ("row_w", "list row width", lambda f: f["rows"]["w"] if f["rows"] else None),
    ("row_h", "list row height", lambda f: f["rows"]["h"] if f["rows"] else None),
    ("row_cells", "cells per row", lambda f: f["rows"]["cells"] if f["rows"] else None),
    ("pictures", "picture share", lambda f: f["pictures"] or None),
]
SCALE = {"content_x": 100, "pictures": 0.1}
# Listed, not scored.
STYLE = [
    ("top_bg", "top bar colour", lambda f: f["top"].get("bg")),
    ("page_bg", "page colour", lambda f: f["palette"].get("page_bg")),
    ("text", "text colour", lambda f: f["palette"].get("text")),
    ("body_px", "body text size", lambda f: f["type"].get("body_px")),
    ("heading_px", "heading size", lambda f: f["type"].get("heading_px")),
]
COLOURS = {"top_bg", "page_bg", "text"}
PASS_MARK = 0.5
CEILING = 0.97


def rgb(s):
    if not isinstance(s, str):
        return None
    n = [float(x) for x in re.findall(r"[\d.]+", s)]
    if len(n) < 3 or (len(n) > 3 and n[3] == 0):  # fully transparent is not a colour: the page shows through
        return None
    return n[:3]


def agree(key, cand, ref):
    if key in COLOURS:
        a, b = rgb(cand), rgb(ref)
        if a is None or b is None:
            return None
        return max(0.0, 1 - sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5 / (255 * 3 ** 0.5))
    if cand is None and ref is None:
        return None
    if cand is None or ref is None:
        return 0.0
    big = max(abs(cand), abs(ref), SCALE.get(key, 0))
    return 1.0 if big == 0 else max(0.0, 1 - abs(cand - ref) / big)


def shows_layout(f):
    return bool(f.get("content") or f.get("cards") or f.get("rows"))


def similarity(cand, ref):
    """(similarity or None when the reference shows no content, per-fact rows, per-style rows); a fact neither page
    has gets agree None and is not compared"""
    rows, style = [], []
    for out, facts in ((rows, LAYOUT), (style, STYLE)):
        for k, label, get in facts:
            a = agree(k, get(cand), get(ref))
            out.append({"key": k, "label": label, "candidate": get(cand), "reference": get(ref),
                        "agree": None if a is None else round(a, 4)})
    compared = [r["agree"] for r in rows if r["agree"] is not None]
    if not shows_layout(ref) or not compared:
        return None, rows, style
    return round(sum(compared) / len(compared), 4), rows, style


def score_page(cand, ref, ceiling=CEILING):
    """(score or None, similarity, per-fact rows, per-style rows)"""
    s, rows, style = similarity(cand, ref)
    return (None if s is None else round(min(1.0, s / ceiling), 4)), s, rows, style


def evaluate(ref, cand, pass_mark=PASS_MARK, ceiling=CEILING):
    """per-page report and the run's summary"""
    names = sorted(set(ref) | set(cand))
    report = {}
    for name in names:
        reference, candidate = ref.get(name, {}), cand.get(name, {})
        issues = []
        for side, pages in (("reference", ref), ("candidate", cand)):
            if name not in pages:
                issues.append(f"missing {side} page")
            elif pages[name].get("measurement_error"):
                issues.append(f"{side} measurement failed: {pages[name]['measurement_error']}")
        if issues:
            score, s, rows, style = None, None, [], []
        else:
            score, s, rows, style = score_page(candidate, reference, ceiling)
            if score is None:
                issues.append("the reference shows no content column, card grid or list")
        others = [(v, o) for o in ref if o != name and score is not None and not ref[o].get("measurement_error")
                  for v in [score_page(candidate, ref[o], ceiling)[0]]
                  if v is not None]
        best = max(others) if others else None
        more_alike = None
        if score is not None and best is not None and best[0] > score:
            more_alike = {"reference": best[1], "score": best[0]}
        report[name] = {"score": score, "similarity": s, "ceiling": ceiling, "more_alike": more_alike,
                        "unscored_reason": "; ".join(issues) if issues else None,
                        "rows": rows, "style": style,
                        "shots": {"reference": reference.get("shot"), "candidate": candidate.get("shot")},
                        "urls": {"reference": reference.get("url"), "candidate": candidate.get("url")}}
    scored = [n for n in names if report[n]["score"] is not None]
    unscored = [n for n in names if report[n]["score"] is None]
    average = round(sum(report[n]["score"] for n in scored) / len(scored), 4) if scored else None
    complete = bool(names) and not unscored
    passed = complete and average is not None and average >= pass_mark
    summary = {"pass_mark": pass_mark, "ceiling": ceiling, "scored_pages": len(scored), "average": average,
               "expected_pairs": len(names), "unscored_pages": unscored, "complete": complete,
               "pass": passed, "status": "incomplete" if not complete else "pass" if passed else "fail",
               "reference_only": sorted(set(ref) - set(cand)), "candidate_only": sorted(set(cand) - set(ref))}
    return report, summary


def show(key, v):
    if v is None:
        return "-"
    if key in COLOURS:
        m = rgb(v)
        return "#%02x%02x%02x" % tuple(int(x) for x in m) if m else "transparent"
    if key == "pictures":
        return "%d%%" % round(v * 100)
    if key == "side_w":
        return "%d left" % v if v > 0 else "%d right" % -v
    return f"{v + 0:g}"


def load(path):
    def unique_keys(pairs):
        value = {}
        for key, item in pairs:
            if key in value:
                raise ValueError(f"duplicate JSON key: {key}")
            value[key] = item
        return value

    with open(path) as fh:
        try:
            d = json.load(fh, object_pairs_hook=unique_keys)
        except ValueError as e:
            sys.exit(f"{path}: {e}")
    old = [n for n, f in d.items() if f.get("facts_version") != VERSION]
    if old:
        sys.exit(f"{path}: {', '.join(old)} measured by an older layout_facts.py; measure again")
    return d


def main():
    ap = argparse.ArgumentParser(description="Score candidate pages against reference pages.")
    ap.add_argument("reference", help="facts of the original pages (layout_facts.py output)")
    ap.add_argument("candidate", help="facts of the pages under test (layout_facts.py output)")
    ap.add_argument("--pass-mark", type=float, default=PASS_MARK, help="average page score that passes")
    ap.add_argument("--ceiling", type=float, default=CEILING, help="similarity of two real pages of one type")
    ap.add_argument("--json", action="store_true", help="print the full report as JSON")
    ap.add_argument("--quiet", action="store_true", help="one line per page, no fact table")
    ap.add_argument("--title", default="Reference and candidate pages", help="title of the report page")
    ap.add_argument("--report", metavar="DIR", help="where to write the report page (default: report/ by REFERENCE)")
    ap.add_argument("--no-report", action="store_true", help="do not write the report page")
    a = ap.parse_args()
    report, summary = evaluate(load(a.reference), load(a.candidate), a.pass_mark, a.ceiling)
    if not a.no_report:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from layout_report import build
        out = a.report or os.path.join(os.path.dirname(os.path.abspath(a.reference)), "report")
        print("report:", build(a.reference, a.candidate, out, a.title, a.pass_mark, a.ceiling), file=sys.stderr)
    if a.json:
        print(json.dumps({"pages": report, **summary}, indent=1))
        return
    for name, r in report.items():
        if r["score"] is None:
            print(f"\n{name}   unscored: {r['unscored_reason']}")
            continue
        print(f"\n{name}   {r['score']:.2f}  (similarity {r['similarity']:.3f}, ceiling {r['ceiling']:.2f})")
        if r["more_alike"]:
            print(f"   more alike the reference page {r['more_alike']['reference']} ({r['more_alike']['score']:.2f}):"
                  " check that this pair shows the same page")
        if a.quiet:
            continue
        print(f"   {'fact':19} {'candidate':>10} {'reference':>10}  agree")
        neither = []
        for row in r["rows"]:
            if row["agree"] is None:
                neither.append(row["label"])
                continue
            bar = "#" * round(row["agree"] * 20)
            c, r_ = show(row["key"], row["candidate"]), show(row["key"], row["reference"])
            print(f"   {row['label']:19} {c:>10} {r_:>10}  {row['agree'] * 100:4.0f}%  {bar}")
        if neither:
            print(f"   on neither page (not compared): {', '.join(neither)}")
        print("   style, not scored: " + "; ".join(
            f"{s['label']} {show(s['key'], s['candidate'])} / {show(s['key'], s['reference'])}" for s in r["style"]))
    for k in ("reference_only", "candidate_only"):
        if summary[k]:
            print(f"\n{k.replace('_', ' ')} (not compared): {', '.join(summary[k])}")
    avg = "-" if summary["average"] is None else f"{summary['average']:.2f}"
    print(f"\naverage {avg} over {summary['scored_pages']} page(s), pass mark {summary['pass_mark']:.2f}"
          f"  ->  {summary['status']}")


if __name__ == "__main__":
    main()
