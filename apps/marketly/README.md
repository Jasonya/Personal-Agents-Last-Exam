# Marketly

A general marketplace App: search and browse a catalogue, compare the offers on one product, build a cart, review
the checkout with every charge in cents and a delivery window, place the order, and follow it. Marketly is an
independent synthetic brand; nothing is bought, paid or shipped, and no live retailer, carrier or bank is contacted.
Proposal and review: [PR #311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311).

This is the **first version** (the search-to-checkout spine, milestone M1 of the proposal). What it does not do yet
is listed under [Not in this version](#not-in-this-version).

## Run

From the repository root (Node 18 or 22, no install):

```sh
node runtime/web/server.cjs --app marketly --registry apps/marketly.registry.json --run marketly-demo --profile sandbox
```

Open the access link the Host prints. `sandbox` allows the business writes; `scenario` allows reads only. The
Agent MCP service alone: `node apps/marketly/service.cjs --role agent --run marketly-demo`.

## Test

```sh
cd apps/marketly && npm test                 # business rules through every tool (node --test)
node runtime/cli.cjs verify --app apps/marketly
node apps/marketly/tests/runtime.cjs         # the public runtime: MCP, versions, retries, reset, every seed
node apps/marketly/tests/browser.cjs         # a real browser on the Web Host: npm ci, then npx playwright install chromium
node apps/marketly/examples/purchase-to-mail.cjs   # an order's notice delivered to real Mail through Messaging
```

Results, the ordered GUI sequence with its screenshots, the Mail demonstration, the coverage report and the
reference comparison are indexed in [evidence/README.md](evidence/README.md).

## Tools

| tool | effect | what it does |
| --- | --- | --- |
| `marketly.catalog.departments` | read | the 8 departments and their product counts |
| `marketly.catalog.search` | read | words match the title, brand and category (every word must match); filters for department, category, brand, price, rating, next-day and stock; sorts by relevance, price, rating, review count; 24 a page with the exact total and the matching departments and brands. Each row shows its best offer: the cheapest new one in stock, else the cheapest in stock (with the next-day filter, among next-day offers in stock) |
| `marketly.products.get` | read | a product, every offer on it cheapest first (seller, condition, pack, price, member price, stock left, dispatch days, the standard delivery window), the featured offer (the one a results row shows), its rating histogram and reviews |
| `marketly.policies.get` | read | the printed rules: delivery options and prices, membership, coupons and stacking, tax by state, checkout timing |
| `marketly.account.get` | read | the household: people, addresses, payment methods (never a card number or verification code), membership, coupons |
| `marketly.cart.get` | read | the cart at current prices and stock, and how far it is from free standard delivery |
| `marketly.orders.list`, `marketly.orders.get` | read | orders newest first with their progress at the current time; one order with lines, units, charges, promise, returns, refunds and notices |
| `marketly.cart.add`, `.set_quantity`, `.remove` | write | change the cart; never beyond the stock left; at most 10 of one offer |
| `marketly.checkout.preview` | write | review the cart for an address, a payment method, a delivery option and an optional coupon; holds 15 minutes; charges nothing |
| `marketly.checkout.confirm` | write | place the order a preview describes |

Every write carries `request_id` and `expected_version`; Core returns the stored receipt for a repeated request and
`stale_version` for an old one. Setup, reset, snapshot, seeds and events are Infra-only (`env.*`).

## The rules (exact, in cents)

- Item price: the offer's price, or its member price for a Marketly Plus member when no coupon is used.
  **Member prices and coupons do not combine**: with a coupon every item is at its regular price.
- Coupon: one per order, on the items it covers (`departments`), from its minimum subtotal; percent discounts are
  rounded half-up. An unknown, expired, used-up or out-of-scope code refuses the preview (`coupon_not_applicable`).
- Delivery: standard $5.99 in 4-6 business days, free when the items come to $35 or more and for members; two-day
  $9.99, free for members; next-day $14.99 ($7.99 for members), only when every item is next-day eligible.
- Tax: the delivery state's rate on the items less the coupon, rounded half-up; delivery is not taxed.
- Total = items - coupon + delivery + tax.
- Delivery window: the option's business days after the day the order counts from (2 pm Pacific or later counts
  from the next day), plus the slowest dispatch of its items minus one. One counting zone, `America/Los_Angeles`.
- Confirm rechecks the cart, stock, every price and the delivery date against the preview. Any change refuses the
  order and charges nothing (`cart_changed`, `stock_unavailable`, `price_changed`, `promise_changed`,
  `preview_expired`, `preview_used`). A declined card is `payment_declined`; a card that needs its holder's code is
  `verification_required` until the code is given (`verification_failed` if it is wrong); a gift card must cover the
  whole total.
- Progress is computed when read from the clock: placed, preparing, shipped, out for delivery, delivered; `late`
  once the promise has passed without a delivery.

## Data

- **Catalogue:** 1,200 products, 150 from each of Electronics, Home & Kitchen, Tools & Home Improvement,
  Automotive, Sports & Outdoors, Toys & Games, Office Products and Pet Supplies. Titles, brands, category paths,
  ratings, rating counts, prices and up to four specification facts are real item metadata from Amazon Reviews 2023 (Hou et al., arXiv 2403.03952),
  sampled with a fixed seed by `tools/sample_catalog.py`; `contribution/provenance.json` maps every product to its
  source file and parent ASIN. The release pages state no licence (checked 2026-12-07), so no review text is carried.
- **Generated** (`tools/build-seeds.cjs`, fixed seed, `--check` rebuilds and compares): 2,283 offers from Marketly
  and 14 synthetic sellers (new, renewed and used, single and two-packs), rating histograms solved from each real
  average, delivery options, coupons, the membership, a tax table, a household of three and its 24 months of orders
  (2025-01 through 2026-12) with late, lost, damaged and returned outcomes, refunds and notices, and a one-line
  description of each product.
- **Review text** is synthetic, derived when read from each product's own fields (`src/reviews.cjs`) and marked
  `synthetic: true`. Product pictures are drawn on the page from the product id; no photograph is used.
- **Seeds:** `fixtures/minimal.json` (the household at 2027-01-05 09:00 Pacific: an active membership, two years of
  orders, three open ones, two items in the cart), `fixtures/seeds/new-shopper.json` (one person, nothing yet) and
  `fixtures/seeds/lapsed-member.json` (the membership ended on 2027-01-01). Each fits the 2 MiB request cap.
  Two of the open orders carry a delivery date after the seed clock; it takes effect when the clock reaches it,
  and [evidence/coverage.md](evidence/coverage.md) lists it as scheduled, not as history.

## Mail

On a confirmed order the App builds the order-confirmation notice as Mail's own wire message
(`schemas/router-message.schema.json`, `org.pale.mail.notification.v1`) and keeps it with the order (`ready`). The
platform has no App-side outbox, so a runner publishes it through Messaging; Mail commits its own record.
`examples/purchase-to-mail.cjs` places an order through MCP, publishes the notice and reads it back from Mail.

## Not in this version

Shipment events and their matching rules (promise missed, split, damaged, lost, delivered), cancellation, returns,
replacements and refunds, membership join and cancel, repeat orders, household permissions (ordering for someone
else), the shipment, return and refund Mail notices, and two of the five planned seeds. These are milestones M2-M5
of the proposal.
