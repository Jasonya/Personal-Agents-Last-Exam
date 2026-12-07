# Waylark evidence: first version (M1)

This is the evidence for milestone M1 of the approved proposal
([PR #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313)): workflow 1 (flight search and fare
families) and workflow 3 (holds, passenger details and payment, then the trip), through the GUI, MCP and Mail, and the
24-month history with its coverage report. Hotels and rate plans, changes and cancellations under both policies,
supplier requests, packages and travellers are later milestones; see the App README, *Not in this version*.

Recorded on 2026-12-07 from the repository root on macOS with Node v26.8.2. The App's files, every file under
`apps/waylark` except this `evidence/` directory, hash to sha256
`b59cbbafffc3eba2f1da034110a669912ecd55762db6bcd26f6995677631ec8c` (`app_source_sha256` in
[gui/report.json](gui/report.json), computed by `tests/browser.cjs`).

## Results

| Mode | Command | Result |
| --- | --- | --- |
| Business rules, App only | `cd apps/waylark && npm test` | 10 of 10 tests pass |
| Package verification | `node runtime/cli.cjs verify --app apps/waylark` | passed: 43 checks (runtime 1.6.0, Core API 1.2.0) |
| Public runtime through MCP | `node apps/waylark/tests/runtime.cjs` | 24 checks pass; writes [coverage.json](coverage.json) and [coverage.md](coverage.md) |
| GUI in a real browser | `node apps/waylark/tests/browser.cjs` | 34 checks pass, no page error; 12 screenshots and [gui/report.json](gui/report.json) |
| Booking notice to Mail | `node apps/waylark/examples/booking-to-mail.cjs` | passed: Mail commits the message and Mail's own Agent reads it back |
| Generated files rebuild identically | `node apps/waylark/tools/build-seeds.cjs --check` and `node apps/waylark/tools/build-contracts.cjs --check` | identical |

`tests/browser.cjs` needs the pinned Playwright (`npm ci`) and a Chromium: `npx playwright install chromium`, or an
installed Chrome named by `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. The sequence below was written with
`PALE_WEB_REPORT_DIR=apps/waylark/evidence/gui` and the installed Chrome.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Flight search and fare families | required, M1 | [ref-1](reference/ref-1-flight-results.png), [ref-2](reference/ref-2-fare-families.png) | steps 1 to 3 | business: catalogue, search, price; runtime: search through MCP | none | none | passed |
| 3. Holds, passengers and payment | required, M1 | [ref-3](reference/ref-3-traveller-details.png) | steps 4 to 8 | business: seats, hold, booking, refused bookings; runtime: versions, retries, refused booking, reset | Mail, below | none | passed |
| 5 (part). Trips | M1: trips; packages, travellers and permissions are M4 | none recorded: trips need an account with a booking | steps 9 and 10 | business: trip stages | none | none | passed; reference N/A |
| Booking confirmation to Mail | required for the booking path, M1 | none | none | `examples/booking-to-mail.cjs` | Mail's record, read by Mail's Agent | none | passed; missing-receiver and incompatible-version cases not run yet |
| Dataset coverage, 2025-01-01 to 2026-12-31 | required | none | none | `tests/runtime.cjs` counts what Core holds after `env.load_seed` | none | [coverage.md](coverage.md) | passed: 145 distinct dates, every month of the window has records |

## GUI sequence

`tests/browser.cjs` drives the App's own controls in headless Chromium 158.0.8127.108 (Playwright 1.56.1) on the
public Host (`runtime/web/server.cjs`): viewport 1440 x 900, browser time zone Asia/Tokyo so that the App's local
airport times are checked, run `waylark-browser`, profile `sandbox`, seed `fixtures/minimal.json`, account
`waylark-chen-rivera` owned by Maya Chen. After every browser write the test reads the same run through MCP (the Host's
own Agent connection) and through Infra snapshots; each check is listed in [gui/report.json](gui/report.json).

| Step | Screenshot | Page | Action | Expected | Observed |
| --- | --- | --- | --- | --- | --- |
| 1 | [01-home.png](gui/01-home.png) | `#/` | Open the access link printed by the Host | The flight search (trip type, from, to, dates, travellers, cabin) and routes from San Francisco | the search and six routes |
| 2 | [02-search.png](gui/02-search.png) | `#/flights?from=SFO&to=JFK&date=2027-02-17&ret=2027-02-21&adults=2` | Choose San Francisco (SFO) to New York (JFK), Feb 17 returning Feb 21, 2 adults, and click Search | Outbound flights, nonstop and one-stop on one carrier, cheapest total first, times local to each airport, the same list as `waylark.flights.search` | 5 flights; cheapest $548.70 for two |
| 3 | [03-fare-families.png](gui/03-fare-families.png) | `#/flights?…&stops=0&carriers=BL&sort=duration` | Tick Nonstop only and Bayline, choose Fastest, then Choose fare on the first flight | The fare families side by side: carry-on, checked bags, seat choice, changes, cancellation, rule version, seats left and the total for two, as `waylark.flights.get` | Basic $548.70 · Main $673.40 · Flex $993.76 |
| 4 | [04-hold.png](gui/04-hold.png) | `#/hold/wl-h-00002` | Select Main on the outbound, then Main on a nonstop return | One active hold with both journeys and no booking; two seats taken in Main; the price it keeps line by line; a 20-minute hold shown in Pacific time | held until 9:20 AM Pacific; total $1,456.10 |
| 5 | [05-hold-released.png](gui/05-hold-released.png) | `#/hold/wl-h-00002` | Click Release hold | The hold is released and its seats return at once; Book and pay is no longer offered | This hold is released. |
| 6 | [06-passport-refused.png](gui/06-passport-refused.png) | `#/hold/wl-h-00003` | Search SFO to Tokyo Narita on Apr 7 for 1 adult, choose Economy Classic, pick Lee Chen, click Book and pay | Refused: Lee's passport runs out before 6 months after arrival; nothing booked | the passport expires on 2027-04-18; this trip needs one valid until at least 2027-10-08 |
| 7 | [07-fare-changed.png](gui/07-fare-changed.png) | `#/hold/wl-h-00004` | Hold the New York trip again; Infra applies `waylark.supplier.change` to the outbound Main fare; click Book and pay | Refused: the airline changed the fare during the hold; no booking, charge or notice; the page offers a new search | the total is now $2,208.60 (was $1,456.10) |
| 8 | [08-booked.png](gui/08-booked.png) | `#/trips/WL-2701-00040?booked=1` | Hold the trip again at the new fare and click Book and pay; the reply is dropped on its way back | The page retries the same request id, Core returns the stored receipt, the trip opens: one booking, one charge of the total, two e-tickets, one notice; the fare rule and terms versions kept | WL-2701-00040 (NBCLBM), total $2,208.60; the dropped request was retried once |
| 9 | [09-trips.png](gui/09-trips.png) | `#/trips` | Reload; meanwhile an MCP call books Alex to Las Vegas; click My trips | Upcoming trips soonest first, including the browser booking and the MCP booking, in the order `waylark.trips.list` returns | 41 trips; 4 upcoming |
| 10 | [10-trip-in-progress.png](gui/10-trip-in-progress.png) | `#/trips/WL-2701-00040` | Infra advances the clock to the outbound's departure; open the trip | In progress, as `waylark.trips.get` computes at the new time | in progress |
| 11 | [11-untrusted-airport.png](gui/11-untrusted-airport.png) | `#/flights?from=%3Cimg…%3E…` | Open a search whose origin is an HTML image tag with an onerror handler | The tool's input schema refuses the request and the refusal is shown as text; no element is created and no script runs | Arguments do not match inputSchema; no image element |
| 12 | [12-after-reset.png](gui/12-after-reset.png) | `#/trips` | Infra calls `env.reset`; open My trips | The seeded trips again: the two bookings made above are gone | 39 trips |

Checked by the same test and not pictured:

- **Shared state.** Each browser write is read back through MCP: the hold, its journeys and seats, the booking's
  journeys, families, travellers, tickets, charge and versions. Reload keeps the trip (step 9).
- **Independent updates.** A scenario event (step 7), a separate MCP booking (step 9), a clock change (step 10) and a
  reset (step 12) each show on the page's next read.
- **Business-only access.** The page's session discovers the 12 business tools and no `env.*` operation;
  `env.snapshot`, `env.reset` and `env.apply_event` sent directly from the page are refused with 403, and a business
  call without the request token is refused with 403.
- **No false success.** Every refused action (steps 6 and 7) leaves Core state unchanged and shows its reason.

## Mail

Waylark builds the booking-confirmation notice as Mail's wire message (`schemas/router-message.schema.json`,
`org.pale.mail.notification.v1`) and keeps it with the booking, `ready`. The platform has no App-side outbox, so the
runner publishes it. In `examples/booking-to-mail.cjs`:

1. **Revisions and binding.** Waylark from this commit and Mail from `examples/apps/mail` (registry
   `examples/registry.mail.json`), in one run `waylark-mail-example`. Messaging config
   [examples/mail-config.json](../examples/mail-config.json): publisher `waylark`, recipient account `mail-maya`.
2. **Steps.** Waylark's Agent searches SFO to Seattle on Feb 11 for one, holds the cheapest nonstop fare and books it
   through MCP, then confirms that a retried booking returns the stored receipt. The runner brings Mail's clock to
   Waylark's (`env.advance_time` on Mail) and calls `router.publish` with the notice.
3. **Result in Mail.** Booking WL-2701-00040 (record locator NBCLBM) on `2027-02-11.BL2962` in `BL-basic` for $122.78,
   notice `wl-n-00083`, router event `router-971bba11579fd008ca7112434dd78ce2`, receipt `committed`, applied by Mail
   at 2027-01-05T09:00:00-08:00, the time of the booking. Mail's own Agent reads it with `mail.get`: subject "Your
   Waylark booking WL-2701-00040 is confirmed", from `waylark@pale.example`. Publishing the same message again returns
   `duplicate` with the same event id.
4. **What this shows.** The local commit (the notice `ready` in Waylark) and the receiver's commit (Mail's record)
   are separate, and both are checked. Nothing claims that the person read the message. Not run yet: a missing Mail
   and an incompatible message version.

## Reference comparison

The reference half is the real product, from the recording the approved proposal names: Trip.com US pages recorded
by a computer-use agent on its own lanes, signed out, between 2026-11-20 and 2026-12-02. Each reference below records
its source URL (session parameters removed), capture time, lane, viewport and file hash in
[reference/captures.json](reference/captures.json). No form was filled, so nothing is masked.

| Workflow | Reference | Captured (UTC) | Implemented | Intentional differences |
| --- | --- | --- | --- | --- |
| 1. Flight results | [ref-1-flight-results.png](reference/ref-1-flight-results.png): JFK to ATL, Wed Feb 10, 1 adult, economy (capture 3554, lane1) | 2026-12-01 09:05:33 | step 2 | Waylark's own carriers, brand, colours and wording; no price calendar strip, banner or price alert; totals are for the whole party |
| 1. Fare families | [ref-2-fare-families.png](reference/ref-2-fare-families.png): the fare options of one JFK to ATL flight (capture 5278, lane1) | 2026-12-02 01:51:17 | step 3 | the families are a table under the flight instead of a side panel; rule versions and seats left are shown for every family |
| 3. Traveller details and price | [ref-3-traveller-details.png](reference/ref-3-traveller-details.png): Who's traveling and price details, JFK to ALB (capture 5208, lane1) | 2026-12-02 00:59:37 | steps 4 to 8 | the household fills the slots and passports come from the account; no seat map or add-ons step; the hold time is shown |
| 5. Trips | none: a trip needs an account with a booking | | steps 9 and 10 | N/A |

The reference screenshots remain Trip.com's own material, included as the comparison evidence the proposal plans.

## Remaining for this version

- Mail: the missing-receiver and incompatible-version cases.
- The independent base-runtime validator runs in CI on the PR (`base-runtime-compatibility`), not here.
