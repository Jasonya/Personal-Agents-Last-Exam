#!/usr/bin/env python3
"""Take Waylark's 18 airports from the OurAirports table (public domain).

Build-time only: the App never reads the table. Writes fixtures/airports.sample.json with each airport's name, IATA
and ICAO codes, country, municipality and position as OurAirports publishes them, plus the city Waylark shows and the
IANA time zone, which OurAirports does not carry and which are set here by hand. Carriers, routes, schedules, fares and
seats are not from any source: tools/build-seeds.cjs generates them.

Usage: python3 tools/sample_airports.py --csv PATH/airports.csv [--retrieved 2026-12-07T21:36:11Z]
"""
import argparse
import csv
import hashlib
import json
import os

AIRPORTS = [
    # IATA, the city Waylark shows, IANA zone
    ("JFK", "New York", "America/New_York"), ("BOS", "Boston", "America/New_York"), ("ALB", "Albany", "America/New_York"),
    ("IAD", "Washington", "America/New_York"), ("ATL", "Atlanta", "America/New_York"), ("MIA", "Miami", "America/New_York"),
    ("ORD", "Chicago", "America/Chicago"), ("DFW", "Dallas", "America/Chicago"), ("DEN", "Denver", "America/Denver"),
    ("LAS", "Las Vegas", "America/Los_Angeles"), ("LAX", "Los Angeles", "America/Los_Angeles"),
    ("SFO", "San Francisco", "America/Los_Angeles"), ("SEA", "Seattle", "America/Los_Angeles"), ("HNL", "Honolulu", "Pacific/Honolulu"),
    ("LHR", "London", "Europe/London"), ("CDG", "Paris", "Europe/Paris"), ("NRT", "Tokyo", "Asia/Tokyo"), ("CUN", "Cancún", "America/Cancun"),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", required=True)
    ap.add_argument("--retrieved", default="2026-12-07T21:36:11Z")
    ap.add_argument("--out-dir", default=os.path.join(os.path.dirname(__file__), ".."))
    args = ap.parse_args()
    raw = open(args.csv, "rb").read()
    rows = {}
    for r in csv.DictReader(raw.decode("utf-8").splitlines()):
        if r["iata_code"] and r["type"] in ("large_airport", "medium_airport"):
            rows.setdefault(r["iata_code"], r)
    out = []
    for code, city, zone in AIRPORTS:
        r = rows[code]
        out.append({"code": code, "icao": r["icao_code"] or r["ident"], "name": r["name"], "municipality": r["municipality"],
                    "city": city, "country": r["iso_country"], "zone": zone,
                    "position": [round(float(r["latitude_deg"]), 4), round(float(r["longitude_deg"]), 4)],
                    "ourairports_id": int(r["id"])})
    doc = {"schema": "waylark.airports-sample.v1",
           "source": {"name": "OurAirports", "url": "https://ourairports.com/data/", "file": "https://davidmegginson.github.io/ourairports-data/airports.csv",
                      "licence": "Public domain (OurAirports data dedication)", "retrieved_at": args.retrieved,
                      "sha256": hashlib.sha256(raw).hexdigest()},
           "set_by_hand": "city as shown and the IANA time zone of each airport",
           "airports": out}
    path = os.path.join(os.path.abspath(args.out_dir), "fixtures/airports.sample.json")
    with open(path, "w") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("%d airports written to %s" % (len(out), path))


if __name__ == "__main__":
    main()
