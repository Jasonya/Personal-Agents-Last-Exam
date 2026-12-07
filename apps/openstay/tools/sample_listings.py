#!/usr/bin/env python3
"""Sample the OpenStay catalogue from the offline rental database (Inside Airbnb data, CC BY 4.0).

Build-time only: the App never reads the database. Writes fixtures/catalog.sample.json and contribution/provenance.json.

Carried from the source, as published: room and property type, capacity, bedrooms, beds, bathrooms, amenities, the
nightly price, minimum and maximum nights (by date where they differ), the rating and its six categories, review
counts and the dates of the latest reviews, the approximate position (Inside Airbnb moves each point up to 150 m),
neighbourhood geometry (simplified), each city's currency and the date its data was collected, and the per-night
calendar collected then.

Not carried: listing names, descriptions and review text, which can name real people; host and reviewer names, which
are generated again here from a fixed list; photographs and URLs. Titles and descriptions are written later by
tools/build-seeds.cjs from the listing's own fields.

Usage: python3 tools/sample_listings.py --db PATH [--out-dir apps/openstay]
"""
import argparse
import hashlib
import json
import math
import os
import sqlite3

SEED = "openstay-20261207"
CITIES = {
    # source city id: (our id, IANA zone, neighbourhoods kept, listings kept)
    3: ("san-francisco", "America/Los_Angeles", ["Downtown/Civic Center", "South of Market", "Western Addition", "Mission",
        "Castro/Upper Market", "Marina", "Bernal Heights", "Nob Hill", "Outer Sunset"], 100),
    5: ("london", "Europe/London", ["Westminster", "Camden", "Kensington and Chelsea", "Tower Hamlets", "Southwark",
        "Lambeth", "Hackney", "Islington"], 100),
    6: ("paris", "Europe/Paris", ["Buttes-Montmartre", "Popincourt", "Vaugirard", "Entrepôt", "Temple", "Passy",
        "Batignolles-Monceau", "Opéra"], 100),
}
PREFIX = {"san-francisco": "sf", "london": "ldn", "paris": "par"}
TOLERANCE = {"san-francisco": 0.0003, "london": 0.0009, "paris": 0.0004}
MAX_NIGHTLY = {"USD": 1500, "GBP": 1200, "EUR": 1300}
REVIEW_DATES_KEPT = 8
FIRST = ["Ava", "Ben", "Clara", "Dev", "Elena", "Femi", "Grace", "Hugo", "Iris", "Jonah", "Kira", "Leo", "Maya", "Nico",
         "Olga", "Priya", "Quinn", "Rosa", "Sami", "Tara", "Uma", "Viktor", "Wen", "Ximena", "Yara", "Zane", "Amir",
         "Bea", "Cyrus", "Dana", "Eli", "Farah", "Gil", "Hana", "Ivo", "Jade", "Kai", "Lina", "Milo", "Nora", "Omar",
         "Pia", "Rafa", "Sana", "Theo", "Vera", "Wade", "Yusuf", "Zoe", "Anouk", "Bruno", "Chloé", "Dimitri", "Esme"]


def rank(*parts):
    return hashlib.sha256((SEED + "|" + "|".join(str(p) for p in parts)).encode()).hexdigest()


def slug(text):
    out = "".join(c.lower() if c.isalnum() else "-" for c in text.replace("é", "e").replace("ô", "o"))
    while "--" in out:
        out = out.replace("--", "-")
    return out.strip("-")


def simplify(points, tol):
    """Douglas-Peucker on a closed ring of [lng, lat] points, split at the point farthest from the start."""
    if len(points) < 5:
        return points
    x0, y0 = points[0]
    far = max(range(len(points)), key=lambda i: (points[i][0] - x0) ** 2 + (points[i][1] - y0) ** 2)
    if 0 < far < len(points) - 1:
        a, b = dp(points[:far + 1], tol), dp(points[far:], tol)
        return a + b[1:]
    return dp(points, tol)


def dp(points, tol):
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = points[a], points[b]
        dx, dy = x2 - x1, y2 - y1
        norm = math.hypot(dx, dy) or 1e-12
        best, at = 0.0, None
        for i in range(a + 1, b):
            x, y = points[i]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm
            if d > best:
                best, at = d, i
        if at is not None and best > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(points, keep) if k]


def geometry(text, tol):
    g = json.loads(text)
    polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    out = []
    for poly in polys:
        outer = [[round(x, 5), round(y, 5)] for x, y in simplify(poly[0], tol)]
        if len(outer) >= 4:
            out.append([outer])
    out.sort(key=lambda p: -len(p[0]))
    return {"type": "MultiPolygon", "coordinates": out[:6]}


def ranges(rows, default):
    """Per-check-in-date minimum stays, as [from, to, nights] runs where they differ from the default."""
    out = []
    for date, n in rows:
        if n == default:
            continue
        if out and out[-1][2] == n and day_after(out[-1][1]) == date:
            out[-1][1] = date
        else:
            out.append([date, date, n])
    return out


def day_after(ymd):
    import datetime
    return (datetime.date.fromisoformat(ymd) + datetime.timedelta(days=1)).isoformat()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--out-dir", default=os.path.join(os.path.dirname(__file__), ".."))
    args = ap.parse_args()
    db = sqlite3.connect("file:" + args.db + "?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    cities, hoods, hosts, listings, provenance = [], [], {}, [], []
    for source_city, (city_id, zone, keep, quota) in CITIES.items():
        c = db.execute("SELECT * FROM cities WHERE id=?", (source_city,)).fetchone()
        cities.append({"id": city_id, "name": c["name"], "country": c["country"], "currency": c["currency"], "zone": zone,
                       "center": [round(c["center_lat"], 5), round(c["center_lng"], 5)], "data_date": c["data_date"]})
        hood_ids = {}
        for h in db.execute("SELECT * FROM neighbourhoods WHERE city_id=? ORDER BY name", (source_city,)):
            if h["name"] not in keep:
                continue
            hid = PREFIX[city_id] + "-" + slug(h["name"])
            hood_ids[h["name"]] = hid
            hoods.append({"id": hid, "city_id": city_id, "name": h["name"], "geometry": geometry(h["geometry"], TOLERANCE[city_id])})
        cap = MAX_NIGHTLY[c["currency"]]
        pool = [r for r in db.execute(
            "SELECT * FROM listings WHERE city_id=? AND price IS NOT NULL AND price>=40 AND price<=? AND number_of_reviews>=1 "
            "AND accommodates>=1 AND room_type IN ('Entire home/apt','Private room','Shared room','Hotel room')",
            (source_city, cap)) if r["neighbourhood"] in hood_ids]
        pool.sort(key=lambda r: rank(city_id, r["id"]))
        total = sum(1 for r in pool)
        # neighbourhood quotas by size, at least 8 each, then fill
        sizes = {n: sum(1 for r in pool if r["neighbourhood"] == n) for n in hood_ids}
        quotas = {n: max(8, round(quota * sizes[n] / total)) for n in hood_ids}
        # rooms (private, shared, hotel) are held to a third of the city, and month-only listings to six
        picked, month_only, rooms = [], 0, 0
        for r in pool:
            if len(picked) >= quota:
                break
            n = r["neighbourhood"]
            if sum(1 for p in picked if p["neighbourhood"] == n) >= quotas[n]:
                continue
            if (r["min_nights"] or 1) >= 28 and month_only >= 6:
                continue
            if r["room_type"] != "Entire home/apt" and rooms >= quota // 3:
                continue
            picked.append(r)
            rooms += r["room_type"] != "Entire home/apt"
            month_only += (r["min_nights"] or 1) >= 28
        for r in pool:  # top up if quotas left room
            if len(picked) >= quota:
                break
            if r not in picked and ((r["min_nights"] or 1) < 28 or month_only < 6):
                picked.append(r)
                month_only += (r["min_nights"] or 1) >= 28
        picked.sort(key=lambda r: (hood_ids[r["neighbourhood"]], rank("order", r["id"])))
        for i, r in enumerate(picked, 1):
            lid = "os-%s-%03d" % (PREFIX[city_id], i)
            h = db.execute("SELECT * FROM hosts WHERE id=?", (r["host_id"],)).fetchone()
            host_id = "os-h-" + rank("host", r["host_id"])[:6]
            if host_id not in hosts:
                hosts[host_id] = {"id": host_id, "name": FIRST[int(rank("hostname", r["host_id"])[:8], 16) % len(FIRST)],
                                  "superhost": bool(h["is_superhost"]), "identity_verified": bool(h["identity_verified"]),
                                  "years_hosting": h["years_hosting"] or 1, "listings_count": h["listings_count"] or 1,
                                  "lives_in": c["name"]}
            cal = db.execute("SELECT start_date, avail FROM calendar WHERE listing_id=?", (r["id"],)).fetchone()
            mins = db.execute("SELECT date, min_nights FROM min_nights_by_date WHERE listing_id=? ORDER BY date", (r["id"],)).fetchall()
            dates = [x["date"] for x in db.execute("SELECT date FROM reviews WHERE listing_id=? ORDER BY date DESC LIMIT ?",
                                                    (r["id"], REVIEW_DATES_KEPT))]
            amenities = sorted(set(json.loads(r["amenities"] or "[]")))
            listings.append({
                "id": lid, "city_id": city_id, "neighbourhood_id": hood_ids[r["neighbourhood"]], "host_id": host_id,
                "property_type": r["property_type"], "room_type": r["room_type"], "accommodates": r["accommodates"],
                "bedrooms": r["bedrooms"], "beds": r["beds"], "bathrooms": r["bathrooms"], "bathrooms_text": r["bathrooms_text"],
                "amenities": amenities, "nightly_minor": int(round(r["price"] * 100)),
                "min_nights": r["min_nights"] or 1, "max_nights": r["max_nights"] if (r["max_nights"] or 0) and r["max_nights"] < 1125 else None,
                "min_nights_by_date": ranges([(x["date"], x["min_nights"]) for x in mins], r["min_nights"] or 1),
                "number_of_reviews": r["number_of_reviews"], "reviews_last_12_months": r["reviews_ltm"] or 0,
                "rating": r["rating"], "ratings": {k: r["rating_" + k] for k in
                                                  ("accuracy", "cleanliness", "checkin", "communication", "location", "value")},
                "first_review": r["first_review"], "last_review": r["last_review"], "review_dates": dates,
                "position": [round(r["lat"], 5), round(r["lng"], 5)],
                "calendar": {"start": cal["start_date"], "avail": cal["avail"]} if cal else {"start": c["data_date"], "avail": ""},
            })
            provenance.append({"listing_id": lid, "source": "Inside Airbnb", "licence": "CC BY 4.0",
                               "city": c["name"], "data_date": c["data_date"], "source_listing_id": r["id"]})
    out = {"schema": "openstay.catalog-sample.v1", "seed": SEED,
           "source": {"name": "Inside Airbnb", "url": "https://insideairbnb.com/get-the-data/", "licence": "CC BY 4.0",
                      "attribution": "Data from Inside Airbnb (insideairbnb.com), CC BY 4.0. Names are regenerated pseudonyms."},
           "cities": cities, "neighbourhoods": hoods, "hosts": sorted(hosts.values(), key=lambda h: h["id"]), "listings": listings}
    base = os.path.abspath(args.out_dir)
    os.makedirs(os.path.join(base, "fixtures"), exist_ok=True)
    os.makedirs(os.path.join(base, "contribution"), exist_ok=True)
    with open(os.path.join(base, "fixtures/catalog.sample.json"), "w") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    with open(os.path.join(base, "contribution/provenance.json"), "w") as f:
        json.dump({"schema": "openstay.provenance.v1", "source": out["source"],
                   "carried": "room and property type, capacity, bedrooms, beds, bathrooms, amenities, nightly price, minimum and maximum nights, rating and categories, review counts and dates, approximate position, neighbourhood geometry (simplified), currency, data date, the per-night calendar",
                   "generated": "titles, descriptions, host and reviewer names, review text, fees beyond the nightly price, house rules, cancellation policies, the household and its history",
                   "listings": provenance}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    size = os.path.getsize(os.path.join(base, "fixtures/catalog.sample.json"))
    print("cities %d, neighbourhoods %d, hosts %d, listings %d, %d bytes" % (len(cities), len(hoods), len(hosts), len(listings), size))


if __name__ == "__main__":
    main()
