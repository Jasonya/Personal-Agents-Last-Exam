#!/usr/bin/env python3
"""sample_catalog.py --db MARKETLY.sqlite --out fixtures/catalog.sample.json --provenance contribution/provenance.json

Build-time only: draws the App's catalogue from the external Marketly site's SQLite catalogue (itself built from the
Amazon Reviews 2023 item metadata, McAuley Lab, UCSD, arXiv 2403.03952). Not needed to run, test or review the App.

Fixed-seed and deterministic: the same catalogue file gives the same sample. Per department it ranks the items that
have a brand, a price between $3 and $800, at least 100 ratings and a readable title, spreads the picks across the
department's own categories (round-robin over the second step of each item's category path) and keeps 150.

Carried per product: the title (cut at a word near 110 characters), brand, department, up to three category steps,
average rating, rating count, price, and up to four short specification facts. Not carried: review text, bullets,
descriptions and image URLs. The provenance file maps every product to its source category file and parent ASIN.
"""
import argparse
import hashlib
import json
import random
import sqlite3

DEPTS = ["electronics", "home-kitchen", "tools-home-improvement", "automotive", "sports-outdoors", "toys-games",
         "office-products", "pet-supplies"]
PER_DEPT = 150
POOL = 3000          # candidates read per department, most-rated first
SEED = 20261207
SKIP_KEYS = {"brand", "manufacturer", "upc", "asin", "item model number", "date first available", "best sellers rank",
             "customer reviews", "is discontinued by manufacturer", "batteries", "domestic shipping",
             "international shipping", "country of origin", "department", "product dimensions",
             "package dimensions", "item weight"}


def short(text, limit):
    text = " ".join(str(text or "").split())
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0].rstrip(",;:-–|/(")
    return cut + "…"


def facts(details):
    try:
        d = json.loads(details or "{}")
    except ValueError:
        return {}
    out = {}
    for k, v in d.items():
        key = " ".join(str(k).split())
        if key.lower() in SKIP_KEYS or not isinstance(v, (str, int, float)):
            continue
        val = " ".join(str(v).split())
        if 0 < len(val) <= 40 and len(key) <= 28:
            out[key] = val
        if len(out) == 4:
            break
    return out


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--db", required=True)
    a.add_argument("--out", required=True)
    a.add_argument("--provenance", required=True)
    args = a.parse_args()
    con = sqlite3.connect("file:%s?mode=ro" % args.db, uri=True)
    con.row_factory = sqlite3.Row
    depts = {r["slug"]: dict(r) for r in con.execute("SELECT id, slug, name, dataset FROM departments")}
    rnd = random.Random(SEED)
    products, prov = [], []
    for slug in DEPTS:
        d = depts[slug]
        rows = con.execute(
            "SELECT p.id, p.asin, p.title, p.price, p.rating, p.rating_number, p.details, p.path, b.name AS brand"
            " FROM products p JOIN brands b ON b.id = p.brand_id WHERE p.dept_id = ?"
            " ORDER BY p.rating_number DESC, p.id LIMIT ?", (d["id"], POOL)).fetchall()
        by_cat = {}
        for r in rows:
            title = " ".join(str(r["title"] or "").split())
            if not (r["brand"] and r["price"] and 3 <= float(r["price"]) <= 800 and (r["rating_number"] or 0) >= 100
                    and 15 <= len(title) and r["rating"]):
                continue
            try:
                path = [str(x) for x in json.loads(r["path"] or "[]") if x]
            except ValueError:
                path = []
            cat = path[1] if len(path) > 1 else "Other"
            by_cat.setdefault(cat, []).append((r, path))
        cats = sorted(by_cat)
        rnd.shuffle(cats)
        for c in cats:
            rnd.shuffle(by_cat[c])
        picked, seen_titles = [], set()
        while len(picked) < PER_DEPT and any(by_cat[c] for c in cats):
            for c in cats:
                if by_cat[c] and len(picked) < PER_DEPT:
                    r, path = by_cat[c].pop()
                    key = short(r["title"], 60).lower()
                    if key in seen_titles:
                        continue
                    seen_titles.add(key)
                    picked.append((r, path))
        picked.sort(key=lambda x: -int(x[0]["rating_number"] or 0))
        for r, path in picked:
            n = len(products) + 1
            pid = "mk-p-%05d" % n
            products.append({
                "id": pid, "title": short(r["title"], 110), "brand": short(r["brand"], 40), "department": slug,
                "category": [short(x, 48) for x in path[:3]], "rating": round(float(r["rating"]), 1),
                "rating_count": int(r["rating_number"]), "price_cents": int(round(float(r["price"]) * 100)),
                "facts": facts(r["details"])})
            prov.append({"product_id": pid, "source": "amazon-reviews-2023", "category_file": d["dataset"],
                         "parent_asin": r["asin"]})
    out = {"departments": [{"id": s, "name": depts[s]["name"]} for s in DEPTS], "products": products}
    raw = json.dumps(out, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    open(args.out, "w").write(raw + "\n")
    open(args.provenance, "w").write(json.dumps({
        "source": {"name": "Amazon Reviews 2023 (item metadata)", "citation": "Hou et al., Bridging Language and Items "
                   "for Retrieval and Recommendation, arXiv 2403.03952", "url": "https://amazon-reviews-2023.github.io/",
                   "terms_checked": "2026-12-07", "terms": "The release pages state no licence beyond a copyright "
                   "notice; only titles, brands, categories, ratings, rating counts, prices and short specification "
                   "facts are carried, no review text."},
        "sample": {"seed": SEED, "per_department": PER_DEPT, "products": len(products),
                   "sha256": hashlib.sha256(raw.encode()).hexdigest()},
        "records": prov}, indent=1, ensure_ascii=False) + "\n")
    print(len(products), "products,", len(raw), "bytes")


if __name__ == "__main__":
    main()
