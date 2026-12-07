#!/usr/bin/env python3
"""Ask a real browser how pages are laid out, and write the measurements to a JSON file.

    python3 layout_facts.py OUT.json NAME=URL [NAME=URL ...] [--width 1336] [--height 950]
                            [--browser chrome|chromium] [--settle-ms 1200] [--first URL] [--click NAME=TEXT ...]
                            [--shots DIR]

Each NAME=URL is one page. URL can be http(s):// or file:// (for example an MHTML page saved from a live session).
OUT.json maps every NAME to its measured facts or a measurement_error; a failed page stays in the comparison's
coverage even when it fails on both sides. Each measured page's title is printed, so a sign-in page served in its
place can be seen. Measure the reference pages into one file and the candidate pages into another, with the same
NAME for the same page on both sides, then compare the two files with layout_compare.py.

--first URL opens URL once before the pages and measures every page in that same browser context, so a session it
sets up (cookies, storage) carries over. A PALE App on the shared Web Host needs this: pass the access URL the
server prints (http://127.0.0.1:PORT/#access=...). Without --first every page gets a fresh context.

--click NAME=TEXT clicks, once page NAME has loaded, the visible button, link or tab whose text is TEXT (or, if none
is, the first whose text contains TEXT), and measures the page once it settles again. Repeat it for more clicks on one
page; they run in the order given. Use it for a state with no URL of its own, such as a view switched by a sidebar
button. A page whose control is not found is retained as a measurement error, so a wrong state is never measured.

--shots DIR saves a picture of what was measured, the page's first 2400 px at the window's width, as DIR/NAME-HASH.jpg,
and records its path in OUT.json. layout_report.py shows the two sides' pictures next to each other.

What is measured, all of it from getBoundingClientRect and getComputedStyle, in the page's first 2400 px, outside
the site footer, which repeats on every page of a site, and leaving out what an ancestor's overflow: hidden cuts
away, such as a carousel's other slides:

    top           the band of bars across the top: a header or navigation element, or a full-width bar 24-220 px
                  tall that stands apart (fixed or sticky, a shadow, its own background, a bottom border)
    side          a rail on the left or right edge from the top bar down, 120 px to 40% of the page wide and at
                  least 70% of the window tall; a rail on the right has a negative width
    columns       2 to 4 blocks side by side in the main area, each at least 15% of it wide and 25% of the window
                  tall, the tallest at least 60% of it, filling at least 60% of their container; three or more
                  of one kind or width are cards
    content       where the main area's text starts, from the main area's left edge, and how wide it runs: the
                  5th and 95th percentile of the left and right edges of the text itself, below the top bar
    cards         the largest grid of at least three blocks of one kind (tag and first class) and one width,
                  150-520 px wide and at least 80 px tall: how many sit side by side, their width and height
    rows          the same for a list of blocks wider than 520 px and up to 60% of the window tall, one under
                  another, and the cells per row: a table row's cells, or the columns of text in any other row
    pictures      the share of the page covered by images, video, canvas, frames, SVG and background images
                  stretched over their box, each at least 100 px on each side; not a repeating texture or a fixed
                  layer over the whole window
    type          the pixel size of the body text and of the first heading
    palette       the page colour and the text colour. The page colour is what shows behind the content: the
                  deepest opaque background among the root element, the body and the wrappers that fill the page,
                  or the browser's white when none paints one

A block's children are its laid-out children: a display: contents wrapper is looked through.

The measuring code knows nothing about any framework or site: no selectors written for one page, nothing that
works on one site and not on another.
"""
import argparse
import asyncio
import hashlib
import json
import os
import re
import sys

# pages a site serves instead of itself to a browser it does not trust; measuring them would score the bot check
CHALLENGE = re.compile(r"just a moment|verify you are human|attention required|access denied|queue-it|"
                       r"checking your browser|are you a robot", re.I)

FACTS = r"""() => {
  // Measure from the top, whatever a click scrolled to; positions below are page coordinates.
  window.scrollTo({top: 0, left: 0, behavior: 'instant'});
  const W = innerWidth, H = innerHeight, LIMIT = 2400;
  const px = v => Math.round(parseFloat(v) || 0);
  // Opacity is composited through ancestors but is not inherited in computed style.
  // Cache the product so transparent app shells do not leave their children measurable.
  const opacities = new WeakMap();
  const opacity = n => {
    if (!n) return 1;
    if (!opacities.has(n)) opacities.set(n, +getComputedStyle(n).opacity * opacity(n.parentElement));
    return opacities.get(n);
  };
  const vis = n => {
    const r = n.getBoundingClientRect();
    const s = getComputedStyle(n);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && opacity(n) > 0.05;
  };
  const top = r => r.top + scrollY;
  const mid = arr => arr.slice().sort((x, y) => x - y)[Math.floor(arr.length / 2)];
  // The blocks laid out inside an element: its children, with a display: contents wrapper replaced by what it holds.
  const kidsOf = p => {
    const out = [];
    for (const k of p.children) {
      if (getComputedStyle(k).display === 'contents') out.push(...kidsOf(k));
      else out.push(k);
    }
    return out;
  };
  // A block's kind: its tag and first class. The items of one list or grid share it; a page's sections do not.
  const kind = n => n.tagName + '.' + (String(typeof n.className === 'string' ? n.className
    : (n.className && n.className.baseVal) || '').trim().split(/\s+/)[0] || '');
  const alpha = c => {
    const n = (c || '').match(/[\d.]+/g);
    return !n || n.length < 3 ? 0 : n.length > 3 ? +n[3] : 1;
  };
  // The boxes that show: visible, not cut away by an ancestor's overflow: hidden (a carousel's other slides), and
  // outside the site footer, which repeats on every page of a site. Content in a scrolling container counts.
  const boxes = new Map(), childClip = new Map(), INF = {l: -1e9, t: -1e9, r: 1e9, b: 1e9};
  for (const n of document.body.querySelectorAll('*')) {
    const clip = childClip.get(n.parentElement) || INF;
    const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    let c = clip;
    if (r.width > 0 && r.height > 0 && s.display !== 'contents') {
      if (/hidden|clip/.test(s.overflowX)) {
        c = Object.assign({}, c, {l: Math.max(c.l, r.left), r: Math.min(c.r, r.right)});
      }
      if (/hidden|clip/.test(s.overflowY)) {
        c = Object.assign({}, c, {t: Math.max(c.t, top(r)), b: Math.min(c.b, top(r) + r.height)});
      }
    }
    childClip.set(n, c);
    const inside = r.right > clip.l + 1 && r.left < clip.r - 1 && top(r) + r.height > clip.t + 1 && top(r) < clip.b - 1;
    if (inside && vis(n) && !n.closest('footer, [role=contentinfo]')) boxes.set(n, r);
  }

  // The page colour is what shows behind the content: the deepest opaque background among the root element, the
  // body and the in-flow wrappers that fill the page below it (an app shell, say). A page that paints none shows the
  // browser's white canvas.
  let pageBg = 'rgb(255, 255, 255)';
  for (const c of [getComputedStyle(document.documentElement).backgroundColor,
                   getComputedStyle(document.body).backgroundColor]) {
    if (alpha(c) > 0) pageBg = c;
  }
  for (let n = document.body; n; ) {
    const fill = [...n.children].filter(k => {
      const r = k.getBoundingClientRect(), s = getComputedStyle(k);
      return vis(k) && s.position !== 'fixed' && s.position !== 'absolute'
        && r.width >= W * 0.98 && r.height >= H * 0.98;
    });
    if (fill.length !== 1) break;
    n = fill[0];
    const c = getComputedStyle(n).backgroundColor;
    if (alpha(c) >= 0.95) pageBg = c;
  }

  // A box stands apart from the page when it is fixed or sticky, casts a shadow, has its own background, or has a
  // border on the given edge.
  const apart = (s, edge) => s.position === 'fixed' || s.position === 'sticky' || (s.boxShadow || 'none') !== 'none'
    || (alpha(s.backgroundColor) > 0.5 && s.backgroundColor !== pageBg)
    || (parseFloat(s[edge + 'Width']) > 0 && s[edge + 'Style'] !== 'none' && alpha(s[edge + 'Color']) > 0);

  // Top bar: the band of bars across the top of the page (a header, a navigation bar, a strip above them). A bar
  // spans the page, is 24-220 px tall, and is a header or navigation element or stands apart from the page.
  const bars = [];
  for (const [n, r] of boxes) {
    if (top(r) > 300 || r.width < W * 0.85 || r.height < 24 || r.height > 220) continue;
    const s = getComputedStyle(n);
    const named = n.tagName === 'HEADER' || n.tagName === 'NAV'
      || ['banner', 'navigation'].includes(n.getAttribute('role'));
    if (named || apart(s, 'borderBottom')) bars.push({t: top(r), b: top(r) + r.height, bg: s.backgroundColor});
  }
  bars.sort((x, y) => x.t - y.t);
  let topH = 0, topBg = null;
  for (const bar of bars) {
    if (bar.t > topH + 2) continue;
    topH = Math.max(topH, bar.b);
    if (!topBg && alpha(bar.bg) > 0.5) topBg = bar.bg;
  }
  topH = Math.round(Math.min(topH, 300));

  // Side rail: a column on the left or right edge of the page from the top bar down, 120 px to 40% of the page wide
  // and at least 70% of the window tall, that is a navigation or aside element or stands apart. A rail on the right
  // is given as a negative width.
  let side = 0, sideEl = null;
  for (const [n, r] of boxes) {
    const left = r.left <= 2, right = r.right >= W - 2;
    if (left === right || r.width < 120 || r.width > W * 0.4 || r.height < H * 0.7 || top(r) > topH + 4) continue;
    const s = getComputedStyle(n);
    const named = ['NAV', 'ASIDE'].includes(n.tagName)
      || ['navigation', 'complementary'].includes(n.getAttribute('role'));
    if (!(named || apart(s, left ? 'borderRight' : 'borderLeft'))) continue;
    if (r.width > Math.abs(side)) { side = Math.round(left ? r.width : -r.width); sideEl = n; }
  }
  const inRail = n => !!sideEl && (sideEl === n || sideEl.contains(n));
  const mainL = side > 0 ? side : 0, mainR = side < 0 ? W + side : W, mainW = mainR - mainL;
  const inMain = r => r.left >= mainL - 4 && r.right <= mainR + 4;

  // The page's text, where it is drawn: the box of every visible piece of text outside the footer and the side rail.
  // Boxes of the text itself, not of its elements, so a link with an icon or a cell with a badge counts as text.
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const el = t.parentElement;
    if (!t.textContent.trim() || !el || !boxes.has(el) || inRail(el)) continue;
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    if (r.width < 8 || r.height < 4 || top(r) > LIMIT) continue;
    if (r.left < -4 || r.right > W + 4) continue;   // off-canvas menus and carousel overhang
    texts.push({r, el});
  }

  // The content column: where the main area's text starts, from the main area's left edge, and how wide it runs
  // (the 5th and 95th percentile of the text's left and right edges), below the top bar and in the first 2400 px.
  const leaves = texts.filter(({r}) => !topH || top(r) >= topH - 2).map(({r}) => r);
  let content = null;
  if (leaves.length >= 12) {
    const q = (arr, f) => arr.sort((x, y) => x - y)[Math.floor((arr.length - 1) * f)];
    const x0 = q(leaves.map(r => r.left), 0.05), x1 = q(leaves.map(r => r.right), 0.95);
    content = {x: Math.round(x0 - mainL), w: Math.round(x1 - x0)};
  }

  // Columns: the largest row of 2 to 4 blocks side by side in the main area, each at least 15% of it wide and 25%
  // of the window tall, the tallest at least 60% of it, together filling at least 60% of their container, which
  // spans at least 40% of the main area. A shorter band, such as a picture beside a paragraph, is not a column
  // layout, and three or more blocks of one kind or one width are a card grid. Without such a row the main area is
  // one column.
  let cols = 1, colW = content ? content.w : 0, colArea = 0;
  for (const [p, pr] of boxes) {
    if (pr.width < mainW * 0.4) continue;
    const kids = kidsOf(p).filter(k => boxes.has(k) && !inRail(k) && !(sideEl && k.contains(sideEl)))
      .map(k => [k, boxes.get(k)])
      .filter(([k, r]) => r.width >= mainW * 0.15 && r.height >= H * 0.25 && top(r) < LIMIT && inMain(r))
      .sort((x, y) => x[1].left - y[1].left);
    if (kids.length < 2) continue;
    const row = [kids[0]];
    for (const kr of kids.slice(1)) {
      const last = row[row.length - 1][1], r = kr[1];
      const shared = Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top);
      if (r.left >= last.right - 2 && shared >= 0.5 * Math.min(last.height, r.height)) row.push(kr);
    }
    if (row.length < 2 || row.length > 4 || Math.max(...row.map(([k, r]) => r.height)) < H * 0.6) continue;
    const ws = row.map(([k, r]) => r.width);
    if (ws.reduce((a, w) => a + w, 0) < pr.width * 0.6) continue;
    if (row.length >= 3 && (new Set(row.map(([k]) => kind(k))).size === 1
        || Math.max(...ws) - Math.min(...ws) <= Math.max(4, Math.max(...ws) * 0.06))) continue;
    const area = row.reduce((a, [k, r]) => a + r.width * r.height, 0);
    if (area > colArea) { colArea = area; cols = row.length; colW = Math.round(Math.max(...ws)); }
  }

  // Repeated blocks, in two kinds kept apart on purpose: a grid of cards (150-520 px wide, at least 80 px tall) and
  // a list of rows (wider than 520 px, 24 px to 60% of the window tall, one under another in a single column; a
  // taller block is a section of the page, not a row). Either is the largest
  // set of at least three siblings of one kind and one width in the main area and the first 2400 px; their heights
  // may differ, as a list's items do with their content, and the median counts.
  const group = (fits, stacked) => {
    let best = null;
    for (const p of boxes.keys()) {
      if (inRail(p)) continue;
      const kinds = new Map();
      for (const k of kidsOf(p)) {
        const r = boxes.get(k);
        if (!r || !fits(r) || top(r) >= LIMIT || !inMain(r)) continue;
        kinds.set(kind(k), (kinds.get(kind(k)) || []).concat([[k, r]]));
      }
      for (const set of kinds.values()) {
        if (set.length < 3) continue;
        const w = mid(set.map(([k, r]) => r.width));
        let same = set.filter(([k, r]) => Math.abs(r.width - w) <= Math.max(4, w * 0.06));
        if (stacked && same.length) {
          // one under another in a single column: blocks of one kind side by side are a grid, not a list
          if (new Set(same.map(([k, r]) => Math.round(r.left / 8))).size > 1) continue;
          same = same.slice().sort((a, b) => a[1].top - b[1].top);
          same = same.filter(([k, r], i) => i === 0 || r.top >= same[i - 1][1].bottom - 2);
        }
        if (same.length < 3) continue;
        const score = same.length * Math.min(w, 400);
        if (best && score <= best.score) continue;
        const rs = same.map(([k, r]) => r);
        const firstLine = rs.filter(r => Math.abs(r.top - rs[0].top) < 12);
        const xs = [...new Set(firstLine.map(r => Math.round(r.left)))];
        best = {score, cols: xs.length || 1, w: Math.round(w), h: Math.round(mid(rs.map(r => r.height))),
                els: same.map(([k]) => k)};
      }
    }
    return best;
  };
  const cardGroup = group(r => r.width >= 150 && r.width <= 520 && r.height >= 80, false);
  const rowGroup = group(r => r.width > 520 && r.height >= 24 && r.height <= H * 0.6, true);
  // Cells per row: a table row's cells, or the separate columns of text in any other row.
  let cells = 0;
  if (rowGroup) {
    const counts = rowGroup.els.slice(0, 30).map(row => {
      if (row.tagName === 'TR') return [...row.children].filter(c => boxes.has(c)).length;
      const xs = texts.filter(({el}) => row.contains(el)).map(({r}) => r.left).sort((x, y) => x - y);
      let k = 0, last = -1e9;
      for (const x of xs) if (x - last > 24) { k++; last = x; }
      return k;
    }).sort((x, y) => x - y);
    cells = counts[Math.floor(counts.length / 2)];
  }

  // Pictures: the share of the page's first 2400 px covered by images, video, canvas, embedded frames, SVG and
  // background images stretched over their box (cover, contain, 50% or more), each at least 100 px on each side:
  // photos, maps, banners. A repeating background is a texture, and a fixed layer over the whole window is an
  // overlay; neither counts.
  const pageH = Math.min(LIMIT, document.documentElement.scrollHeight), G = 20;
  const gw = Math.ceil(W / G), gh = Math.max(1, Math.ceil(pageH / G)), cover = new Uint8Array(gw * gh);
  for (const [n, r] of boxes) {
    if (r.width < 100 || r.height < 100 || top(r) >= pageH) continue;
    const s = getComputedStyle(n);
    if (s.position === 'fixed' && r.width >= W * 0.9 && r.height >= H * 0.9) continue;
    const stretched = (s.backgroundImage || '').includes('url(') && !/^repeat/.test(s.backgroundRepeat)
      && /cover|contain|\b(100|[5-9]\d)%/.test(s.backgroundSize);
    const picture = ['IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'PICTURE'].includes(n.tagName)
      || n instanceof SVGSVGElement || stretched;
    if (!picture) continue;
    const x0 = Math.max(0, Math.floor(r.left / G)), x1 = Math.min(gw, Math.ceil(r.right / G));
    const y0 = Math.max(0, Math.floor(top(r) / G)), y1 = Math.min(gh, Math.ceil((top(r) + r.height) / G));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cover[y * gw + x] = 1;
  }
  const pictures = cover.reduce((a, v) => a + v, 0) / cover.length;

  const body = getComputedStyle(document.body);
  const h1 = [...document.querySelectorAll('h1, h2')].filter(vis)[0];

  return {
    facts_version: 9,
    url: location.href,
    viewport: W,
    scroll_h: document.documentElement.scrollHeight,
    top: {h: topH, bg: topBg},
    side: {w: side},
    columns: {n: cols, w: colW},
    content: content,
    cards: cardGroup ? {cols: cardGroup.cols, w: cardGroup.w, h: cardGroup.h} : null,
    rows: rowGroup ? {w: rowGroup.w, h: rowGroup.h, cells: cells} : null,
    pictures: Math.round(pictures * 1000) / 1000,
    type: {body_px: px(body.fontSize), heading_px: h1 ? px(getComputedStyle(h1).fontSize) : null},
    palette: {page_bg: pageBg, text: body.color}
  };
}"""


def summary(name, f):
    t, sd, c, cd, rw = f["top"], f["side"], f["columns"], f["cards"], f["rows"]
    rail = "-" if not sd["w"] else ("%d left" % sd["w"] if sd["w"] > 0 else "%d right" % -sd["w"])
    return (f"{name}: top bar {t['h'] or '-'}  side rail {rail}  columns {c['n']}"
            f"  cards {cd['cols'] if cd else '-'}x{cd['w'] if cd else '-'}"
            f"  rows {rw['h'] if rw else '-'}px/{rw['cells'] if rw else '-'} cells"
            f"  pictures {round(f['pictures'] * 100)}%")


# the control --click asks for: a visible button, link or tab, by its text
FIND = r"""t => {
  const vis = n => {
    const r = n.getBoundingClientRect(), s = getComputedStyle(n);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const name = n => (n.innerText || n.value || n.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  const all = [...document.querySelectorAll('button, a, summary, [role=button], [role=tab], [role=link], '
    + '[role=menuitem], input[type=button], input[type=submit]')].filter(vis);
  return all.find(n => name(n) === t) || all.find(n => name(n).includes(t)) || null;
}"""


async def click(page, text, settle_ms):
    """click the visible control named text and let the page settle; False when there is no such control"""
    el = (await page.evaluate_handle(FIND, text)).as_element()
    if el is None:
        return False
    await el.click()
    try:
        await page.wait_for_load_state("networkidle", timeout=10000)
    except Exception:
        pass
    await page.wait_for_timeout(settle_ms)
    return True


def shot_name(name):
    stem = re.sub(r"[^A-Za-z0-9._-]", "_", name)[:80]
    return stem + "-" + hashlib.sha256(name.encode("utf-8")).hexdigest() + ".jpg"


def parse_jobs(values):
    """Reject duplicate names before a browser or output file can be opened."""
    jobs, seen = [], set()
    for value in values:
        if "=" not in value:
            raise ValueError(f"not NAME=URL: {value}")
        name, url = value.split("=", 1)
        if not name.strip() or not url.strip():
            raise ValueError("NAME and URL must both be nonempty")
        if name in seen:
            raise ValueError(f"duplicate page NAME: {name}")
        seen.add(name)
        jobs.append((name, url))
    return jobs


async def shoot(page, path, facts):
    """save a picture of what was measured: the page's first 2400 px at the window's width"""
    await page.screenshot(path=path, full_page=True, type="jpeg", quality=70,
                          clip={"x": 0, "y": 0, "width": facts["viewport"], "height": min(2400, facts["scroll_h"])})


async def load(page, url, settle_ms):
    await page.goto(url, wait_until="domcontentloaded", timeout=90000)
    try:
        await page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass  # pages that keep polling never go idle; measure them as they are
    await page.evaluate("document.fonts.ready")
    await page.wait_for_timeout(settle_ms)


async def measure(jobs, width, height, browser_name, settle_ms, first=None, clicks=None, shots=None):
    """shots: (directory to write pictures to, the same directory relative to OUT.json) or None"""
    from playwright.async_api import async_playwright

    if len({name for name, _ in jobs}) != len(jobs):
        raise ValueError("duplicate page NAME")
    got = {}
    view = {"viewport": {"width": width, "height": height}, "device_scale_factor": 1}
    async with async_playwright() as pw:
        if browser_name == "chrome":
            browser = await pw.chromium.launch(channel="chrome", headless=True)
        else:
            browser = await pw.chromium.launch(headless=True)
        shared = None
        if first:
            shared = await browser.new_context(**view)
            page = await shared.new_page()
            try:
                await load(page, first, settle_ms)
                print(f"opened first: {page.url.split('#')[0]}", flush=True)
            except Exception as e:
                print(f"--first did not load: {type(e).__name__} {e}"[:200], flush=True)
            await page.close()
        for name, url in jobs:
            # Keep every requested page in the output, including failures on both sides.
            # Otherwise a failing workflow can disappear from the comparison's coverage.
            failed = {"facts_version": 9, "url": url}
            page = await (shared.new_page() if shared else browser.new_page(**view))
            try:
                await load(page, url, settle_ms)
                done = []
                for text in (clicks or {}).get(name, []):
                    if not await click(page, text, settle_ms):
                        break
                    done.append(text)
                if len(done) < len((clicks or {}).get(name, [])):
                    error = f'no visible control named "{clicks[name][len(done)]}"'
                    got[name] = {**failed, "measurement_error": error}
                    print(f"{name}: not measured: {error}", flush=True)
                    await page.close()
                    continue
                seen = await page.evaluate(
                    "() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if CHALLENGE.search(seen):
                    error = "the page is a bot check or queue, not the page itself"
                    got[name] = {**failed, "measurement_error": error}
                    print(f"{name}: not measured: {error}", flush=True)
                    await page.close()
                    continue
                got[name] = await page.evaluate(FACTS)
                if shots:
                    await shoot(page, os.path.join(shots[0], shot_name(name)), got[name])
                    got[name]["shot"] = os.path.join(shots[1], shot_name(name))
                title = (await page.title()).strip()[:60]
                after = "".join(f'  after "{t}"' for t in done)
                print(f"{summary(name, got[name])}  title \"{title}\"{after}", flush=True)
            except Exception as e:
                error = f"{type(e).__name__} {e}"[:200]
                got[name] = {**failed, "measurement_error": error}
                print(f"{name}: not measured: {error}", flush=True)
            await page.close()
        await browser.close()
    return got


def main():
    ap = argparse.ArgumentParser(description="Measure page layouts in a real browser.")
    ap.add_argument("out", help="JSON file to write")
    ap.add_argument("pages", nargs="+", help="NAME=URL, one per page")
    ap.add_argument("--width", type=int, default=1336, help="viewport width in CSS px (same on both sides)")
    ap.add_argument("--height", type=int, default=950, help="viewport height in CSS px")
    ap.add_argument("--browser", choices=["chrome", "chromium"], default="chrome",
                    help="chrome = the installed Google Chrome; chromium = Playwright's own build")
    ap.add_argument("--settle-ms", type=int, default=1200, help="wait after load before measuring")
    ap.add_argument("--first", help="URL to open once first; every page then shares its browser context")
    ap.add_argument("--shots", metavar="DIR", help="save a picture of each measured page in DIR")
    ap.add_argument("--click", action="append", default=[], metavar="NAME=TEXT",
                    help="after page NAME loads, click the control named TEXT; repeat for more, in order")
    a = ap.parse_args()
    try:
        jobs = parse_jobs(a.pages)
    except ValueError as e:
        ap.error(str(e))
    clicks = {}
    for c in a.click:
        if "=" not in c or c.split("=", 1)[0] not in dict(jobs):
            sys.exit(f"--click needs NAME=TEXT with the NAME of a page: {c}")
        name, text = c.split("=", 1)
        clicks.setdefault(name, []).append(text)
    shots = None
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
        shots = (a.shots, os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out))))
    got = asyncio.run(measure(jobs, a.width, a.height, a.browser, a.settle_ms, a.first, clicks, shots))
    with open(a.out, "w") as fh:
        json.dump(got, fh, indent=1)
    measured = sum("measurement_error" not in f for f in got.values())
    print(f"{measured} of {len(jobs)} pages measured -> {a.out}")


if __name__ == "__main__":
    main()
