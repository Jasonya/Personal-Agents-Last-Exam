# Marketly evidence: first version (M1)

This is the evidence for milestone M1 of the approved proposal
([PR #311](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311)): workflow 1 (search, filter and
compare offers) and workflow 2 (cart, checkout and the placed order) through the GUI, MCP and Mail, and the 24-month
history with its coverage report. Workflows 3 to 5 are later milestones; see the App README, *Not in this version*.

Recorded on 2026-12-07 from the repository root on macOS with Node v26.8.2. The App's files, every file under
`apps/marketly` except this `evidence/` directory, hash to sha256
`30cf73bb7ce579c0aa497ee7c419e1a5722d946ab44905d19cfe0fbf702a3821` (`app_source_sha256` in
[gui/report.json](gui/report.json), computed by `tests/browser.cjs`).

## Results

| Mode | Command | Result |
| --- | --- | --- |
| Business rules, App only | `cd apps/marketly && npm test` | 13 of 13 tests pass |
| Package verification | `node runtime/cli.cjs verify --app apps/marketly` | passed: 42 checks in 2 stages (runtime 1.6.0, Core API 1.2.0) |
| Submission check as CI runs it | `node runtime/ci/verify-submissions.cjs . <out> <base>` | `marketly: PASS` |
| Full reference suite | `npm test` | 22 of 22 stages pass |
| Public runtime through MCP | `node apps/marketly/tests/runtime.cjs` | 28 checks pass; writes [coverage.json](coverage.json) and [coverage.md](coverage.md) |
| GUI in a real browser | `node apps/marketly/tests/browser.cjs` | 49 checks pass, no page error; 16 screenshots and [gui/report.json](gui/report.json) |
| Order notice to Mail | `node apps/marketly/examples/purchase-to-mail.cjs` | passed: Mail commits the message and Mail's own Agent reads it back |
| Generated files rebuild identically | `node apps/marketly/tools/build-seeds.cjs --check` and `node apps/marketly/tools/build-contracts.cjs --check` | identical |

`tests/browser.cjs` needs the pinned Playwright (`npm ci`) and a Chromium: `npx playwright install chromium`, or an
installed Chrome named by `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. The sequence below was written with
`PALE_WEB_REPORT_DIR=apps/marketly/evidence/gui` and the installed Chrome.

## Delivery evidence index

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Search, filter and compare offers | required, M1 | not attached yet, see [Reference comparison](#reference-comparison) | steps 1 to 4 and 6 | business: catalogue, search, product page, featured offer; runtime: search through MCP | none | none | GUI, MCP and business passed; the reference half is missing |
| 2. Cart, checkout and the placed order | required, M1 | N/A for the pages that need an account, see [Reference comparison](#reference-comparison) | steps 5 and 7 to 16 | business: cart, preview, member price and coupon, confirm, refused confirms, payment, progress; runtime: versions, retries, refused confirm, reset | Mail, below | none | passed |
| Order confirmation to Mail | required for the purchase path, M1 | none | none | `examples/purchase-to-mail.cjs` | Mail's record, read by Mail's Agent | none | passed; missing-receiver and incompatible-version cases not run yet |
| Dataset coverage, 2025-01-01 to 2026-12-31 | required | none | none | `tests/runtime.cjs` counts what Core holds after `env.load_seed` | none | [coverage.md](coverage.md) | passed: 237 distinct dates, every month of the window has records |
| Workflows 3 to 5 | M2 to M4 | | | | | | not in this version |

## GUI sequence

`tests/browser.cjs` drives the App's own controls in headless Chromium 158.0.8127.108 (Playwright 1.56.1) on the
public Host (`runtime/web/server.cjs`): viewport 1280 x 900, browser time zone Asia/Tokyo so that the App's Pacific
dates are checked, run `marketly-browser`, profile `sandbox`, seed `fixtures/minimal.json`, account
`marketly-chen-rivera` owned by Maya Chen. After every browser write the test reads the same run through MCP (the
Host's own Agent connection) and through Infra snapshots; each check is listed in [gui/report.json](gui/report.json).

| Step | Screenshot | Page | Action | Expected | Observed |
| --- | --- | --- | --- | --- | --- |
| 1 | [01-home.png](gui/01-home.png) | `#/` | Open the access link printed by the Host | Home page: one tile per department with its most-reviewed products; the cart in the header holds the seeded items | 8 department tiles; cart count 3 |
| 2 | [02-search.png](gui/02-search.png) | `#/search?query=drill` | Type "drill" in the search box and press Enter | Results with the same total and order as `marketly.catalog.search {query: "drill"}`; department, rating, brand, price and delivery filters on the left | 1-9 of 9 results for "drill" |
| 3 | [03-search-sorted-filtered.png](gui/03-search-sorted-filtered.png) | `#/search?query=drill&sort=price_asc&fast_only=1` | Choose Sort by: Price: Low to High, then click "Next-day eligible" in the filter rail | Fewer results, cheapest first, each showing a next-day offer in stock; the same list as MCP search with `sort: price_asc, fast_only: true` | 1-6 of 6 results; prices start $6.99, $17.99, $22.69 |
| 4 | [04-product.png](gui/04-product.png) | `#/product/mk-p-00428` | Click the first result | Buy box with the featured offer (the one the results row showed) and its delivery window; every offer in a table, cheapest first | 3 offers; featured: New from Marketly at $6.99, arrives Monday, January 11 to Wednesday, January 13 |
| 5 | [05-added-to-cart.png](gui/05-added-to-cart.png) | `#/product/mk-p-00428` | Choose Qty: 2 in the buy box and click Add to cart | A status line confirms the cart subtotal; the header count rises by two; MCP `marketly.cart.get` holds the line | Added to cart. Cart subtotal $74.22 (5 items). |
| 6 | [06-offer-added.png](gui/06-offer-added.png) | `#/product/mk-p-00428` | In All offers, click Add to cart on the Used, Like New offer from Quarry Lane Renewed (only 1 left) | That seller's offer is added as its own cart line | Added to cart. Cart subtotal $79.21 (6 items). |
| 7 | [07-cart-refused.png](gui/07-cart-refused.png) | `#/cart` | Open the cart; meanwhile an MCP call adds one item; set the one-left line to Qty: 2 | The stale page is refused as `stale_version`, re-reads and asks once more; the seller has one left, so that is refused with the reason; the box returns to Qty: 1; the MCP-added line appears | Not enough stock: Only 1 left in stock from this seller. |
| 8 | [08-cart-edited.png](gui/08-cart-edited.png) | `#/cart` | Set the tape to Qty: 2; click Delete on the training pads | The new quantity, no pads, the other lines unchanged; the subtotal equals MCP `marketly.cart.get` | 4 lines, 6 items, subtotal $57.48 |
| 9 | [09-coupon-refused.png](gui/09-coupon-refused.png) | `#/checkout` | Choose "Lee Chen – Dad" (Oregon) and Two-day delivery, type coupon NOTACODE, click Review your order | The review is refused with the reason; Core state is byte-for-byte unchanged | Coupon not applied: That code is not valid. |
| 10 | [10-review.png](gui/10-review.png) | `#/checkout` | Clear the coupon and click Review your order again | The summary of the preview Core stored: items, free two-day delivery for a member, no Oregon tax, a 15-minute hold shown in Pacific time | total $57.48; Prices held until 9:15 AM Pacific; arriving Friday, January 8 |
| 11 | [11-price-changed.png](gui/11-price-changed.png) | `#/checkout` | Infra applies `marketly.offer.adjust` (+$1.00 on the featured offer); click Place your order | Refused with the reason; no order, notice or charge; the page asks for a new review | The price changed: The total is now $59.48 (was $57.48). |
| 12 | [12-order-placed.png](gui/12-order-placed.png) | `#/orders/MK-2701-00096?placed=1` | Review again and click Place your order; the reply to the first confirm is dropped on its way back | The page retries the same request id, Core returns the stored receipt, the order page opens; exactly one order and one notice | MK-2701-00096, total $59.48; the dropped request was retried once |
| 13 | [13-orders.png](gui/13-orders.png) | `#/orders` | Reload, then click Returns & Orders | The new order first, as `marketly.orders.list` returns it | 96 orders; first MK-2701-00096 |
| 14 | [14-order-later.png](gui/14-order-later.png) | `#/orders/MK-2701-00096` | Infra advances the clock to 2027-01-07T18:00:00-08:00; click View order details | The status `marketly.orders.get` computes at the new time | Shipped |
| 15 | [15-untrusted-search.png](gui/15-untrusted-search.png) | `#/search?query=…` | Search for `<img src=x onerror="window.injected=true">` | The words are shown as typed; no element is created and no script runs | No results for the literal text; `window.injected` is undefined |
| 16 | [16-after-reset.png](gui/16-after-reset.png) | `#/orders` | Infra calls `env.reset`; click Returns & Orders | The seeded history again: the order placed above is gone and the header cart holds the seeded items | first order MK-2701-00093; cart count 3 |

Checked by the same test and not pictured:

- **Shared state.** Every browser write is read back through MCP: the cart lines and quantities, the preview's
  address, payment, delivery option and total, and the order's total, lines, address and preview. Reload keeps the
  order (step 13).
- **Independent updates.** A separate MCP write (step 7), a scenario event (step 11), a clock change (step 14) and a
  reset (step 16) each show on the page's next read.
- **Business-only access.** The page's session discovers the 13 business tools and no `env.*` operation;
  `env.snapshot`, `env.reset` and `env.load_seed` sent directly from the page are refused with 403, and a business
  call without the request token is refused with 403.
- **No false success.** Every refused action (steps 7, 9 and 11) leaves Core state unchanged and shows its reason;
  a refused quantity is drawn again from the committed cart.

## Mail

Marketly builds the order-confirmation notice as Mail's wire message (`schemas/router-message.schema.json`,
`org.pale.mail.notification.v1`) and keeps it with the order, `ready`. The platform has no App-side outbox, so the
runner publishes it. In `examples/purchase-to-mail.cjs`:

1. **Revisions and binding.** Marketly from this commit and Mail from `examples/apps/mail` (registry
   `examples/registry.mail.json`), in one run `marketly-mail-example`. Messaging config
   [examples/mail-config.json](../examples/mail-config.json): publisher `marketly`, recipient account `mail-maya`.
2. **Steps.** Marketly's Agent searches, adds an offer, reviews and places the order through MCP, then confirms
   that a retried confirm returns the stored receipt. The runner brings Mail's clock to Marketly's
   (`env.advance_time` on Mail) and calls `router.publish` with the notice (`runtime/messaging/service.cjs`).
3. **Result in Mail.** Order MK-2701-00096, notice `mk-n-00285`, router event
   `router-02e4ce7dc45f2d4ab672b04356d773d9`, receipt `committed`, applied by Mail at 2027-01-05T09:00:00-08:00, the
   time of the order. Mail's own Agent reads the message with `mail.get`: subject "Your Marketly order
   MK-2701-00096 is confirmed", from `marketly@pale.example`, first line "Thank you for your order MK-2701-00096."
   Publishing the same message again returns `duplicate` with the same event id.
4. **What this shows.** The local commit (the notice `ready` in Marketly) and the receiver's commit (Mail's record)
   are separate, and both are checked. Nothing claims that the person read the message. Not run yet: a missing
   Mail and an incompatible message version.

## Reference comparison

The approved plan takes public pages (search results, a product page) from the author's own browser with personal
data masked, and takes nothing from a lived-in signed-in account. A page that needs an account is paired only with a
fresh account holding made-up data, if one can be made without a real identity; otherwise its row is N/A.

| Workflow | Implemented page | Reference | Status |
| --- | --- | --- | --- |
| 1. Search results, filters, sort | steps 2 and 3 | amazon.com search results page, public | not attached in this commit |
| 1. Product page and its offers | steps 4 and 6 | amazon.com product page with its other sellers, public | not attached in this commit |
| 2. Cart | steps 7 and 8 | amazon.com cart; it can be filled without signing in | not attached in this commit |
| 2. Checkout | steps 9 to 11 | amazon.com checkout, which needs sign-in | not attached: a fresh account with a made-up name and email address has not been tried yet |
| 2. Order placed, Your Orders, order detail | steps 12 to 14 | needs an account that has placed an order | N/A: placing one needs a real purchase and payment |

The candidate captures from the author's recording sessions on 2026-12-02 came from a signed-in browser. They are
not attached until the author settles which captures may be published and how they are masked.

Intentional differences from the reference: the pictures are drawn from the product id (no photograph is used); the
brand, colours and wording are Marketly's own; the offers sit in a table on the product page instead of a side
panel; there are no advertisements, protection plans, financing or recommendations.

## Remaining for this version

- The reference half of workflow 1, the cart and the checkout (above).
- Mail: the missing-receiver and incompatible-version cases.
- The independent base-runtime validator runs in CI on the PR (`base-runtime-compatibility`), not here.
