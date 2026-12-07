#!/usr/bin/env python3
"""Write a report page that shows each reference page next to its candidate page, with the scores.

layout_compare.py calls build() when it scores. The facts come from layout_facts.py, measured with --shots so that
the page can show the two sides' pictures. The output folder gets index.html and a shots/ folder with copies of the
pictures. Open index.html in a browser; the page loads nothing from elsewhere.

From the top, the page shows the verdict (pass, fail or incomplete, and the average), every page's score against the pass
mark, and one card per page: the reference and the candidate side by side, scrolling together, its score, and the
structure facts of both sides with their agreement; folded, the colours and type sizes, which are not scored.

A file:// page is shown by its file name only, so local paths do not end up in the report.
"""
import datetime
import hashlib
import html
import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout_compare import evaluate, load, show  # noqa: E402

E = html.escape

CSS = """
:root{--plane:#ebe9e4;--card:#fcfcfb;--ink:#0b0b0b;--ink2:#52514e;--muted:#898781;--grid:#e1e0d9;--track:#e9e8e3;
--series:#2a78d6;--good:#0a6b0a;--bad:#9c2020;--warn:#7a5200;
--shadow:0 1px 2px rgba(20,19,15,.05),0 10px 26px -16px rgba(20,19,15,.18)}
*{box-sizing:border-box}
body{margin:0;background:var(--plane);color:var(--ink);font:14.5px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",
system-ui,sans-serif}
a{color:inherit}
.wrap{max-width:1240px;margin:0 auto;padding:28px 24px 64px}
.micro{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:650}
.head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin:0 0 18px}
.head h1{font-size:17px;margin:2px 0 0;font-weight:700}
.head .meta{font-size:12.5px;color:var(--ink2);text-align:right}
.card{background:var(--card);border-radius:12px;box-shadow:var(--shadow);padding:20px 22px;margin:0 0 18px}
.hero{display:grid;grid-template-columns:1.55fr 1fr;gap:18px;margin:0 0 18px}
.hero .card{margin:0}
.big{font-size:60px;font-weight:750;letter-spacing:-.03em;line-height:1;margin:10px 0 10px}
.big.good{color:var(--good)}.big.bad{color:var(--bad)}.big.warn{color:var(--warn)}
.lede{font-size:16px;margin:0 0 6px;font-weight:600}
.note{font-size:12.5px;color:var(--ink2);margin:6px 0 0}
.kpis{display:grid;grid-template-columns:1fr 1fr;gap:16px 18px}
.kpi .num{font-size:32px;font-weight:720;letter-spacing:-.02em;line-height:1.1;margin-top:4px}
.kpi .sub{font-size:12.5px;color:var(--ink2)}
.chip{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:2px 10px;font-size:12.5px;
font-weight:650;white-space:nowrap}
.chip.good{color:var(--good);background:color-mix(in srgb,var(--good) 14%,var(--card))}
.chip.bad{color:var(--bad);background:color-mix(in srgb,var(--bad) 14%,var(--card))}
.chip.warn{color:var(--warn);background:color-mix(in srgb,var(--warn) 14%,var(--card));white-space:normal}
.chip.plain{color:var(--ink2);background:var(--track)}
h2{font-size:16px;margin:0 0 4px}
.chart svg{display:block;width:100%;height:auto}
.chart text{font:12px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;fill:var(--muted)}
.chart text.name{fill:var(--ink);font-size:13px}
.chart text.val{fill:var(--ink);font-size:13px;font-weight:650}
.page-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px}
.page-head h3{font-size:17px;margin:0 8px 0 0}
.page-head .score{font-size:32px;font-weight:720;letter-spacing:-.02em;margin-left:auto;line-height:1}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:0 0 16px}
.pane{border:1px solid var(--grid);border-radius:8px;overflow:hidden;background:#fff;min-width:0}
.cap{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-bottom:1px solid var(--grid);
font-size:12.5px;color:var(--ink2)}
.cap b{color:var(--ink);font-weight:650}
.cap span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.scroll{height:560px;overflow-y:auto}
.scroll img{display:block;width:100%}
.noshot{height:200px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:12.5px}
table{width:100%;border-collapse:collapse}
.facts th{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);text-align:left;
font-weight:650;padding:8px 10px;border-bottom:1px solid var(--grid)}
.facts td{padding:9px 10px;border-bottom:1px solid var(--grid);font-size:13px;color:var(--ink2)}
.facts td:first-child{color:var(--ink);font-weight:600}
.facts td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.facts tr.absent td{color:var(--muted);font-weight:400}
.meter{display:flex;align-items:center;gap:10px}
.meter .track{flex:1;height:8px;border-radius:4px;background:var(--track);position:relative;min-width:80px}
.meter .track i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--series)}
.meter span{width:36px;text-align:right;font-variant-numeric:tabular-nums;color:var(--ink)}
details{margin-top:12px}
summary{cursor:pointer;color:var(--ink2);font-size:12.5px;font-weight:600}
.style-list{font-size:13px;color:var(--ink2);margin:8px 0 0;padding-left:18px}
.how{font-size:13px;color:var(--ink2);padding-left:18px;margin:8px 0 0}
.how li{margin:0 0 6px}
@media (max-width:760px){
.wrap{padding:18px 12px 48px}.hero,.pair,.kpis{grid-template-columns:1fr}.big{font-size:44px}
.head .meta{text-align:left}.scroll{height:420px}.meter .track{display:none}.facts td,.facts th{padding:8px 6px}}
"""

SYNC = """
for (const pair of document.querySelectorAll('.pair')) {
  const panes = [...pair.querySelectorAll('.scroll')];
  let busy = false;
  for (const p of panes) p.addEventListener('scroll', () => {
    if (busy) return;
    busy = true;
    const f = p.scrollTop / Math.max(1, p.scrollHeight - p.clientHeight);
    for (const q of panes) if (q !== p) q.scrollTop = f * (q.scrollHeight - q.clientHeight);
    requestAnimationFrame(() => { busy = false; });
  });
}
"""


def where(url):
    if not url:
        return ""
    if url.startswith("file://"):
        return "file " + os.path.basename(url)
    return url


def pane(label, url, shot):
    cap = f'<div class="cap"><b>{E(label)}</b><span title="{E(where(url))}">{E(where(url))}</span></div>'
    if not shot:
        return f'<div class="pane">{cap}<div class="noshot">no picture: measured without --shots</div></div>'
    return (f'<div class="pane">{cap}<div class="scroll"><img src="{E(shot)}" loading="lazy" '
            f'alt="{E(label)} page"></div></div>')


def chart(report, pass_mark):
    rows = sorted(((n, r) for n, r in report.items() if r["score"] is not None), key=lambda x: -x[1]["score"])
    left, right, top, row_h, width = 170, 90, 34, 34, 1180
    plot = width - left - right
    x = lambda v: left + v * plot
    height = top + row_h * len(rows) + 40
    out = [f'<svg viewBox="0 0 {width} {height}" role="img" aria-label="Each page\'s score">']
    for t in (0, 0.25, 0.5, 0.75, 1):
        out.append(f'<line x1="{x(t):.1f}" x2="{x(t):.1f}" y1="{top - 8}" y2="{top + row_h * len(rows) - 6}" '
                   f'stroke="#e1e0d9"/><text x="{x(t):.1f}" y="{top - 14}" text-anchor="middle">{t:.2f}</text>')
    for i, (name, r) in enumerate(rows):
        cy = top + i * row_h + row_h / 2 - 4
        v = r["score"]
        tip = f"{name}: score {v:.2f}" + (f"; more alike {r['more_alike']['reference']}" if r["more_alike"] else "")
        mark = " !" if r["more_alike"] else ""
        out.append(f'<g><title>{E(tip)}</title>'
                   f'<text class="name" x="{left - 14}" y="{cy + 4:.1f}" text-anchor="end">{E(name)}{mark}</text>'
                   f'<rect x="{left}" y="{cy - 7:.1f}" width="{plot:.1f}" height="14" rx="4" fill="#e9e8e3"/>'
                   f'<rect x="{left}" y="{cy - 7:.1f}" width="{max(4, v * plot):.1f}" height="14" rx="4" '
                   f'fill="#2a78d6"/><text class="val" x="{width - right + 14}" y="{cy + 4:.1f}">{v:.2f}</text></g>')
    xm = x(pass_mark)
    out.append(f'<line x1="{xm:.1f}" x2="{xm:.1f}" y1="{top - 8}" y2="{top + row_h * len(rows) - 2}" stroke="#0b0b0b" '
               f'stroke-width="1.5" stroke-dasharray="4 3"/><text x="{xm + 6:.1f}" y="{top + row_h * len(rows) + 16}" '
               f'style="fill:#0b0b0b">pass mark {pass_mark:.2f} (for the average)</text>')
    out.append("</svg>")
    return "".join(out)


def facts_table(r):
    rows, absent = [], []
    for row in r["rows"]:
        if row["agree"] is None:
            absent.append(row["label"])
            continue
        rows.append(f'<tr><td>{E(row["label"])}</td><td class="num">{E(show(row["key"], row["reference"]))}</td>'
                    f'<td class="num">{E(show(row["key"], row["candidate"]))}</td><td><div class="meter">'
                    f'<div class="track"><i style="width:{row["agree"] * 100:.0f}%"></i></div>'
                    f'<span>{row["agree"] * 100:.0f}%</span></div></td></tr>')
    if absent:
        rows.append(f'<tr class="absent"><td colspan="4">On neither page, so not compared: '
                    f'{E(", ".join(absent))}</td></tr>')
    style = "".join(f'<li>{E(s["label"])}: reference {E(show(s["key"], s["reference"]))}, '
                    f'candidate {E(show(s["key"], s["candidate"]))}</li>' for s in r["style"])
    return (f'<table class="facts"><thead><tr><th>Structure</th><th>Reference</th><th>Candidate</th>'
            f'<th>Agreement</th></tr></thead><tbody>{"".join(rows)}</tbody></table>'
            f'<details><summary>Colours and type sizes (not scored)</summary><ul class="style-list">{style}</ul>'
            f"</details>")


def build(ref_path, cand_path, out_dir, title, pass_mark, ceiling):
    ref, cand = load(ref_path), load(cand_path)
    report, summary = evaluate(ref, cand, pass_mark, ceiling)
    os.makedirs(os.path.join(out_dir, "shots"), exist_ok=True)

    def copy(side, name, path):
        if not path:
            return None
        base = os.path.dirname(os.path.abspath(ref_path if side == "ref" else cand_path))
        src = os.path.join(base, path)
        if not os.path.exists(src):
            return None
        # Captures from different folders often share a basename. Preserve each pair's
        # image rather than letting a later copy silently replace an earlier one.
        key = hashlib.sha256((name + "\0" + path).encode("utf-8")).hexdigest()
        dest = f"shots/{side}-{key}{os.path.splitext(path)[1][:10]}"
        shutil.copyfile(src, os.path.join(out_dir, dest))
        return dest

    n, avg = summary["scored_pages"], summary["average"]
    passed = summary["pass"]
    big, cls = (("Incomplete", "warn") if not summary["complete"] else
                ("Pass", "good") if passed else ("Fail", "bad"))
    lede = ("-" if avg is None else
            f"The average score of the {n} pages is {avg:.2f}; the pass mark is {pass_mark:.2f}.")
    note = "Each page scores 0 to 1: 0 is a blank page, 1 is as alike as two real pages of one type."
    if not summary["complete"]:
        note = (f"{n} of {summary['expected_pairs']} requested pairs could be scored. "
                "Missing, failed or unscored pages prevent a passing run; see their reasons below.")
    above = sum(1 for r in report.values() if r["score"] is not None and r["score"] >= pass_mark)
    flagged = [x for x, r in report.items() if r["more_alike"]]
    kpis = [("Average score", "-" if avg is None else f"{avg:.2f}", f"pass mark {pass_mark:.2f}"),
            ("Pages", f"{n}/{summary['expected_pairs']}", "scored pairs"),
            (f"Pages at {pass_mark:.2f} or more", f"{above}/{n}", "for orientation"),
            ("Pairs to check", str(len(flagged) + len(summary["unscored_pages"])), "unscored or possible mismatches")]
    kpi_html = "".join(f'<div class="kpi"><div class="micro">{E(a)}</div><div class="num">{E(b)}</div>'
                       f'<div class="sub">{E(c)}</div></div>' for a, b, c in kpis)
    cards = []
    for name, r in report.items():
        if r["score"] is None:
            cards.append(f'<section class="card"><div class="page-head"><h3>{E(name)}</h3><span class="chip plain">'
                         f'unscored: {E(r["unscored_reason"])}</span></div></section>')
            continue
        chips = []
        if r["more_alike"]:
            chips.append(f'<span class="chip warn">! more alike the reference page {E(r["more_alike"]["reference"])} '
                         f'({r["more_alike"]["score"]:.2f}): check the pairing</span>')
        shots = {s: copy(s, name, r["shots"]["reference" if s == "ref" else "candidate"]) for s in ("ref", "app")}
        cards.append(
            f'<section class="card" id="{E(name)}"><div class="page-head"><h3>{E(name)}</h3>{"".join(chips)}'
            f'<span class="score">{r["score"]:.2f}</span></div>'
            f'<div class="pair">{pane("Reference", r["urls"]["reference"], shots["ref"])}'
            f'{pane("Candidate", r["urls"]["candidate"], shots["app"])}</div>{facts_table(r)}</section>')
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)}</title><style>{CSS}</style></head><body><div class="wrap">
<div class="head"><div><div class="micro">Layout comparison · pale-env:gui-layout-compare</div>
<h1>{E(title)}</h1></div>
<div class="meta">{n} page pair(s) · built {E(stamp)}</div></div>
<div class="hero"><section class="card"><div class="micro">Verdict</div><div class="big {cls}">{E(big)}</div>
<p class="lede">{E(lede)}</p><p class="note">{E(note)}</p></section>
<section class="card"><div class="kpis">{kpi_html}</div></section></div>
<section class="card chart"><h2>Page scores</h2><p class="note">A complete run passes when the average reaches the pass mark.
A page marked ! is more alike another reference page than its own: check that the pair shows the same page.</p>
{chart(report, pass_mark)}</section>
{"".join(cards)}
<section class="card"><details><summary>How the score works</summary><ul class="how">
<li>Up to thirteen structure facts are compared: the top bar, a side rail, the columns, the content column, the card
grid, the list rows and the share of pictures. Only the structures that at least one of the two pages has count.</li>
<li>A structure on both pages agrees by 1 - |candidate - reference| / the larger of the two; one that only one page
has agrees 0. The page's similarity is the mean.</li>
<li>The score is the similarity divided by the ceiling, {ceiling:.2f}: how alike two real pages of one type with
different content usually are. 0 is a blank page, and 1 is as alike as two real pages of one type.</li>
<li>Colours and type sizes are listed but not scored: nearly every page agrees on them.</li>
<li>Every requested pair must be scored before the run can pass. A complete run passes when its average page score
reaches the pass mark, {pass_mark:.2f}.</li></ul></details></section>
</div><script>{SYNC}</script></body></html>
"""
    with open(os.path.join(out_dir, "index.html"), "w") as fh:
        fh.write(page)
    return os.path.join(out_dir, "index.html")
