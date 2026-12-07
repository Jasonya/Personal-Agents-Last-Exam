# OpenStay evidence: first version (M1)

This is the evidence for milestone M1 of the approved proposal
([PR #312](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/312)): workflow 1 (search, map and filters),
workflow 2 (the listing, its calendar and the real total) and the Instant Book path through payment to the trip,
through the GUI, MCP and Mail, and the 24-month history with its coverage report. Request to book, changes,
cancellations and refunds, wishlists and the party are later milestones; see the App README, *Not in this version*.

Recorded on 2026-12-07 from the repository root on macOS with Node v26.8.2. The App's files, every file under
`apps/openstay` except this `evidence/` directory, hash to sha256
`ed8b0f33758611aebf16d15b946e72ef9d2cbfaa1d5320b323a2e2b9e9a7c569` (`app_source_sha256` in
[gui/report.json](gui/report.json), computed by `tests/browser.cjs`).

## Results

| Mode | Command | Result |
| --- | --- | --- |
| Business rules, App only | `cd apps/openstay && npm test` | 11 of 11 tests pass |
| Package verification | `node runtime/cli.cjs verify --app apps/openstay` | passed: 44 checks (runtime 1.6.0, Core API 1.2.0) |
| Public runtime through MCP | `node apps/openstay/tests/runtime.cjs` | 24 checks pass; writes [coverage.json](coverage.json) and [coverage.md](coverage.md) |
| GUI in a real browser | `node apps/openstay/tests/browser.cjs` | 44 checks pass, no page error; 14 screenshots and [gui/report.json](gui/report.json) |
| Booking notice to Mail | `node apps/openstay/examples/booking-to-mail.cjs` | passed: Mail commits the message and Mail's own Agent reads it back |
| Generated files rebuild identically | `node apps/openstay/tools/build-seeds.cjs --check` and `node apps/openstay/tools/build-contracts.cjs --check` | identical |

`tests/browser.cjs` needs the pinned Playwright (`npm ci`) and a Chromium: `npx playwright install chromium`, or an
installed Chrome named by `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. The sequence below was written with
`PALE_WEB_REPORT_DIR=apps/openstay/evidence/gui` and the installed Chrome.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Search, map and filters | required, M1 | not attached yet, see [Reference comparison](#reference-comparison) | steps 1 to 3 | business: catalogue, search; runtime: search through MCP | none | none | GUI, MCP and business passed; the reference half is missing |
| 2. Listing, calendar and the real total | required, M1 | not attached yet | steps 4 to 6 | business: availability, price, listing page | none | none | GUI, MCP and business passed; the reference half is missing |
| 3 (part). Instant Book and its refusals | M1: instant booking; request to book is M2 | not attached yet | steps 7 to 10 | business: preview, confirm, refused confirms; runtime: versions, retries, refused confirm, reset | Mail, below | none | passed |
| 5 (part). Trips | M1: trips; wishlists and the party are M4 | not attached yet | steps 11 and 12 | business: trip stages | none | none | passed |
| Booking confirmation to Mail | required for the booking path, M1 | none | none | `examples/booking-to-mail.cjs` | Mail's record, read by Mail's Agent | none | passed; missing-receiver and incompatible-version cases not run yet |
| Dataset coverage, 2025-01-01 to 2026-12-31 | required | none | none | `tests/runtime.cjs` counts what Core holds after `env.load_seed` | none | [coverage.md](coverage.md) | passed: 172 distinct dates, every month of the window has records |

## GUI sequence

`tests/browser.cjs` drives the App's own controls in headless Chromium 158.0.8127.108 (Playwright 1.56.1) on the
public Host (`runtime/web/server.cjs`): viewport 1440 x 900, browser time zone Asia/Tokyo so that the App's Pacific
and Paris times are checked, run `openstay-browser`, profile `sandbox`, seed `fixtures/minimal.json`, account
`openstay-chen-rivera` owned by Maya Chen. After every browser write the test reads the same run through MCP (the
Host's own Agent connection) and through Infra snapshots; each check is listed in [gui/report.json](gui/report.json).

| Step | Screenshot | Page | Action | Expected | Observed |
| --- | --- | --- | --- | --- | --- |
| 1 | [01-home.png](gui/01-home.png) | `#/` | Open the access link printed by the Host | Home page: the search bar, the three cities with their listing counts and currencies, and room types | three city tiles; prices in USD, GBP and EUR |
| 2 | [02-search.png](gui/02-search.png) | `#/s?city=paris&checkin=2027-02-10&checkout=2027-02-13&adults=2` | In the search bar choose Paris, Feb 10 to Feb 13, 2 adults, and click Search | Stays that can be booked for those nights and two guests, each with its nightly price and total, in the order MCP search returns; the map shows one pin per listing on the page | 49 stays in Paris · Feb 10 – 13, 2027 · 2 guests; 18 pins |
| 3 | [03-search-filtered.png](gui/03-search-filtered.png) | `#/s?…&instant=1&amenity=kitchen&sort=price_asc` | Tick Instant Book and Kitchen, choose Sort: Price: low to high, then click a pin on the map | Fewer stays, cheapest total first, the same list as MCP search with `instant_only`, `amenities: [kitchen]` and `price_asc`; the clicked pin and its card are highlighted | 25 stays; totals start €509.14, €534.77, €646.08 |
| 4 | [04-listing.png](gui/04-listing.png) | `#/rooms/os-par-001?checkin=2027-02-10&checkout=2027-02-13&adults=2` | Click the highlighted listing | Drawn pictures, host and response record, amenities, two months of calendar marking the same open nights as MCP, house rules, the cancellation policy with its version, reviews with dates, and the price breakdown equal to `openstay.stays.quote` line by line | Cozy 1-bedroom rental unit in Batignolles-Monceau; total €509.14 |
| 5 | [05-calendar-min-stay.png](gui/05-calendar-min-stay.png) | `#/rooms/os-par-001?checkin=2027-02-10&checkout=2027-02-11&adults=2` | On the calendar click Feb 10, then Feb 11 | A one-night stay: the booking box names the minimum stay for that check-in date and Reserve is not offered | Minimum stay for this check-in date is 3 nights |
| 6 | [06-too-many-guests.png](gui/06-too-many-guests.png) | `#/rooms/os-par-001?…&adults=5` | Pick Feb 10 to Feb 13 again, then set Adults to 5 | The booking box names the most guests the place holds; Reserve is not offered | This place has a maximum of 4 guests |
| 7 | [07-confirm-and-pay.png](gui/07-confirm-and-pay.png) | `#/book/os-par-001?…&pv=os-pv-00001` | Set Adults back to 2 and click Reserve | One preview in Core, nothing charged; Confirm and pay shows the trip, the household's payment methods, the policy with its version and the preview's price details | preview os-pv-00001, total €509.14 |
| 8 | [08-card-declined.png](gui/08-card-declined.png) | `#/book/os-par-001?…` | Choose the Lumen card ending 0004 and click Confirm and pay | Refused: the card was declined; no booking, no charge | Payment declined: Lumen ending 0004 was declined. |
| 9 | [09-price-changed.png](gui/09-price-changed.png) | `#/book/os-par-001?…` | Infra applies `openstay.listing.adjust` (+€10.00 a night); choose the Harbor card ending 4417 and click Confirm and pay | Refused: the total changed since the review; nothing was charged; the page offers a new review | The price changed: The total is now €542.74 (was €509.14). |
| 10 | [10-booked.png](gui/10-booked.png) | `#/trips/OS-2701-00038?booked=1` | Review again and click Confirm and pay; the reply to the first confirm is dropped on its way back | The page retries the same request id, Core returns the stored receipt, the trip opens; exactly one booking, one charge of the total, one notice; the booking keeps the policy version | OS-2701-00038, total €542.74; the dropped request was retried once |
| 11 | [11-trips.png](gui/11-trips.png) | `#/trips` | Reload; meanwhile an MCP call books London for one adult; click Trips | Upcoming trips soonest first, including the one booked in the browser and the one booked through MCP, in the order `openstay.trips.list` returns | 39 trips; 4 upcoming |
| 12 | [12-trip-checked-in.png](gui/12-trip-checked-in.png) | `#/trips/OS-2701-00038` | Infra advances the clock to 2027-02-10T16:00:00+01:00, check-in time in Paris; open the trip | The trip is in progress, as `openstay.trips.get` computes in the city's zone | in progress |
| 13 | [13-untrusted-city.png](gui/13-untrusted-city.png) | `#/s?city=%3Cimg…%3E` | Open a search whose city is an HTML image tag with an onerror handler | The tool's input schema refuses the request and the refusal is shown as text; no element is created and no script runs | Arguments do not match inputSchema; no image element |
| 14 | [14-after-reset.png](gui/14-after-reset.png) | `#/trips` | Infra calls `env.reset`; open Trips | The seeded trips again: the two bookings made above are gone | 37 trips |

Checked by the same test and not pictured:

- **Shared state.** Each browser write is read back through MCP: the preview, its total and the booking's listing,
  nights, party, total, charge and policy version. Reload keeps the trip (step 11).
- **Independent updates.** A scenario event (step 9), a separate MCP booking (step 11), a clock change (step 12) and a
  reset (step 14) each show on the page's next read.
- **Business-only access.** The page's session discovers the 12 business tools and no `env.*` operation;
  `env.snapshot`, `env.reset` and `env.apply_event` sent directly from the page are refused with 403, and a business
  call without the request token is refused with 403.
- **No false success.** Every refused action (steps 5, 6, 8 and 9) leaves Core state unchanged and shows its reason.

## Mail

OpenStay builds the booking-confirmation notice as Mail's wire message (`schemas/router-message.schema.json`,
`org.pale.mail.notification.v1`) and keeps it with the booking, `ready`. The platform has no App-side outbox, so the
runner publishes it. In `examples/booking-to-mail.cjs`:

1. **Revisions and binding.** OpenStay from this commit and Mail from `examples/apps/mail` (registry
   `examples/registry.mail.json`), in one run `openstay-mail-example`. Messaging config
   [examples/mail-config.json](../examples/mail-config.json): publisher `openstay`, recipient account `mail-maya`.
2. **Steps.** OpenStay's Agent searches Paris for Feb 10 to Feb 13 for two, previews the cheapest Instant Book stay
   and books it through MCP, then confirms that a retried confirm returns the stored receipt. The runner brings
   Mail's clock to OpenStay's (`env.advance_time` on Mail) and calls `router.publish` with the notice.
3. **Result in Mail.** Booking OS-2701-00038 at `os-par-008` for €369.09, notice `os-n-00108`, router event
   `router-0a276622f0aa17d225b3a1d7b4028319`, receipt `committed`, applied by Mail at 2027-01-05T09:00:00-08:00, the
   time of the booking. Mail's own Agent reads it with `mail.get`: subject "Your OpenStay booking OS-2701-00038 is
   confirmed", from `openstay@pale.example`, first line "Your booking OS-2701-00038 is confirmed." Publishing the
   same message again returns `duplicate` with the same event id.
4. **What this shows.** The local commit (the notice `ready` in OpenStay) and the receiver's commit (Mail's record)
   are separate, and both are checked. Nothing claims that the person read the message. Not run yet: a missing Mail
   and an incompatible message version.

## Reference comparison

The approved plan takes the reference half from the real product: public Airbnb pages for search with the map, a
listing page, the calendar and price breakdown, and the booking flow, captured per workflow with source URL and
capture date, with personal data masked.

| Workflow | Implemented page | Reference | Status |
| --- | --- | --- | --- |
| 1. Search with the map | steps 2 and 3 | airbnb.com search for Paris with dates and guests, map shown | not attached in this commit |
| 2. Listing, calendar and price breakdown | steps 4 to 6 | an airbnb.com listing page: top, calendar, price breakdown | not attached in this commit |
| 3. Confirm and pay | steps 7 to 9 | the airbnb.com confirm-and-pay page reached from a listing | not attached in this commit |
| 5. Trips | steps 11 and 12 | needs an account with a trip | N/A: a trip needs a real booking and payment |

Intentional differences from the reference: the pictures are drawn from the listing id (no photograph is used); the
brand, colours and wording are OpenStay's own; the map is drawn from the neighbourhood outlines, with no map tiles;
there are no experiences, wishlists, messages or translations in this version.

## Remaining for this version

- The reference half (above).
- Mail: the missing-receiver and incompatible-version cases.
- The independent base-runtime validator runs in CI on the PR (`base-runtime-compatibility`), not here.
