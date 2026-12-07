# Waylark

A travel-agency App: search flights between 18 airports, compare fare families, hold seats with the all-in price,
book with each traveller's details and documents, and follow the trip. Waylark is an independent synthetic agency;
its six carriers are fictional, nothing is ticketed or paid, and no airline, hotel or bank is contacted.
Proposal and review: [PR #313](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/313).

This is the **first version** (flight search through booking and the history, milestone M1 of the proposal). What
it does not do yet is listed under [Not in this version](#not-in-this-version).

## Run

From the repository root (Node 18 or 22, no install):

```sh
node runtime/web/server.cjs --app waylark --registry apps/waylark.registry.json --run waylark-demo --profile sandbox
```

Open the access link the Host prints. `sandbox` allows the business writes; `scenario` allows reads only. The
Agent MCP service alone: `node apps/waylark/service.cjs --role agent --run waylark-demo`.

## Test

```sh
cd apps/waylark && npm test                  # business rules through every tool (node --test)
node runtime/cli.cjs verify --app apps/waylark
node apps/waylark/tests/runtime.cjs          # the public runtime: MCP, versions, retries, reset, every seed
node apps/waylark/tests/browser.cjs          # a real browser on the Web Host: npm ci, then npx playwright install chromium
node apps/waylark/examples/booking-to-mail.cjs    # a booking's notice delivered to real Mail through Messaging
```

Results, the ordered GUI sequence with its screenshots, the Mail demonstration, the coverage report and the
reference comparison are indexed in [evidence/README.md](evidence/README.md).

## Tools

| tool | effect | what it does |
| --- | --- | --- |
| `waylark.airports.list` | read | the 18 airports with city, country, time zone, position and the carriers flying from each |
| `waylark.flights.search` | read | flights on a date: nonstop and one-stop on one carrier (60 minutes to 6 hours between flights), times local to each airport; every itinerary with its fare families for the cabin, seats left, the per-adult fare and the all-in total for the party; filters for stops, carriers, departure time and checked bags; sorts by price, duration, departure or arrival; 15 a page with the exact total |
| `waylark.flights.get` | read | one itinerary: legs, the connection, and every fare family in both cabins with what it permits and its rule version |
| `waylark.fares.families` | read | fare families with their rules and rule versions, by carrier |
| `waylark.policies.get` | read | Waylark's service fee, hold time and terms with their versions; taxes and carrier fees; passenger ages; documents |
| `waylark.account.get` | read | travellers with dates of birth and documents (passport numbers masked); payment methods (never a card number or code) |
| `waylark.holds.get` | read | a hold: journeys, families, party, the price it keeps and when it runs out |
| `waylark.trips.list`, `waylark.trips.get` | read | trips with their stage at the current time; one trip by booking id or record locator with legs, e-tickets, rule versions, price lines, charges, refunds and credits |
| `waylark.holds.create` | write | hold seats on one journey, or two for a round trip, in a fare family for a party: seats and the all-in price kept for 20 minutes; nothing is charged |
| `waylark.holds.release` | write | let a hold go; its seats return at once |
| `waylark.bookings.confirm` | write | book a hold with one traveller per seat and infant, passports for a border, and a household payment method |

Every write carries `request_id` and `expected_version`; Core returns the stored receipt for a repeated request and
`stale_version` for an old one. Setup, reset, snapshot, seeds and events are Infra-only (`env.*`).

## The rules (exact, in cents)

- **Fares.** Each leg's adult fare is a base plus its great-circle distance (long-haul abroad on its own rates),
  times the fare family, the carrier, the month, the day of the week and how far ahead it is priced, rounded to the
  dollar. A child (2 to 11) pays 75% and an infant on a lap (under 2) 10% of the adult fare. Ages count on the first
  departure date.
- **Taxes and carrier fees.** Domestic: 7.5% of the fare plus $15.10 a leg; abroad: $95 a direction per seat and $25
  per infant.
- **Waylark service fee.** $12 a seat at home, $25 abroad, on its own line; not refundable.
- **Holds.** A hold keeps the seats and the price for 20 minutes and charges nothing; a release or its expiry gives the
  seats back. A hold keeps its price while the clock moves; the fare changes only if the airline changes it.
- **Booking** re-checks the hold (`hold_expired`, `hold_not_active`, `hold_used`), the travellers against the party
  and their ages (`passengers_mismatch`, `passenger_type_mismatch`, `invalid_name`), passports for a trip that crosses
  a border, valid at least 6 months after the last arrival (`document_required`, `document_rejected`), the seats
  (`seats_unavailable`), the fare (`price_changed`) and the fare rules (`fare_rules_changed`). A declined card is
  `payment_declined`; a card that needs its holder's code is `verification_required` until the code is given
  (`verification_failed` if it is wrong). Any refusal books and charges nothing.
- **Versions.** A booking keeps each fare family's rule version and Waylark's terms version in force when it was made
  (Coastline Saver changed on 2026-08-01; Waylark's terms on 2026-04-01).
- **Stage.** A trip is upcoming until its first departure, in progress until its last arrival, then completed.

## Data

- **Airports:** 18, from the [OurAirports](https://ourairports.com/data/) table (public domain), retrieved
  2026-12-07 with its sha256 in `fixtures/airports.sample.json` (`tools/sample_airports.py`): names, codes, countries,
  municipalities and positions. The city shown and each time zone are set by hand.
- **Generated** (`tools/build-seeds.cjs`, fixed seed, `--check` rebuilds and compares): six fictional carriers
  (Bayline, Crestway, Prairiejet, Coastline, Atlantis Airways, Kite Pacific), their 46 routes and 206 daily
  departures with block times from distance, three fare families each with rule versions, seats, the fare, tax and fee
  rules, Waylark's terms, and a household of four (Maya Chen, Alex Rivera, Lee Chen and Iris Chen-Rivera) with
  passports and payment methods and its trips from 2025-01 through 2026-12: cancellations by the traveller and by the
  carrier with refunds and airline credits, schedule changes and notices.
- **Seeds:** `fixtures/minimal.json` (the household at 2027-01-05 09:00 Pacific with two years of trips, two upcoming
  ones and a hold about to run out) and `fixtures/seeds/first-time.json` (Maya alone, one passport and one card).
  Each fits the 2 MiB request cap.

## Mail

On a confirmed booking the App builds the booking-confirmation notice as Mail's own wire message
(`schemas/router-message.schema.json`, `org.pale.mail.notification.v1`) and keeps it with the booking (`ready`). The
platform has no App-side outbox, so a runner publishes it through Messaging; Mail commits its own record.
`examples/booking-to-mail.cjs` books a flight through MCP, publishes the notice and reads it back from Mail.

## Not in this version

Hotels, rooms and rate plans; changes, cancellations and refunds resolved against both the airline's rule and
Waylark's terms through the tools (the history already carries cancellations, refunds and credits); supplier requests;
schedule-change and cancellation events; packages; travellers and permissions (booking for someone else); Calendar,
Contacts and Files; check-in and e-ticket release; and three of the five planned seeds. These are milestones M2 to M4
of the proposal.
