# Reelvane evidence

This file is the current record. Earlier write-ups of the tickets-first checkout, the unknown-showtime button, and the 48e6ab5 screenshot set are gone. The evening reference captures were not replaced.

## App clock, and why tomorrow is 2027-01-01

`apps/reelvane/fixtures/clock.json` is `2026-12-31T20:00:00-08:00`. "Tomorrow" is the next calendar day in `America/Los_Angeles`. That day is 1 January 2027. The date menu is Today, Tomorrow, then Sat, Jan 2. It does not skip a day. A test locks this: `tomorrow is the next Los Angeles calendar day`.

Displayed showtime times use `America/Los_Angeles`, including the exchange list and the confirmation card. A showing with `starts_at` at or before the App clock is refused by `checkout.exchange` (`showtime_unavailable`) and is not listed in the exchange picker.

## Business tests and verify

Run from `/tmp`, so the child process is not started with a hard-coded `/workspace` working directory. The time-zone test resolves the repo root from `__dirname`.

```
cd /tmp
TZ=UTC node --test /workspace/apps/reelvane/tests/business.test.cjs
TZ=America/Los_Angeles node --test /workspace/apps/reelvane/tests/business.test.cjs
```

Both runs: 21 passed, 0 failed. The additions beyond the previous 18 are `exchange refuses a showing that has already started`, `tomorrow is the next Los Angeles calendar day`, and `an approved refund keeps exchanged status and blocks later changes`.

```
TZ=UTC node runtime/cli.cjs verify --app apps/reelvane --with examples/apps/mail
TZ=America/Los_Angeles node runtime/cli.cjs verify --app apps/reelvane --with examples/apps/mail
```

Both runs: 53 checks, `passed: true`.

`node apps/reelvane/examples/checkout-mail.cjs` passed. The Mail message `received_at` is `2026-12-31T20:00:00-08:00`. Mail's own fixture clock is `2026-11-15T09:00:00-08:00` and that file is not edited. `alignMailClock` advances the Mail run to the App clock before the router starts. Advance cannot move a clock backward, so this only works when Mail is still on the earlier fixture time.

## GUI checkout

The steps are Seats, Tickets, Food, Purchase, Confirmation. A hold is created when the ticket counts match the seats. Exchange asks for the same number of new seats on a seat map. The account page loads `reelvane.orders.list` on mount, not only on focus. There is no "Try an unknown showtime" button.

River East 21 auditoriums use the small plan: five rows, a screen, a legend, amenity chips, and recliner glyphs drawn as SVG. The same plan is what `reelvane.seats.get` returns.

## Implementation shots

All of these are from this pass, at 1920×1080 unless noted. They are DOM, SVG, and the catalogue's own images. None of them are cropped reference screenshots.

| File | What it shows |
| --- | --- |
| `implementation/rv-home.jpg` | Home. First hero slide is "A Life in Pieces", the first slide in the 11/30 evening MHTML. |
| `implementation/rv-home-narrow-390.jpg` | Home at 390×844. |
| `implementation/rv-movies.jpg` | Movies grid. |
| `implementation/rv-movies-empty.jpg` | Movie search with no match. |
| `implementation/rv-movie-detail.jpg` | Disney's Hexed. No second title over the wordmark. Bar is 1 HR 50 MIN, rating, release, genre. Red fountain-drink strip under the bar. |
| `implementation/rv-theatres.jpg` | Theatres. Label and placeholder differ. Markets are alphabetical. |
| `implementation/rv-theatre-landing.jpg` | River East 21 landing: SVG exterior, Get Tickets, poster rail. |
| `implementation/rv-theatre-showtimes.jpg` | That theatre's board on Tomorrow. |
| `implementation/wf1-01-showtime-board.jpg` | Same board. |
| `implementation/rv-food.jpg` | Food hero and the three Explore Menus cards. The Dine-In card is not an exterior sign. |
| `implementation/rv-stubs.jpg` | Stubs opens on Insider under a Rewards / Perks & Possibilities lockup. |
| `implementation/rv-signin.jpg` | Sign in. |
| `implementation/wf2-01-seatmap-empty.jpg` | Seats, nothing selected. Small room, screen, legend, amenity chips. |
| `implementation/wf2-02-seats-selected.jpg` | Two seats selected. |
| `implementation/wf2-03-tickets.jpg` | Tickets, one type per selected seat. |
| `implementation/wf2-f1-ticket-count-blocked.jpg` | Continue stays disabled when the ticket count does not match the seats. |
| `implementation/wf3-01-food-start.jpg` | Food step. |
| `implementation/wf3-02-food-added.jpg` | A concession added. |
| `implementation/wf4-01-purchase-empty.jpg` | Purchase, empty. |
| `implementation/wf4-f1-empty-form-errors.jpg` | Required-field errors. |
| `implementation/wf4-02-purchase-filled.jpg` | Purchase filled. |
| `implementation/wf5-01-confirmation.jpg` | Confirmation. Two seats. Time reads 1:45 PM PT. |
| `implementation/wf5-02-account-orders.jpg` | Account after the order exists. |
| `implementation/rv-account.jpg` | Account with the exchange map open. |
| `implementation/wf-refund-approved.jpg` | An exchanged order after the refund is approved. The row shows `exchanged` and `refund approved`, and Cancel, Request refund, and Exchange are hidden. |
| `implementation/wf-exchange.jpg` | Exchange. Later showings are labeled in PT. Two new seats are selected. |
| `implementation/wf-admission-rejected.jpg` | Wrong holder: "Admission does not match the ticket." |
| `implementation/rv-admission.jpg` | Same admission result. |

## Evening reference, and the pixel diffs

`reference/2026-11-30-evening/` is the 11/30 capture (JPEG, MHTML, `captures.json`). It was not modified. `comparison/2026-11-30-evening/comparison.md` has the original notes and the after table.

The after measurement scales both sides to 1920×1080 and uses pixelmatch `threshold: 0.1`. The stored reference JPEGs are 1600×900. The cookie notice was not on the Reelvane side. Brand substitution still accounts for a large share of the pixels.

| Page | Before | After |
| --- | --- | --- |
| Home | 71.67% | 72.92% |
| Movies | 31.34% | 28.89% |
| Movie | 69.53% | 64.65% |
| Theatres | 18.74% | 19.08% |
| Theatre landing | 83.21% (landing photo against the board) | 73.59% |
| Showtimes board | 22.96% | 22.67% |
| Food | 63.34% | 56.34% |
| Stubs | 75.70% | 62.89% |
| Seats | 35.61% | 21.29% |

Home did not improve. The evening photograph shows "Calm the Holiday Chaos with Snacks". This carousel opens on the first slide in that night's MHTML, "A Life in Pieces".

## Still open

- The host content security policy is `script-src 'self'`. Trailer iframes that point at YouTube do not play. That policy is not changed here.
- `scripts/size-checks.cjs` still reports the poster set over the profile caps (219 files against 64, and the poster bytes against 1 MiB). Those files were re-encoded earlier and were not shrunk again. The check script and the profile were not edited.
- LifePack jobs still report a pale-apps source integrity mismatch while `lifepacks/` is untouched. The lock was not updated.
- A service worker left over from an older bundle can make a non-hash `/movies` load fail. The supported routes are hash routes.
- Posters and some concession photographs still contain the surveyed brand inside the artwork. The chrome says REELVANE. The theatre landing exterior is an SVG, not a photograph of the building. The seat glyphs are SVG, not a crop of the reference seat map.
- Generated prices and the generated schedule are not AMC's live prices or availability. The diffs above are not a claim of a pixel match.
