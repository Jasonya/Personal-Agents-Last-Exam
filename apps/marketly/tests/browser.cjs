#!/usr/bin/env node
'use strict';
// Marketly in a real browser on the public Web Host: workflow 1 (find and compare) and workflow 2 (cart to a placed
// order), clicked through the App's own controls. After each browser write the same run is read back through MCP.
// Infra raises a price, advances the clock and resets the run, and the page must show each change. Every step is
// screenshotted in order with the action, what was expected and what was seen (report.json).
//
// Run from the repository root: node apps/marketly/tests/browser.cjs
// Needs the pinned Playwright (npm ci) and Chromium (npx playwright install chromium), or an installed Chrome named by
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. PALE_WEB_REPORT_DIR chooses the report directory (default .artifacts/marketly);
// the sequence in apps/marketly/evidence/gui was written with PALE_WEB_REPORT_DIR=apps/marketly/evidence/gui.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..'), pkg = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/marketly'));
const VIEWPORT = {width: 1280, height: 900}, BROWSER_ZONE = 'Asia/Tokyo';
const money = c => '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const shownPrice = c => '$' + Math.floor(c / 100).toLocaleString('en-US') + String(c % 100).padStart(2, '0');
const unitOf = o => (o.member_price_applies && Number.isInteger(o.member_price_cents) ? o.member_price_cents : o.price_cents);
const condition = c => ({new: 'New', renewed: 'Renewed', used_like_new: 'Used – Like New'})[c] || c;
const STATUS = {placed: 'Ordered', preparing: 'Preparing for shipment', shipped: 'Shipped', out_for_delivery: 'Out for delivery',
  delivered: 'Delivered', lost: 'Lost in transit', cancelled: 'Cancelled'};

// the App's files as served, leaving out the evidence this test writes
function sourceDigest() {
  const hash = crypto.createHash('sha256');
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name), rel = path.relative(pkg, p).split(path.sep).join('/');
      if (rel === 'evidence') continue;
      if (e.isDirectory()) walk(p); else { hash.update(rel); hash.update('\0'); hash.update(fs.readFileSync(p)); }
    }
  })(pkg);
  return hash.digest('hex');
}

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marketly-browser-'));
  const steps = [], checks = [], errors = [];
  const report = {schema: 'marketly.browser-evidence.v1', checked_at: new Date().toISOString(), node: process.version,
    playwright: require('playwright/package.json').version, viewport: VIEWPORT, browser_timezone: BROWSER_ZONE,
    app_source_sha256: sourceDigest(), steps, checks, page_errors: errors, passed: false};
  const check = (name, ok, detail) => { assert.ok(ok, name + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 400))); checks.push(name); };
  let host, infra, browser;
  try {
    host = await start({app: 'marketly', registry: path.join(root, 'apps/marketly.registry.json'), run: 'marketly-browser', stateDir, profile: 'sandbox'});
    infra = new Client('marketly', 'infra', host.run, stateDir, 'marketly-browser-inspector', {registry: host.registry});
    await infra.initialize();
    const agent = host.client; // the Host's own Agent connection: the same run, business tools only
    Object.assign(report, {run: host.run, profile: 'sandbox', seed: 'fixtures/minimal.json',
      account: 'marketly-chen-rivera, owned by person-maya (Maya Chen); household of three, fixtures/binding.json'});
    const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
    browser = await chromium.launch({headless: true, ...(exe ? {executablePath: exe} : {})});
    report.browser = 'Chromium ' + browser.version();
    const context = await browser.newContext({viewport: VIEWPORT, timezoneId: BROWSER_ZONE, locale: 'en-US'});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));

    const settled = () => page.locator('#app[aria-busy=false]').waitFor();
    // a new route is shown once the App has drawn that route (the hash changes before the page is redrawn)
    const shown = async route => {
      await page.waitForURL(route);
      await page.waitForFunction(() => { const a = document.querySelector('#app'); return a.getAttribute('aria-busy') === 'false' && a.dataset.route === location.hash; });
    };
    const snap = () => infra.call('env.snapshot');
    const data = async () => (await snap()).snapshot.data;
    const waitState = async (predicate, what) => {
      for (let n = 0; n < 100; n++) { const d = await data(); if (predicate(d)) return d; await new Promise(r => setTimeout(r, 100)); }
      throw Error('Core state never reached: ' + what);
    };
    const shot = async (name, action, expected, observed, full = false) => {
      const file = String(steps.length + 1).padStart(2, '0') + '-' + name + '.png';
      await page.screenshot({path: path.join(out, file), fullPage: full});
      steps.push({step: steps.length + 1, file, page: new URL(page.url()).hash, action, expected, observed});
    };
    const search = page.getByRole('searchbox', {name: 'Search Marketly'});
    const sideError = page.locator('.mk-side .mk-err');

    // ------------------------------------------------ workflow 1: find and compare
    await page.goto(host.accessUrl);
    await page.locator('.mk-tile').first().waitFor();
    await settled();
    const seeded = await data();
    const seededItems = seeded.cart.lines.reduce((a, l) => a + l.quantity, 0);
    const shownCount = Number(await page.locator('.mk-cart .n').innerText());
    check('The Host serves the App-owned page; the header shows the seeded cart', shownCount === seededItems, {shownCount, seededItems});
    check('The access token is removed from the address bar after sign-in', !page.url().includes('access='));
    await shot('home', 'Open the access link printed by the Host',
      'Home page: one tile per department with its most-reviewed products; the cart in the header holds the seeded items',
      `${await page.locator('.mk-tile').count()} department tiles; cart count ${shownCount}`);

    await search.fill('drill');
    await search.press('Enter');
    await shown(/#\/search\?query=drill$/);
    const found = await agent.call('marketly.catalog.search', {query: 'drill'});
    let bar = norm(await page.locator('.mk-bar h1').innerText());
    check('Search shows the total MCP search reports', bar.includes(`of ${found.total.toLocaleString('en-US')} results`), bar);
    let titles = (await page.locator('.mk-result .t').allInnerTexts()).map(norm);
    check('Search shows the results in the order MCP returns them', JSON.stringify(titles) === JSON.stringify(found.items.map(i => norm(i.title))), titles.slice(0, 3));
    await shot('search', 'Type "drill" in the search box and press Enter',
      'Results with the same total and order as marketly.catalog.search {query: "drill"}; department, rating, brand, price and delivery filters on the left',
      `${bar}; first result "${titles[0]}"`);

    await page.getByRole('combobox', {name: 'Sort by'}).selectOption('price_asc');
    await shown(/sort=price_asc/);
    await page.locator('.mk-rail').getByRole('link', {name: 'Next-day eligible'}).click();
    await shown(/fast_only=1/);
    const narrowed = await agent.call('marketly.catalog.search', {query: 'drill', sort: 'price_asc', fast_only: true});
    bar = norm(await page.locator('.mk-bar h1').innerText());
    titles = (await page.locator('.mk-result .t').allInnerTexts()).map(norm);
    check('Sort and filter give the MCP results for the same arguments', bar.includes(`of ${narrowed.total.toLocaleString('en-US')} results`) &&
      JSON.stringify(titles) === JSON.stringify(narrowed.items.map(i => norm(i.title))), {bar, first: titles[0]});
    const prices = narrowed.items.map(i => unitOf(i.best_offer));
    check('Price: Low to High is in ascending price order', prices.every((p, i) => !i || prices[i - 1] <= p), prices.slice(0, 8));
    await shot('search-sorted-filtered', 'Choose Sort by: Price: Low to High, then click "Next-day eligible" in the filter rail',
      'Fewer results, cheapest first, all next-day eligible; the same list as MCP search with sort price_asc and fast_only',
      `${bar}; prices start ${prices.slice(0, 3).map(money).join(', ')}`);

    const pick = narrowed.items[0];
    check('With the next-day filter every row shows a next-day offer in stock', narrowed.items.every(i => i.best_offer.fast && i.best_offer.in_stock));
    await page.locator('.mk-result .t').first().click();
    await shown(new RegExp('#/product/' + pick.product_id + '$'));
    const shownProduct = await agent.call('marketly.products.get', {product_id: pick.product_id});
    const best = shownProduct.offers.find(o => o.offer_id === shownProduct.featured_offer_id);
    check('The product page shows the product MCP returns', norm(await page.locator('.mk-product h1').innerText()) === norm(shownProduct.product.title));
    const rowIds = await page.locator('#offers tbody tr').evaluateAll(rows => rows.map(r => r.dataset.offerId));
    check('Every offer on the product is listed, in the order MCP returns them', JSON.stringify(rowIds) === JSON.stringify(shownProduct.offers.map(o => o.offer_id)) &&
      norm(await page.locator('#offers h2').innerText()) === `All offers (${shownProduct.offers.length})`, rowIds);
    check('The buy box shows the featured offer at its price', best && best.in_stock &&
      norm(await page.locator('.mk-buy .mk-price').first().innerText()) === shownPrice(unitOf(best)) &&
      norm(await page.locator('.mk-buy').innerText()).includes('Sold by ' + best.seller_name), best);
    const lowStock = shownProduct.offers.find(o => o.in_stock && o.stock_left === 1 && o.offer_id !== best.offer_id);
    check('Another offer on this product has only one left', !!lowStock, shownProduct.offers.map(o => [o.offer_id, o.stock_left]));
    const arrives = norm(await page.locator('.mk-buy b').first().innerText());
    await shot('product', 'Click the first result',
      'Product page: buy box with the featured offer (the one the results row showed) and its standard delivery window; every offer in a table, cheapest first',
      `"${norm(shownProduct.product.title).slice(0, 70)}"; ${shownProduct.offers.length} offers; featured ${condition(best.condition)} from ${best.seller_name} at ${money(unitOf(best))}; arrives ${arrives}`);

    // ------------------------------------------------ workflow 2: cart to a placed order
    const qty = 2;
    await page.locator('.mk-buy').getByRole('combobox', {name: 'Quantity'}).selectOption(String(qty));
    await page.locator('.mk-buy').getByRole('button', {name: 'Add to cart', exact: true}).click();
    await page.locator('.mk-status', {hasText: 'Added to cart'}).waitFor();
    await settled();
    let cart = await agent.call('marketly.cart.get');
    check('Add to cart commits two of the featured offer, readable through MCP', cart.lines.find(l => l.offer_id === best.offer_id)?.quantity === qty, cart.lines);
    check('The header count follows the committed cart', Number(await page.locator('.mk-cart .n').innerText()) === cart.item_count);
    await shot('added-to-cart', 'Choose Qty: 2 in the buy box and click Add to cart',
      'A status line confirms the cart subtotal; the header count rises by two; MCP marketly.cart.get holds the line',
      norm(await page.locator('.mk-status').innerText()));

    await page.locator(`#offers tr[data-offer-id="${lowStock.offer_id}"]`).getByRole('button', {name: 'Add to cart'}).click();
    cart = await (async () => { await waitState(d => d.cart.lines.some(l => l.offer_id === lowStock.offer_id), 'offer added'); return agent.call('marketly.cart.get'); })();
    await page.waitForFunction(n => document.querySelector('.mk-cart .n')?.textContent === String(n), cart.item_count);
    await settled();
    check('The offer chosen in the table is the one added', cart.lines.find(l => l.offer_id === lowStock.offer_id)?.quantity === 1, cart.lines);
    await page.locator(`#offers tr[data-offer-id="${lowStock.offer_id}"]`).scrollIntoViewIfNeeded();
    await shot('offer-added', `In All offers, click Add to cart on the ${condition(lowStock.condition)} offer from ${lowStock.seller_name} (only 1 left)`,
      'That seller\'s offer is added as its own cart line; the header count rises by one', norm(await page.locator('.mk-status').innerText()));

    await page.locator('a.mk-cart').click();
    await shown(/#\/cart$/);
    // a separate permitted write through MCP while the cart page is open: the page's version is now stale
    const side = narrowed.items.find(i => i.product_id !== pick.product_id).best_offer;
    const sideAdd = await agent.call('marketly.cart.add', {offer_id: side.offer_id, quantity: 1, expected_version: (await agent.call('marketly.cart.get')).version, request_id: 'browser-test-mcp-add'});
    check('A separate MCP write commits while the page is open', sideAdd.status === 'committed', sideAdd);
    let before = await data();
    const answers = [], listen = async r => {
      if (!r.url().endsWith('/api/call')) return;
      try { answers.push([r.request().postDataJSON().name, (await r.json()).status]); } catch { /* an aborted reply has no body */ }
    };
    page.on('response', listen);
    const lowBox = page.locator(`.mk-line[data-offer-id="${lowStock.offer_id}"] select`);
    await lowBox.selectOption('2');
    await page.locator('.mk-status[data-error=true]').waitFor();
    await settled();
    page.off('response', listen);
    const tries = answers.filter(([n]) => n === 'marketly.cart.set_quantity').map(([, st]) => st);
    check('The stale page is refused as stale_version, re-reads, and asks once more', JSON.stringify(tries) === JSON.stringify(['stale_version', 'stock_unavailable']), answers);
    const stockError = norm(await page.locator('.mk-status').innerText());
    check('Asking for more than the seller has left is refused with the reason', stockError.startsWith('Not enough stock'), stockError);
    check('The refused change left the cart as it was', JSON.stringify((await data()).cart) === JSON.stringify(before.cart));
    check('The quantity box returns to the committed quantity', await lowBox.inputValue() === '1');
    check('The page now shows the line the MCP write added', await page.locator(`.mk-line[data-offer-id="${side.offer_id}"]`).count() === 1);
    await shot('cart-refused', 'Open the cart; meanwhile an MCP call adds one item; set the one-left line to Qty: 2',
      'The stale page re-reads and asks again; the seller has one left, so it is refused with the reason; the box returns to Qty: 1; the MCP-added line appears',
      stockError, true);

    const [pads, tape] = seeded.cart.lines;
    await page.locator(`.mk-line[data-offer-id="${tape.offer_id}"] select`).selectOption('2');
    await waitState(d => d.cart.lines.find(l => l.offer_id === tape.offer_id)?.quantity === 2, 'quantity 2');
    cart = await agent.call('marketly.cart.get');
    await page.locator('.mk-side b', {hasText: money(cart.subtotal_cents)}).first().waitFor();
    await settled();
    await page.locator(`.mk-line[data-offer-id="${pads.offer_id}"]`).getByRole('button', {name: 'Delete'}).click();
    await page.locator(`.mk-line[data-offer-id="${pads.offer_id}"]`).waitFor({state: 'detached'});
    await settled();
    const afterDelete = await data();
    check('Quantity and delete each commit once and leave the other lines', afterDelete.cart.lines.length === 4 &&
      !afterDelete.cart.lines.some(l => l.offer_id === pads.offer_id) && afterDelete.cart.lines.find(l => l.offer_id === tape.offer_id).quantity === 2 &&
      afterDelete.cart.lines.find(l => l.offer_id === side.offer_id).quantity === 1, afterDelete.cart.lines);
    cart = await agent.call('marketly.cart.get');
    const cartTotal = norm(await page.locator('.mk-side b').first().innerText());
    check('The cart page subtotal is the MCP cart subtotal', cartTotal === money(cart.subtotal_cents), {cartTotal, mcp: cart.subtotal_cents});
    await shot('cart-edited', 'Set the tape to Qty: 2; click Delete on the training pads',
      'The new quantity, no pads, the other lines unchanged; the subtotal equals MCP marketly.cart.get',
      `${cart.lines.length} lines, ${cart.item_count} items, subtotal ${cartTotal}`, true);

    await page.getByRole('button', {name: 'Proceed to checkout'}).click();
    await shown(/#\/checkout$/);
    await page.locator('input[name=address][value=addr-lee]').check();
    await page.locator('input[name=shipping][value=two_day]').check();
    await page.getByRole('textbox', {name: 'Coupon code'}).fill('NOTACODE');
    before = await data();
    await page.locator('#review-order').click();
    await sideError.waitFor();
    const couponError = norm(await sideError.innerText());
    check('An unknown coupon is refused on the page with the reason', couponError.startsWith('Coupon not applied'), couponError);
    check('The refused review stored nothing', JSON.stringify(await data()) === JSON.stringify(before));
    await shot('coupon-refused', 'Choose "Lee Chen – Dad" (Oregon) and Two-day delivery, type coupon NOTACODE, click Review your order',
      'The review is refused with the reason; nothing is held or charged; the Review button stays', couponError, true);

    await page.getByRole('textbox', {name: 'Coupon code'}).fill('');
    await page.locator('#review-order').click();
    await page.locator('#place-order').waitFor();
    const pv = (await data()).previews.at(-1);
    let total = norm(await page.locator('.mk-sum tr.total td').last().innerText());
    check('The page shows the preview Core stored for these choices', pv.address_id === 'addr-lee' && pv.shipping_option === 'two_day' &&
      pv.payment_method_id === 'pm-maya-crestline' && total === money(pv.quote.total_cents), {total, quote: pv.quote.total_cents});
    check('Oregon charges no sales tax and two-day is free for a member', pv.quote.tax_cents === 0 && pv.quote.shipping_cents === 0, pv.quote);
    const held = norm(await page.locator('.mk-status').innerText());
    check('The hold time is shown in Pacific time in a browser set to Tokyo', held === 'Prices held until 9:15 AM Pacific.', held);
    await shot('review', 'Clear the coupon and click Review your order again',
      'Order summary with items, delivery, tax and total from marketly.checkout.preview; delivery window; a 15-minute price hold',
      `total ${total}; ${held}; arriving ${norm(await page.locator('.mk-side p b').first().innerText())}`, true);

    // an independent scenario event: the seller raises the price after the review
    let s = await snap();
    const offer = s.snapshot.data.catalog.offers.find(o => o.id === best.offer_id);
    const raise = {offer_id: offer.id, price_cents: offer.price_cents + 100, ...(Number.isInteger(offer.member_price_cents) ? {member_price_cents: offer.member_price_cents + 100} : {})};
    const event = await infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'browser-price-up',
      at: s.snapshot.virtual_now || '2027-01-05T09:00:00-08:00', operation: 'marketly.offer.adjust', payload: raise}});
    check('Infra raises the price of an item in the cart', event.status === 'committed', event);
    before = await data();
    await page.locator('#place-order').click();
    await sideError.waitFor();
    const priceError = norm(await sideError.innerText());
    check('Placing the order at the old price is refused with the reason', priceError.startsWith('The price changed'), priceError);
    const afterRefusal = await data();
    check('The refused order left no order, notice or charge', afterRefusal.orders.length === before.orders.length &&
      afterRefusal.notices.length === before.notices.length && JSON.stringify(afterRefusal.cart) === JSON.stringify(before.cart));
    await shot('price-changed', 'Infra applies marketly.offer.adjust (+$1.00 on the drill offer); click Place your order',
      'Refused: "The price changed"; nothing was charged; the page asks for a new review', priceError, true);

    await page.locator('#review-order').click();
    await page.locator('#place-order').waitFor();
    const pv2 = (await data()).previews.at(-1);
    total = norm(await page.locator('.mk-sum tr.total td').last().innerText());
    check('The new review shows the raised total', total === money(pv2.quote.total_cents) && pv2.quote.total_cents === pv.quote.total_cents + 100 * qty, {before: pv.quote.total_cents, after: pv2.quote.total_cents});
    // the confirm reaches Core but its reply is lost; the page must retry the same request and end with one order
    let dropped = null, retried = false;
    await page.route('**/api/call', async route => {
      const req = route.request().postDataJSON();
      if (!dropped && req.name === 'marketly.checkout.confirm') { dropped = req.arguments.request_id; await route.fetch(); return route.abort('failed'); }
      if (dropped && req.arguments.request_id === dropped) retried = true;
      return route.continue();
    });
    before = await data();
    await page.locator('#place-order').click();
    await shown(/#\/orders\/MK-\d{4}-\d{5}\?placed=1$/);
    await page.unroute('**/api/call');
    const orderId = page.url().match(/orders\/(MK-\d{4}-\d{5})/)[1];
    const placed = await data();
    check('A lost confirm reply is retried with the same request id and makes exactly one order and one notice',
      dropped && retried && placed.orders.length === before.orders.length + 1 && placed.notices.length === before.notices.length + 1, {dropped, retried});
    const mcpOrder = (await agent.call('marketly.orders.get', {order_id: orderId})).order;
    check('MCP reads the order the page placed, at the reviewed total', mcpOrder.totals.total_cents === pv2.quote.total_cents &&
      mcpOrder.address_id === 'addr-lee' && mcpOrder.shipping_option === 'two_day' &&
      placed.orders.find(o => o.order_id === orderId).preview_id === pv2.preview_id, mcpOrder.totals);
    check('The order holds the cart lines that were reviewed', JSON.stringify(mcpOrder.lines.map(l => [l.offer_id, l.quantity])) ===
      JSON.stringify(pv2.cart.map(l => [l.offer_id, l.quantity])));
    check('The cart is empty after the order', (await agent.call('marketly.cart.get')).lines.length === 0);
    check('The confirmation notice is built for Mail', placed.notices.at(-1).order_id === orderId && placed.notices.at(-1).status === 'ready', placed.notices.at(-1));
    const orderText = norm(await page.locator('main').innerText());
    check('The page shows the order and its total', orderText.includes('Order placed, thank you.') && orderText.includes('Order# ' + orderId) && orderText.includes(money(mcpOrder.totals.total_cents)));
    check('The order date is the Pacific date (January 5), not the browser date in Tokyo (January 6)', orderText.includes('Ordered on January 5, 2027'));
    await shot('order-placed', 'Review again and click Place your order; the reply to the first confirm is dropped on the way back',
      'The page retries the same request, Core returns the stored receipt, and the order page opens; one order, one notice',
      `${orderId}, total ${money(mcpOrder.totals.total_cents)}; request ${dropped} retried: ${retried}`);

    await page.reload();
    await settled();
    check('Reload shows the same committed order', norm(await page.locator('main').innerText()).includes('Order# ' + orderId));
    await page.getByRole('link', {name: /Returns/}).click();
    await shown(/#\/orders$/);
    const listed = await agent.call('marketly.orders.list', {limit: 10});
    check('Your Orders lists the new order first, as MCP does', await page.locator('.mk-order').first().getAttribute('data-order-id') === orderId &&
      listed.orders[0].order_id === orderId);
    await shot('orders', 'Reload, then click Returns & Orders',
      'The new order at the top of Your Orders, in the same order as marketly.orders.list', `${listed.total} orders; first ${orderId}`);

    // the clock: progress is computed when read
    s = await snap();
    const later = '2027-01-07T18:00:00-08:00';
    check('Infra advances the clock', (await infra.call('env.advance_time', {expected_version: s.version, virtual_now: later, request_id: 'browser-advance'})).status === 'committed');
    await page.locator(`.mk-order[data-order-id="${orderId}"]`).getByRole('link', {name: 'View order details'}).click();
    await shown(new RegExp('#/orders/' + orderId + '$'));
    const progressed = (await agent.call('marketly.orders.get', {order_id: orderId})).order;
    const heading = norm(await page.locator('.mk-order .body h3').first().innerText());
    check('After the clock moves, the page shows the progress MCP reports', heading.startsWith(STATUS[progressed.status]) && progressed.status !== 'placed', {heading, status: progressed.status});
    await shot('order-later', `Infra advances the clock to ${later}; click View order details`,
      'The order has moved on; the page shows the status marketly.orders.get computes at the new time', heading);

    // business-only access: the page's own session cannot reach management operations
    const denied = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (name, headers) => fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers},
        body: JSON.stringify({name, arguments: {}})}).then(async r => [r.status, (await r.json()).error]);
      const tools = (await (await fetch('/api/tools')).json()).tools.map(t => t.name);
      return {tools, snapshot: await post('env.snapshot', {'X-Pale-CSRF': csrf}), reset: await post('env.reset', {'X-Pale-CSRF': csrf}),
        load: await post('env.load_seed', {'X-Pale-CSRF': csrf}), without_token: await post('marketly.cart.get', {})};
    });
    check('The page session discovers the 13 business tools and no env.* operation', denied.tools.length === 13 && denied.tools.every(t => t.startsWith('marketly.')), denied.tools);
    check('Snapshot, reset and seed loading sent directly from the page are refused', ['snapshot', 'reset', 'load'].every(k => denied[k][0] === 403), denied);
    check('A business call without the request token is refused', denied.without_token[0] === 403, denied.without_token);

    // untrusted text is shown, never run
    const evil = '<img src=x onerror="window.injected=true">';
    await search.fill(evil);
    await search.press('Enter');
    await shown(/#\/search\?query=/);
    bar = norm(await page.locator('.mk-bar h1').innerText());
    check('Markup typed into search is displayed as text and never executed', !(await page.evaluate(() => window.injected)) && bar.includes(evil), bar);
    await shot('untrusted-search', 'Search for an HTML image tag with an onerror handler',
      'The words are shown as typed; no element is created and no script runs', bar);

    // reset: the browser sees the restored baseline on its next read
    s = await snap();
    check('Infra resets the run', (await infra.call('env.reset', {expected_version: s.version})).status === 'ready');
    await page.getByRole('link', {name: /Returns/}).click();
    await shown(/#\/orders$/);
    const firstAfterReset = await page.locator('.mk-order').first().getAttribute('data-order-id');
    check('After reset the placed order is gone and the seeded cart is back', firstAfterReset !== orderId &&
      Number(await page.locator('.mk-cart .n').innerText()) === seededItems, {firstAfterReset, orderId});
    await shot('after-reset', 'Infra calls env.reset; click Returns & Orders',
      'The seeded history again: the order placed above is gone and the header cart holds the seeded items', `first order ${firstAfterReset}`);

    check('The page raised no uncaught error', errors.length === 0, errors);
    report.order_id = orderId;
    report.passed = true;
  } catch (e) {
    // keep what the page showed when a check failed
    const page = browser?.contexts()[0]?.pages()[0];
    if (page) {
      report.failure = {message: e.message, page: page.url().replace(/#access=.*/, ''),
        status: await page.locator('.mk-status').innerText().catch(() => null)};
      await page.screenshot({path: path.join(out, 'failure.png'), fullPage: true}).catch(() => {});
    }
    throw e;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (infra) await infra.close().catch(() => {});
    if (host) await host.close().catch(() => {});
    fs.rmSync(stateDir, {recursive: true, force: true});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1) + '\n');
  }
  console.log(`PASS: ${checks.length} browser checks, ${steps.length} screenshots in ${path.relative(process.cwd(), out) || '.'}`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
