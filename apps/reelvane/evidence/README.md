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

Each `.jpg` has a sibling `.mhtml` saved at the same moment with Chrome `Page.captureSnapshot` (`format: 'mhtml'`), the same call as `evidence/scripts/amc-reference-capture.mjs`. The reusable script is `evidence/scripts/reelvane-mhtml-capture.mjs`. Viewport is 1920×1080 except `rv-home-narrow-390`, which is 390×844. No two files in this folder share an md5.

| File | What it shows |
| --- | --- |
| `rv-home` | Home. First hero slide is "A Life in Pieces". |
| `rv-home-narrow-390` | The same home page at 390×844. |
| `rv-movies` | Movies grid. |
| `rv-movies-empty` | Movie search with no match. |
| `rv-movie-detail` | Disney's Hexed. No title over the wordmark. Bar reads 1 HR 50 MIN. Fountain-drink strip under the bar. |
| `rv-theatres` | Theatres. Label "City, state, or theatre name", placeholder "Try Chicago or 60601". Markets alphabetical. |
| `rv-theatre-landing` | River East 21 landing: SVG exterior, Get Tickets, poster rail. |
| `wf1-01-theatre-landing` | The same landing, scrolled to the Now playing rail. Start of the showtimes flow. |
| `rv-showtimes-index` | Disney's Hexed showtimes index. |
| `rv-showtimes-board` | River East 21 board on Tomorrow. |
| `rv-theatre-showtimes` | That theatre's board before Tomorrow is chosen. |
| `wf1-02-showtime-board` | Tomorrow board, scrolled to the priced pills. |
| `rv-food` | Food hero and the three Explore Menus cards. No exterior sign on Dine-In. |
| `rv-stubs` | Stubs opens on Insider. Hero is REELVANE STUBS / Perks & Possibilities. |
| `rv-signin` | Sign in. |
| `rv-seats` | Empty River East Dolby seat map. Reference pair for the AMC seat page. |
| `wf2-01-seatmap-empty` | Checkout seats step, legend hidden, nothing selected. |
| `wf2-02-seats-selected` | Two seats selected. |
| `wf2-03-tickets` | Tickets, one type per selected seat. |
| `wf2-f1-ticket-count-blocked` | Continue stays off when the ticket count does not match the seats. |
| `wf3-01-food-start` | Food step. |
| `wf3-02-food-added` | A concession added. |
| `wf4-01-purchase-empty` | Purchase, empty. |
| `wf4-f1-empty-form-errors` | Required-field errors. |
| `wf4-f2-declined-card` | Card ending 0002: "The test card was declined." |
| `wf4-02-purchase-filled` | Purchase filled with the approving test card. |
| `wf5-01-confirmation` | Confirmation. Two seats. 1:45 PM PT. |
| `wf5-02-confirmation-after-reload` | The same confirmation after a reload. The show time is still 1:45 PM PT. |
| `rv-account` | Account on mount. Orders loaded, including ones the GUI did not just write. |
| `wf5-03-account-orders` | The GUI order on the account list. |
| `wf5-04-api-order-mount` | An API-made Focker In-Law order visible after account mount. |
| `wf-exchange` | Two-seat exchange: dropdown reads dolby 4:30pm PT, two new seats selected, and "Exchanged to dolby 4:30pm PT." |
| `wf-exchange-past-refused` | Exchange of a showing that already started: "That showtime is not available." |
| `wf-refund-approved` | Full account page. Exchanged orders with `refund approved` have no Cancel, Request refund, or Exchange. |
| `rv-admission` | Door check-in form, empty. |
| `wf-admission-rejected` | Order filled, holder "Someone Else": "Admission does not match the ticket." |
| `wf-mail-inbox` | Mail inbox. Confirmation, exchange, and refund notices for the same orders. |

## Reference and implementation MHTML pairs

| Evening reference | Reelvane snapshot | Reelvane route |
| --- | --- | --- |
| `amc-home.mhtml` | `rv-home.mhtml` | `#/` |
| `amc-movies.mhtml` | `rv-movies.mhtml` | `#/movies` |
| `amc-movie-detail.mhtml` | `rv-movie-detail.mhtml` | `#/movies/disney-s-hexed-72478` |
| `amc-theatres.mhtml` | `rv-theatres.mhtml` | `#/movie-theatres` |
| `amc-theatre-landing.mhtml` | `rv-theatre-landing.mhtml` | `#/movie-theatres/chicago/river-east-21` |
| `amc-showtimes-index.mhtml` | `rv-showtimes-index.mhtml` | `#/movies/disney-s-hexed-72478/showtimes` |
| `amc-showtimes-board.mhtml` | `rv-showtimes-board.mhtml` | `#/movie-theatres/chicago/river-east-21/showtimes` on Tomorrow |
| `amc-seats.mhtml` | `rv-seats.mhtml` | Tomorrow 1:45 PM Dolby seats, nothing selected |
| `amc-food.mhtml` | `rv-food.mhtml` | `#/food-and-drink` |
| `amc-stubs.mhtml` | `rv-stubs.mhtml` | `#/amcstubs` |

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
