# Reelvane delivery evidence (GUI, MCP/API, business tests)

Evidence index for `docs/submission-evidence.md` §1 and the delivery evidence index. Screenshots here are review evidence only. They are not runtime assets: `reelvane.media` / `reelvane.poster` resolve paths only under `apps/reelvane/media`, and nothing in `evidence/` is listed in `app.json`, the asset catalog or the web bundle.


## Read this first: what is current (2026-11-30 evening)

The sections below "Capture context" were written for the `8ba2c32` capture. Several of their statements no longer describe the App. These are stale:

- the "GUI checkout is browser-local" wording
- the checkout sequence `wf2-*` to `wf5-*`
- the "Not implemented" rows

Checkout, exchange, refund and admission now go through the App tools. Use the folders in this section for the current state.

| Folder | What it is |
| --- | --- |
| [reference/2026-11-30-evening/](reference/2026-11-30-evening/) | AMC reference recapture, about 7:33–7:37 PM PT. Ten pages are saved as `amc-<page>.jpg` with an `amc-<page>.mhtml` beside each. The MHTML is the unmodified `Page.captureSnapshot` output from `scripts/amc-reference-capture.mjs` at `469d99d`. The pages are home, movies, Disney's Hexed detail, theatres, the River East 21 landing page, its showtimes board, `/showtimes` (redirected to the board), the public seat map, food & drink, and Stubs. The folder also holds the first-pass screenshots from the same evening (`real-*-top/down.jpg`, about 7:06–7:16 PM PT). [captures.json](reference/2026-11-30-evening/captures.json) lists URL, final URL, title, `captured_at`, `challenged` and viewport for every file. The browser was headful Chrome with a fresh profile and no sign-in, with no UA spoofing or stealth. No page was challenged. The largest MHTML is `amc-stubs.mhtml` at 5.2 MB, and none is over 15 MB. JPEGs are 1600 px wide. |
| [comparison/2026-11-30-evening/](comparison/2026-11-30-evening/) | Side-by-side `pair-rv-*.jpg` (AMC left, Reelvane right) and [comparison.md](comparison/2026-11-30-evening/comparison.md) with the pixel-diff table and the ranked differences. REELVANE branding is intentional. |
| [implementation/2026-11-30-48e-verify/](implementation/2026-11-30-48e-verify/) | GUI verification of `48e6ab5` (the App code is unchanged at `469d99d`) at 1920×1080 on a local Web Host. It covers: seat map equal to `reelvane.seats.get`, concession, guest checkout, declined card 0002, purchase with 4242, reload then write, account exchange (including `showtime_unavailable` and the multi-seat failure), refund and refused cancel, cancelled and used orders without actions, admission with the wrong and right holder, and empty search. `sheet.jpg` is the contact sheet. |

**Known issues in the `48e6ab5` verification**

1. The GUI exchange sends one seat, so any multi-seat order fails with "Exchange the same number of seats." (`14-exchange-done.jpg`). A single-seat order exchanges (`27-exchange-single-seat-order.jpg`).
2. The exchange dropdown labels times in UTC and lists showings that already started. `reelvane.orders.exchange` accepted a move to a showing 8.5 h before the App clock.
3. The account page reloads orders only on window focus or after a GUI write. An order created through the tools does not appear until then.
4. The account panel shows a "Try an unknown showtime" test button.
5. The Mail notice `received_at` is 2026-11-15T09:00-08:00, not the App clock.
6. `tests/business.test.cjs` "showtime ids do not depend on the host time zone" spawns with `cwd: '/workspace'`. It fails on any checkout outside `/workspace`, which leaves 17/18 tests passing and makes `verify --with examples/apps/mail` fail at the business stage. The showtime ids themselves matched in `TZ=UTC` and `TZ=America/Los_Angeles`.

`examples/checkout-mail.cjs` and `examples/deliver-dependents.cjs` both passed.

**`pale-env:gui-layout-compare`.** The capture script carries this label. No file in `docs/`, `runtime/`, `tools/` or the rest of the repository defines it, so there is no required implementation-side MHTML layout to follow.

## Capture context

| Item | Value |
| --- | --- |
| App commit captured | `8ba2c32` (`proposal/reelvane-movie-tickets`), App version 1.0.0 |
| Runtime / Host | PALE runtime 1.6.0, `node runtime/web/server.cjs --app reelvane --registry apps/reelvane/registry.json --port 4320`, Node v25.2.1, macOS |
| Browser | Chrome 158.0.8127.37. Reelvane: headless, a fresh browser context per run. AMC reference: a normal (headful) window with a fresh profile and no sign-in |
| Viewport | 1280×900 (plus one 390×844 narrow shot) |
| Synthetic run/account | Seed account `reelvane-maya`. GUI guest: Maya Chen, `maya.chen@example.test`, phone 818-555-0142, test card 4242 4242 4242 4242, 12/29, CVV 123, ZIP 91502. No real personal data |
| Capture time | 2026-11-30, 18:01–18:11 PST (UTC times are in `reference/captures.json` and `state/capture-*.json`) |
| App virtual clock | `fixtures/clock.json`: 2026-12-31T20:00:00-08:00 |

Reproduce: start the Web Host as above, then run `node evidence/scripts/reelvane-capture.mjs pages|checkout|api` against headless Chrome with CDP on 9333. The script reads the access link from the host log; adjust its path. AMC reference shots come from `node evidence/scripts/amc-reference-capture.mjs '<json list>'` against a normal Chrome window on CDP 9334. That script only navigates, scrolls and takes screenshots.

## 1. Reference and implementation pairs

The AMC captures are live pages from `www.amctheatres.com`, read-only, with no sign-in, no form submission and no cart. No Cloudflare, Queue-it or bot challenge appeared (`challenged: false` in `reference/captures.json`), so no Wayback fallback was needed. All marks and imagery on those captures belong to AMC; they are included only as a workflow reference.

| Page / state | AMC reference (live, URL, PST capture time) | Reelvane implementation (hash route) | Workflow |
| --- | --- | --- | --- |
| Home | [amc-home](reference/amc-home.jpg): `https://www.amctheatres.com/`, 18:01 | [rv-home](implementation/rv-home.jpg) `#/`; narrow: [rv-home-narrow-390](implementation/rv-home-narrow-390.jpg) | 1 Discovery |
| Movies | [amc-movies](reference/amc-movies.jpg): `/movies`, 18:02 | [rv-movies](implementation/rv-movies.jpg) `#/movies` | 1 |
| Movie detail (Disney's Hexed) | [amc-movie-detail](reference/amc-movie-detail.jpg): `/movies/disney-s-hexed-72478`, 18:09. The hero art had not rendered when the automated capture ran | [rv-movie-detail](implementation/rv-movie-detail.jpg) `#/movies/disney-s-hexed-72478` | 1 |
| Theatres | [amc-theatres](reference/amc-theatres.jpg): `/movie-theatres`, 18:02 | [rv-theatres](implementation/rv-theatres.jpg) `#/movie-theatres` | 1 |
| Theatre showtimes (Burbank 16) | [amc-theatre-showtimes](reference/amc-theatre-showtimes.jpg): `/movie-theatres/los-angeles/amc-burbank-16/showtimes`, 18:10 | [rv-theatre-showtimes](implementation/rv-theatre-showtimes.jpg) (today) and [wf1-01-showtime-board](implementation/wf1-01-showtime-board.jpg) (tomorrow) | 1 |
| Seat map | [amc-ticket-select](reference/amc-ticket-select.jpg): `/showtimes/147919448` redirects to `/showtimes/147919448/seats`, 18:03. Public, with no sign-in | [wf2-03-seatmap-empty](implementation/wf2-03-seatmap-empty.jpg), [wf2-04-seats-selected](implementation/wf2-04-seats-selected.jpg) | 2 Seats |
| Food & drink | [amc-food](reference/amc-food.jpg): `/food-and-drink`, 18:03 | [rv-food](implementation/rv-food.jpg) `#/food-and-drink`; checkout step: [wf3-01](implementation/wf3-01-food-start.jpg) | 3 Concessions |
| Membership (Stubs) | [amc-stubs](reference/amc-stubs.jpg): `/amcstubs`, 18:09. The hero art had not rendered | [rv-stubs](implementation/rv-stubs.jpg) `#/amcstubs` | 4 |
| Sign in | **Not captured.** AMC sign-in is a modal behind a header button and has no public page (`/sign-in` returns AMC's 404 page). Opening it was not done in the automated capture, and nothing was typed. Needs a hand-taken redacted capture or a reviewed alternative | [rv-signin](implementation/rv-signin.jpg) `#/sign-in` | 4 |
| Ticket types, food step, guest/member step, payment, confirmation | **Reference stops at the seat map.** On AMC, these steps need seats held in a real session; reaching them would mean adding to a cart and continuing checkout, which this capture does not do | [wf2-01](implementation/wf2-01-tickets-start.jpg), [wf3-02](implementation/wf3-02-food-added.jpg), [wf4-01](implementation/wf4-01-guest-or-member.jpg), [wf4-02](implementation/wf4-02-payment-empty.jpg), [wf5-01](implementation/wf5-01-confirmation.jpg) | 2–5 |

## 2. Ordered demonstrations (GUI)

Captured by `reelvane-capture.mjs checkout` in one fresh browser context. Log: [state/capture-checkout.json](state/capture-checkout.json).

**W1 Discovery → W2 tickets and seats → W3 concessions → W4 guest and payment → W5 confirmation**

| # | Start state | Action (control) | Expected | Observed | Shot |
| --- | --- | --- | --- | --- | --- |
| 1 | Burbank 16 board, Today | "Try Tomorrow ›" (no showtimes remain today on the page's clock) | Tomorrow's board | 2026-12-01 board with format groups and times | [wf1-01](implementation/wf1-01-showtime-board.jpg) |
| 2 | Board | Time link `#/showtimes/burbank-16~72478~dolby~20261201~1345/tickets` (Disney's Hexed, Dolby, 1:45 PM) | Tickets step, 0 tickets | Tickets step 1 of 6, Continue disabled | [wf2-01](implementation/wf2-01-tickets-start.jpg) |
| 3 | 0 tickets | "Increase adult" ×2 | 2 adult, summary updates | 2 adult; summary shows tickets $35.68 | [wf2-02](implementation/wf2-02-tickets-2-adult.jpg) |
| 4 | 2 tickets | Continue | Seat map, nothing selected | 82 open, 39 unavailable seats; "0 of 2 selected" | [wf2-03](implementation/wf2-03-seatmap-empty.jpg) |
| 5 | Seat map | Click two open seats | 2 selected | G7 and G8 selected, "Seats match your tickets." | [wf2-04](implementation/wf2-04-seats-selected.jpg) |
| 5f | 2 of 2 selected | Click a third open seat | Refused | "Choose 2 seats to match your tickets."; still 2 selected | [wf2-f1](implementation/wf2-f1-extra-seat-refused.jpg) |
| 5f | 2 of 2 selected | Click occupied A6 | Not selectable | The button is `disabled` ("Seat A6, unavailable"); the selection is unchanged | (state only, in the log) |
| 6 | Seats | Continue | Food step | Food & Drink step 3 | [wf3-01](implementation/wf3-01-food-start.jpg) |
| 7 | No food | "Increase Classic Popcorn" ×2, then "Decrease" ×1 (edit) | 1 line | 1× Classic Popcorn; food $9.29, total $53.38 | [wf3-02](implementation/wf3-02-food-added.jpg) |
| 8 | Food | Continue | Member or guest step | "Sign in or continue as a guest" | [wf4-01](implementation/wf4-01-guest-or-member.jpg) |
| 9 | Guest step | "Continue as guest" | Payment form | Empty form | [wf4-02](implementation/wf4-02-payment-empty.jpg) |
| 9f | Empty form | "Place Order" | Field errors, no order | 8 field errors; the URL stays on `/purchase` | [wf4-f1](implementation/wf4-f1-empty-form-errors.jpg) |
| 9f | Card `1234 5678`, expiry 01/24, CVV 12, ZIP 9150 | "Place Order" | Invalid card refused, no order | Card, expiry, CVV and ZIP errors; stays on `/purchase` | [wf4-f2](implementation/wf4-f2-invalid-card-errors.jpg) |
| 10 | Valid synthetic card entered | — | — | Filled form | [wf4-03](implementation/wf4-03-payment-filled.jpg) |
| 11 | Filled | "Place Order" | Confirmation with order number | `CT-540212`, QR, seats G7 and G8, 1× Classic Popcorn, total $53.38 | [wf5-01](implementation/wf5-01-confirmation.jpg) |
| 12 | Confirmation | Browser reload | Same order | Same `CT-540212` page after reload | [wf5-02](implementation/wf5-02-confirmation-after-reload.jpg) |
| 13 | — | `#/account` | Order listed | The guest order list renders | [wf5-03](implementation/wf5-03-account-orders.jpg) |

**Observed gap: GUI checkout is browser-local.** `reelvane.list` through the Host returned **24 orders before and 24 after** step 11 ([state/gui-checkout-list-before-after.json](state/gui-checkout-list-before-after.json)). `CT-540212` exists only in that browser context's `localStorage`. The checkout pages do not call `reelvane.hold` or `reelvane.purchase`, and the seat map does not read `reelvane.seats`. The GUI checkout therefore does **not yet** meet the proposal's "GUI and `reelvane.*` leave the same version and receipt". The payment step also has no declining test card: any card that passes the format check is accepted.

## 3. State and test evidence (Agent MCP through the Host)

Each call below goes through the Web Host's `/api/call`, which forwards to the App's real Agent MCP connection (`runtime/web/server.cjs`, `client.call`). Full requests and responses are in [state/api-receipts.json](state/api-receipts.json); the log is in [state/capture-api.json](state/capture-api.json). Showtime: `burbank-16~85176~caption~20261231~1115`, seats A6 and A7.

| Step | Call | Expected | Observed status / version |
| --- | --- | --- | --- |
| Read seats | `reelvane.seats` | ok | ok, `{epoch 1, revision 0}` |
| Hold | `reelvane.hold` (request_id R1, expected_version r0) | committed | committed `hold-1`, r1 |
| Duplicate | Same R1 and same arguments | Stored receipt | committed `hold-1`, `duplicate: true`, r1 (no second effect) |
| Idempotency conflict | Same R1, different seats | Rejected | `idempotency_conflict`, r1 |
| Stale version | New request_id, expected_version r0 | Rejected | `stale_version`, r1 |
| Seat taken | New request_id, r1, seat A6 again | Rejected | `invalid_state` "One of those seats is already held.", r1 |
| Missing hold | `reelvane.purchase` with an unknown hold | Rejected | `not_found`, r1 |
| Purchase | `reelvane.purchase` hold-1, guest Maya Chen | committed | committed `order-1`, r2 |
| Duplicate purchase | Same request_id | Stored receipt | committed `order-1`, `duplicate: true`, r2 |
| Re-purchase of a consumed hold | New request_id | Rejected | `not_found`, r2 |
| Persisted record | `reelvane.get order-1` | booked | `status: booked`, seats A6 and A7, 2400 cents |
| Independent update visible in GUI | Fresh browser context → `#/account` | `order-1` listed | Listed ([wf5-04](implementation/wf5-04-api-order-visible-in-fresh-gui.jpg)); the GUI seeds orders from `reelvane.list` on load |
| Cancel | `reelvane.cancel order-1` | committed | committed, r3; history `created`, `cancelled` |
| Cancel again | New request_id, r3 | Rejected | `invalid_state` "already cancelled", r3 |
| Empty filter | `reelvane.catalogue` movies, query `zzzz-no-such-title` | ok, empty | ok, total 0 |
| Unknown id | `reelvane.movie no-such-movie` | not_found | not_found |

Business tests: `node apps/reelvane/tests/business.test.cjs` gives **6/6 pass**. The relevant test is "a hold can be purchased once and a second hold of the same seat fails"; others cover reads not changing state, unknown ids, monthly coverage, events, and escaping.
Host verify: `node runtime/cli.cjs verify --app apps/reelvane` gives **44/44 checks plus the business and event-example stages pass** (pre-evidence report: [state/verify-8ba2c32.json](state/verify-8ba2c32.json)). Verify does not exercise App write idempotency; the duplicate, conflict and stale rows above are the evidence for that.

## 4. Intentional differences

- Brand: chrome and copy say REELVANE, with no AMC logo in the chrome. Real theatre names keep their place names (for example "REELVANE Burbank 16"). Some collected marketing images still show AMC artwork, such as the food hero and the gift-card banner. This is a known residue for the media/provenance revision.
- Checkout order: Reelvane goes Tickets → Seats → Food → Member/Guest → Payment → Confirmation (the proposal's six steps). AMC opens the seat map first.
- Payment is synthetic: a format check only, no processor, and the confirmation says no card was charged.
- Membership and sign-in stay inside this browser and contact no rewards service.
- Showtimes and prices are generated, not observed AMC availability; the board says so.
- Trailers: the Host CSP blocks YouTube frames, so "Watch Trailer" cannot play inside PALE. The App does not call YouTube.
- Media: the full v8 media set is in the package; the PALE size checks still fail (see the App README).

## 5. Not yet achievable in the GUI or the App (honest gaps)

| Proposal §2 item | State at 8ba2c32 |
| --- | --- |
| GUI checkout persisted through `reelvane.hold` and `reelvane.purchase` | **Not implemented**: browser-local (see §2) |
| Hold expiry / `hold_expired`, `reelvane.holds.release` | Not implemented (no expiry, no release tool) |
| Concessions on the App (`checkout.preview`, `unknown_item`) | GUI only, not persisted; `reelvane.food` is read-only |
| Member price, matinee stacking (`stacking_rejected`), weekly allowance, `age_rule_blocked`, `rating_unofficial` | Not implemented |
| Declining test card (`payment_declined`) | Not implemented: GUI format check only (invalid format is refused, see 9f) |
| Exchange (`orders.exchange`) | Not implemented; no GUI |
| Refund requested → approved → paid, `already_refunded`, `refund_window_closed` | Not implemented. `reelvane.cancel` exists (MCP only, no GUI control) |
| Theatre-initiated showing change (`reelvane.showing.cancelled` / `moved`), Mail notice | Not implemented; the only event type is `reelvane.upsert` |
| Admission check | Not implemented |
| GUI clock vs App clock | The GUI board uses the browser date (2026-12-01); the App window uses the virtual clock (2026-12-31), so GUI showtime ids are not the App's bookable ids |
| GUI empty-filter result | Not demonstrated in the GUI; shown through MCP (total 0) |
| Dependency flows (Mail, Calendar, Contacts, Files) | Not delivered: `app.json` `dependencies: []`, so §2 of submission-evidence is N/A for this revision |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 Discovery (films, theatres, showtimes) | Required; App 8ba2c32, runtime 1.6.0, Chrome 158 | [home](reference/amc-home.jpg), [movies](reference/amc-movies.jpg), [detail](reference/amc-movie-detail.jpg), [theatres](reference/amc-theatres.jpg), [showtimes](reference/amc-theatre-showtimes.jpg): live 2026-11-30 | rv-home/movies/detail/theatres/showtimes, [wf1-01](implementation/wf1-01-showtime-board.jpg) | verify 44/44 (published I/O for catalogue/movie/showtimes); business "catalogue counts…", "unknown ids…"; MCP empty filter total 0, unknown → not_found | N/A (no dependency) | Monthly order coverage is the business test "every month 2025-01..2026-12"; full date report pending | **Passed** for browsing. Gap: GUI empty-filter state not shown; GUI clock ≠ App clock |
| 2 Seat hold | Required | [seat map](reference/amc-ticket-select.jpg) (live, public) | wf2-01…04; wf2-f1 extra seat refused; occupied seat disabled | business "a hold can be purchased once…"; MCP hold committed, duplicate, `idempotency_conflict`, `stale_version`, seat taken | N/A | N/A | **Partial**: MCP hold contract passed; GUI seat selection is not written through `reelvane.hold`; no expiry/release |
| 3 Concessions | Required | [food](reference/amc-food.jpg) (live) | wf3-01, wf3-02 (add 2, remove 1) | None: no App tool | N/A | N/A | **Failed (GUI only)**: not persisted; `checkout.preview` / `unknown_item` not implemented |
| 4 Member or guest + synthetic payment | Required | [stubs](reference/amc-stubs.jpg) (live); sign-in modal not captured; AMC payment not reachable without a session | wf4-01, wf4-02, wf4-f1 (empty), wf4-f2 (invalid card), wf4-03 | MCP `reelvane.purchase` committed, duplicate receipt, consumed-hold not_found | N/A | N/A | **Partial**: guest path and format validation work in the GUI; member pricing, allowance, rating rules and the declining card are not implemented; GUI order not persisted |
| 5 Confirmation + orders | Required | Not reachable on AMC without purchase | wf5-01, wf5-02 (reload keeps `CT-540212`), wf5-03, [wf5-04](implementation/wf5-04-api-order-visible-in-fresh-gui.jpg) (MCP order visible in a fresh GUI) | MCP `reelvane.get order-1` booked; `reelvane.list` 24→25 after the MCP purchase, 24→24 after the GUI purchase | N/A | N/A | **Partial**: reload works browser-locally; GUI and MCP receipts differ |
| 5 Exchange | Required | N/A (needs an owned order) | None | None | N/A | N/A | **Not run**: not implemented |
| 5 Refund / cancel | Required | N/A | No GUI control | MCP `reelvane.cancel` committed, then `invalid_state` on repeat | N/A | N/A | **Partial**: cancel only; refund states and posting are not implemented |
| 5 Theatre-initiated showing change | Required | N/A | None | None | Mail notice not delivered | N/A | **Not run**: not implemented |
| Dependencies (Mail/Calendar/Contacts/Files) | Proposed, not delivered in this revision | N/A | N/A | N/A | Not delivered (`dependencies: []`) | N/A | **N/A** for this revision; still owed per the proposal |
| Media bundle size | Platform extension needed | N/A | N/A | `scripts/size-checks.cjs` fails (`asset_count_limit`, `bundle_size`) | N/A | N/A | **Failed (known)**: needs a maintainer decision |

## 6. Revision after b6f2008

Head after this pass is recorded in git. Business tests pass 18/18 with `TZ=UTC` and with `TZ=America/Los_Angeles`. Verify with Mail passes in both zones (53 checks):

`node runtime/cli.cjs verify --app apps/reelvane --with examples/apps/mail`

Showtime dates are computed in `America/Los_Angeles`, not the host zone. The seat map is the rows from `reelvane.seats.get`. Account orders show film and theatre names. Cancel is refused while a refund is approved, and approving a refund does not change an exchanged order back to confirmed. `#/admission` calls `reelvane.admission.check`. Exchange is on the account order, including the `showtime_unavailable` message.

Mail: `node apps/reelvane/examples/checkout-mail.cjs` confirms an order through the Web Host and `mail.get` returns that order's notice. `serve.cjs` keeps a bridge that publishes new notices (purchase, exchange, refund, showing change). `node apps/reelvane/examples/deliver-dependents.cjs` calls `contacts.get`, `calendar.freebusy`, `calendar.create`, `calendar.get`, `files.put`, and `files.read`.

Images were re-encoded in place (mozjpeg quality 78, posters at most 600px wide, other images at most 1600px wide). WebP was not used because the catalogue paths are JPEG and PNG. Before: 687 files, 85,766,702 bytes (219 poster JPEGs, 12,103,293 bytes). After: 687 files, 37,884,262 bytes (219 poster JPEGs, 9,163,710 bytes). `size-checks.cjs` still fails `asset_count_limit` (219>64) and `bundle_size` (9,163,710>1,048,576). Other checks passed (2420/2422).

New implementation shots: [home](implementation/rv-home.jpg), [empty search](implementation/rv-movies-empty.jpg), [showtimes](implementation/rv-theatre-showtimes.jpg), [account](implementation/rv-account.jpg), [admission rejected](implementation/wf-admission-rejected.jpg), [exchange](implementation/wf-exchange.jpg). The 11/30 AMC reference files were not changed.

Still open: the gift slide’s own desktop file is not in the reference pack, so slide 1 reuses the Hexed landscape image. YouTube frames stay blocked by the host CSP. The poster bundle is still over the profile size cap. WebP was not introduced.
