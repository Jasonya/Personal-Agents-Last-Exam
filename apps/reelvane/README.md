# Reelvane

Reelvane is a PALE environment for the cinema website. The browser page is the thing the agent operates. Theatre names come from the v8 catalogue. The chrome says Reelvane.

## Evidence

Review evidence (AMC reference and Reelvane screenshots, ordered GUI sequences, MCP receipts, test results and the delivery evidence index) is in [evidence/README.md](evidence/README.md). It is not a runtime asset.

## What is included

- 520 theatres (10 hand-written houses plus the public sitemap seeds, expanded the same way as v8)
- 220 movies
- 149 trailer records (YouTube ids)
- 290 posters in `media/posters` (219 JPEG, 71 SVG)
- The v8 showtime generator. It is not a stored list. From the 2026-11-18 America/Los_Angeles anchor, 2026-12-01 has 87,152 showtimes and the 30-day window has 2,942,300. `reelvane.showtimes` pages any theatre and date in the live window.
- One booked order in every month from 2025-01 through 2026-12

## Run

From the repository root, with Node 18 or newer:

```bash
node apps/reelvane/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/reelvane
node apps/reelvane/scripts/size-checks.cjs
node runtime/web/server.cjs --app reelvane --registry apps/reelvane/registry.json --port 4317
```

The web command prints an access link. Open that link. The pages are home, movies, movie detail with poster and trailer, theatres, a showtime board, a seat map, and the six checkout steps (tickets, seats, food, guest, purchase, confirmation), plus orders and account.

`apps/reelvane` is not in the default `apps.registry.json`, so the shared runtime suite does not load this catalogue.

## Size

PALE's loader calls `assets.check` before business verification. Putting all 290 posters in the asset catalog aborts that load, so the other checks never run. The posters stay in `media/posters`. The page reads each one through `reelvane.poster`, which stays inside the app package. The shared Web Host is not changed. `scripts/size-checks.cjs` runs `runtime/core/assets.cjs` `inspect` on every JPEG. Those checks fail on `asset_count_limit` (219 is over 64) and `bundle_size` (the JPEG bytes are over 1 MiB). The same script estimates the JSON for the 87,152 showtimes on 2026-12-01 and compares it with the 2 MiB JSON-RPC line limit in `runtime/core/mcp.cjs`.

The SVG posters are in the package and are served. They are not in that JPEG bundle because the asset checker has no SVG signature, and a MIME failure would not be a size failure.

No file here is large enough to need Git LFS, and this repository does not use LFS. The posters are ordinary git files. The marketing stills that lived under the v8 `public/amc` tree are not in this package; some of those files are larger than the per-file asset cap and they were not part of the poster archive.

## Clock

`fixtures/clock.json` is 2026-12-31T20:00:00-08:00, so every seeded month is already in the past when the app starts. The showtime window is the next 30 local days from the run clock.
