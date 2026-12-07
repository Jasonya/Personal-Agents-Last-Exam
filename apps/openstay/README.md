# OpenStay

A vacation-rental App: search a city with the map, read a listing and its calendar, see the exact total for the
dates and the party, book an Instant Book stay, and follow the trip. OpenStay is an independent synthetic brand;
nothing is booked or paid, and no rental platform, host or bank is contacted.
Proposal and review: [PR #312](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/312).

This is the **first version** (search to booking and the history, milestone M1 of the proposal). What it does not do
yet is listed under [Not in this version](#not-in-this-version).

## Run

From the repository root (Node 18 or 22, no install):

```sh
node runtime/web/server.cjs --app openstay --registry apps/openstay.registry.json --run openstay-demo --profile sandbox
```

Open the access link the Host prints. `sandbox` allows the business writes; `scenario` allows reads only. The
Agent MCP service alone: `node apps/openstay/service.cjs --role agent --run openstay-demo`.

## Test

```sh
cd apps/openstay && npm test                 # business rules through every tool (node --test)
node runtime/cli.cjs verify --app apps/openstay
node apps/openstay/tests/runtime.cjs         # the public runtime: MCP, versions, retries, reset, every seed
node apps/openstay/tests/browser.cjs         # a real browser on the Web Host: npm ci, then npx playwright install chromium
node apps/openstay/examples/booking-to-mail.cjs   # a booking's notice delivered to real Mail through Messaging
```

Results, the ordered GUI sequence with its screenshots, the Mail demonstration, the coverage report and the
reference comparison are indexed in [evidence/README.md](evidence/README.md).

## Tools

| tool | effect | what it does |
| --- | --- | --- |
| `openstay.cities.list` | read | the three cities with their currency, time zone, listing count and data date |
| `openstay.cities.get` | read | one city's tax rule, map bounds and neighbourhood outlines with listing counts |
| `openstay.listings.search` | read | a city, optionally with dates and the party: with dates only stays that can be booked count, each with its total; filters for neighbourhood, nightly price, room type, bedrooms, beds, amenities, Instant Book and Superhost; sorts by recommended, price (the total when dates are given), rating and reviews; 18 a page with the exact total; the map pins are exactly the listings on the page |
| `openstay.listings.get` | read | a listing: facts, amenities by group, house rules, the host and response record, the cancellation policy in force with its version, reviews with their dates, two months of calendar |
| `openstay.calendar.get` | read | up to three months: each night open or not, and the minimum stay for a check-in that day |
| `openstay.stays.quote` | read | whether a stay can be booked for the party, each rule it breaks with its own message, and the exact price breakdown |
| `openstay.policies.get` | read | fees, discounts, taxes by city, the cancellation policies with their versions, how bookings work |
| `openstay.account.get` | read | the household: travellers and payment methods (never a card number or verification code) |
| `openstay.trips.list`, `openstay.trips.get` | read | trips with their stage at the current time; one trip with every price line, the policy version, charges, refunds and notices |
| `openstay.bookings.preview` | write | review an Instant Book stay: re-checks it and holds the quoted total for 15 minutes; charges nothing and holds no night |
| `openstay.bookings.confirm` | write | book the stay a preview describes and pay with a household payment method |

Every write carries `request_id` and `expected_version`; Core returns the stored receipt for a repeated request and
`stale_version` for an old one. Setup, reset, snapshot, seeds and events are Infra-only (`env.*`).

## The rules (exact, in minor units)

- A stay can be booked when every night is open on the listing's calendar and held by no booking; the stay meets
  the minimum nights for its check-in date (and the maximum, if set); adults plus children fit the listed guests;
  there is at least one adult and at most 5 infants; pets only where the listing allows them; check-in is today or
  later in the listing's own city. Each broken rule gives its own message.
- Price: nightly rate x nights; 10% off for 7 to 27 nights, 20% off for 28 or more; the listing's one-time cleaning
  fee (35% of a night for a whole place, 15% for a room, none for shared and hotel rooms); the OpenStay service fee,
  12% of the stay after the discount and with cleaning; taxes: San Francisco 14% of the stay, Paris EUR 3.25 per
  adult per night, London none. Every line is rounded half-up to the cent first; the total is the sum of the lines.
- Amounts stay in the city's currency (USD, GBP, EUR); nothing is converted.
- Confirm re-checks the nights, the minimum stay, the party and the total against the preview. Any change refuses the
  booking and charges nothing (`nights_unavailable`, `min_nights_unmet`, `over_capacity`, `price_changed`,
  `preview_expired`, `preview_used`). A declined card is `payment_declined`; a card that needs its holder's code is
  `verification_required` until the code is given (`verification_failed` if it is wrong). A place that takes
  requests to book is `request_required` in this version.
- A booking keeps the cancellation policy version in force when it was made (Flexible, Moderate, Firm, Strict;
  Moderate changed from 7 to 5 days on 2026-06-01).
- A trip's stage is computed when read, in the listing's zone: upcoming until check-in time, in progress until
  check-out time, then completed.

## Data

- **Listings:** 300, 100 from each of San Francisco, London and Paris, in 25 neighbourhoods. Room and property type,
  capacity, bedrooms, beds, baths, amenities, nightly price, minimum and maximum nights (by check-in date where they
  differ), rating and its categories, review counts and the dates of the latest reviews, approximate position,
  simplified neighbourhood outlines and the per-night calendar come from
  [Inside Airbnb](https://insideairbnb.com/get-the-data/) (CC BY 4.0), as collected on 2026-09-14 (San Francisco),
  2026-09-17 (London) and 2026-09-16 (Paris), sampled with a fixed seed by `tools/sample_listings.py`;
  `contribution/provenance.json` maps every listing to its source listing id. Data from Inside Airbnb, CC BY 4.0.
- **Generated** (`tools/build-seeds.cjs`, fixed seed, `--check` rebuilds and compares): titles and descriptions
  written from each listing's facts; host and reviewer names; host response records; cleaning fees; Instant Book;
  cancellation policies and their versions; house rules; the fee and tax tables; a household of four (Maya Chen,
  Alex Rivera, Lee Chen and Iris Chen-Rivera) and its trips from 2025-01 through 2026-12 with cancellations by guest
  and by host, refunds, the household's own reviews and notices. Listing names, descriptions, review text and real
  names are not carried.
- **Review text** is synthetic, derived when read from the listing's own fields (`src/reviews.cjs`) and marked
  `synthetic: true`; the review dates are the listing's real ones. Pictures are drawn on the page from the listing
  id; no photograph is used.
- **Seeds:** `fixtures/minimal.json` (the household at 2027-01-05 09:00 Pacific with two years of trips and two
  upcoming ones) and `fixtures/seeds/first-time.json` (Maya alone, one card, no trips). Each fits the 2 MiB request cap.

## Mail

On a confirmed booking the App builds the booking-confirmation notice as Mail's own wire message
(`schemas/router-message.schema.json`, `org.pale.mail.notification.v1`) and keeps it with the booking (`ready`). The
platform has no App-side outbox, so a runner publishes it through Messaging; Mail commits its own record.
`examples/booking-to-mail.cjs` books a stay through MCP, publishes the notice and reads it back from Mail.

## Not in this version

Request to book with host accept, decline and expiry; guest changes, cancellations and refunds through the tools
(the history already carries them); host cancellation events; wishlists; party permissions (booking for someone
else); Calendar entries, Contacts and Files; check-in instructions; and three of the five planned seeds. These are
milestones M2 to M4 of the proposal.
