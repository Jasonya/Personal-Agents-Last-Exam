#!/usr/bin/env node
'use strict';
// OpenStay in a real browser on the public Web Host: workflow 1 (search, map and filters; the listing, its calendar
// and the real total) and workflow 2 (Instant Book through payment, then the trip), clicked through the App's own
// controls. After each browser write the same run is read back through MCP. Infra raises a price, advances the clock
// and resets the run, and a separate MCP booking appears on the trips page. Every step is screenshotted in order with
// the action, what was expected and what was seen (report.json).
//
// Run from the repository root: node apps/openstay/tests/browser.cjs
// Needs the pinned Playwright (npm ci) and Chromium (npx playwright install chromium), or an installed Chrome named by
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. PALE_WEB_REPORT_DIR chooses the report directory (default .artifacts/openstay);
// the sequence in apps/openstay/evidence/gui was written with PALE_WEB_REPORT_DIR=apps/openstay/evidence/gui.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..'), pkg = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/openstay'));
const VIEWPORT = {width: 1440, height: 900}, BROWSER_ZONE = 'Asia/Tokyo';
const CUR = {USD: '$', GBP: '£', EUR: '€'};
const money = (m, c) => (m < 0 ? '-' : '') + CUR[c] + String(Math.floor(Math.abs(m) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(Math.abs(m) % 100).padStart(2, '0');
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const STAY = {checkin: '2027-02-10', checkout: '2027-02-13', guests: {adults: 2, children: 0, infants: 0, pets: 0}};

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openstay-browser-'));
  const steps = [], checks = [], errors = [];
  const report = {schema: 'openstay.browser-evidence.v1', checked_at: new Date().toISOString(), node: process.version,
    playwright: require('playwright/package.json').version, viewport: VIEWPORT, browser_timezone: BROWSER_ZONE,
    app_source_sha256: sourceDigest(), steps, checks, page_errors: errors, passed: false};
  const check = (name, ok, detail) => { assert.ok(ok, name + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 400))); checks.push(name); };
  let host, infra, browser;
  try {
    host = await start({app: 'openstay', registry: path.join(root, 'apps/openstay.registry.json'), run: 'openstay-browser', stateDir, profile: 'sandbox'});
    infra = new Client('openstay', 'infra', host.run, stateDir, 'openstay-browser-inspector', {registry: host.registry});
    await infra.initialize();
    const agent = host.client; // the Host's own Agent connection: the same run, business tools only
    Object.assign(report, {run: host.run, profile: 'sandbox', seed: 'fixtures/minimal.json',
      account: 'openstay-chen-rivera, owned by person-maya (Maya Chen); household of four, fixtures/binding.json'});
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
    const shot = async (name, action, expected, observed, full = false) => {
      const file = String(steps.length + 1).padStart(2, '0') + '-' + name + '.png';
      await page.screenshot({path: path.join(out, file), fullPage: full});
      steps.push({step: steps.length + 1, file, page: new URL(page.url()).hash, action, expected, observed});
    };
    const lines = async scope => page.locator(scope + ' .os-lines tr').evaluateAll(rows => rows.map(r => [...r.querySelectorAll('td')].map(td => td.textContent.trim())));
    const expectLines = q => [...q.lines.map(l => [l.label, money(l.amount_minor, q.currency)]), [q.total_label, money(q.total_minor, q.currency)]];

    // ------------------------------------------------ workflow 1: search, map and filters; the listing and its total
    await page.goto(host.accessUrl);
    await page.locator('.os-city').first().waitFor();
    await settled();
    check('The Host serves the App-owned page with one tile per city', await page.locator('.os-city').count() === 3);
    check('The access token is removed from the address bar after sign-in', !page.url().includes('access='));
    await shot('home', 'Open the access link printed by the Host', 'Home page: the search bar, the three cities with their listing counts and currencies, and room types',
      norm(await page.locator('.os-cities').innerText()).slice(0, 160));

    await page.getByRole('combobox', {name: 'Where'}).selectOption('paris');
    await page.getByLabel('Check in', {exact: true}).fill(STAY.checkin);
    await page.getByLabel('Check out', {exact: true}).fill(STAY.checkout);
    await page.getByLabel('Adults', {exact: true}).fill('2');
    await page.getByRole('button', {name: 'Search'}).click();
    await shown(/#\/s\?city=paris&checkin=2027-02-10&checkout=2027-02-13&adults=2$/);
    const found = await agent.call('openstay.listings.search', {city_id: 'paris', checkin: STAY.checkin, checkout: STAY.checkout, guests: STAY.guests});
    let heading = norm(await page.locator('.os-bar h1').innerText());
    check('The heading counts the stays MCP search finds for these dates and guests', heading === `${found.total} stays in Paris · Feb 10 – 13, 2027 · 2 guests`, heading);
    let ids = await page.locator('.os-card').evaluateAll(cs => cs.map(c => c.dataset.listingId));
    check('Results are in the order MCP returns them', JSON.stringify(ids) === JSON.stringify(found.items.map(i => i.listing_id)), ids.slice(0, 4));
    let pinIds = await page.locator('.os-pin').evaluateAll(ps => ps.map(p => p.dataset.listingId));
    check('The map has one pin for each listing on the page, and no other', JSON.stringify([...pinIds].sort()) === JSON.stringify([...ids].sort()));
    const firstTotal = norm(await page.locator('.os-card .os-price-line').first().innerText());
    check('Each card carries the total for the dates', firstTotal.includes(money(found.items[0].total_minor, 'EUR') + ' total'), firstTotal);
    await shot('search', 'In the search bar choose Paris, Feb 10 to Feb 13, 2 adults, and click Search',
      'Stays that can be booked for those nights and two guests, each with its nightly price and total; the map shows one pin per listing on the page',
      `${heading}; ${pinIds.length} pins`);

    await page.locator('.os-check', {hasText: 'Instant Book'}).locator('input').check();
    await shown(/instant=1/);
    await page.locator('.os-check', {hasText: /^Kitchen$/}).locator('input').check();
    await shown(/amenity=kitchen/);
    await page.getByRole('combobox', {name: 'Sort by'}).selectOption('price_asc');
    await shown(/sort=price_asc/);
    const narrowed = await agent.call('openstay.listings.search', {city_id: 'paris', checkin: STAY.checkin, checkout: STAY.checkout, guests: STAY.guests,
      instant_only: true, amenities: ['kitchen'], sort: 'price_asc'});
    heading = norm(await page.locator('.os-bar h1').innerText());
    ids = await page.locator('.os-card').evaluateAll(cs => cs.map(c => c.dataset.listingId));
    check('Filters and sort give the MCP results for the same arguments', heading.startsWith(`${narrowed.total} stays`) && JSON.stringify(ids) === JSON.stringify(narrowed.items.map(i => i.listing_id)), {heading, ids: ids.slice(0, 3)});
    const totals = narrowed.items.map(i => i.total_minor);
    check('Price: low to high orders by the total for the dates', totals.every((t, i) => !i || totals[i - 1] <= t), totals.slice(0, 6));
    pinIds = await page.locator('.os-pin').evaluateAll(ps => ps.map(p => p.dataset.listingId));
    check('The map follows the filters: its pins are again exactly the listings on the page', JSON.stringify([...pinIds].sort()) === JSON.stringify([...ids].sort()));
    // pick a listing whose minimum stay for Feb 10 is more than one night, to show that rule on the calendar
    let pick = null;
    for (const i of narrowed.items) {
      const v = await agent.call('openstay.listings.get', {listing_id: i.listing_id, checkin: STAY.checkin});
      const d = v.calendar.flatMap(m => m.days).find(x => x.date === STAY.checkin);
      if (d.min_nights >= 2 && v.listing.accommodates <= 6) { pick = v; break; }
    }
    check('A result has a minimum stay of two nights or more for Feb 10', !!pick);
    const pickId = pick.listing.listing_id;
    await page.locator(`.os-pin[data-listing-id="${pickId}"]`).click();
    check('Clicking its map pin highlights the matching card', await page.locator(`.os-card[data-listing-id="${pickId}"].hot`).count() === 1);
    await shot('search-filtered', 'Tick Instant Book and Kitchen, choose Sort: Price: low to high, then click a pin on the map',
      'Fewer stays, cheapest total first, the same list as MCP search with instant_only, amenities [kitchen] and price_asc; the clicked pin and its card are highlighted',
      `${heading}; totals start ${totals.slice(0, 3).map(t => money(t, 'EUR')).join(', ')}`);

    await page.locator(`.os-card[data-listing-id="${pickId}"] a`).click();
    await shown(new RegExp(`#/rooms/${pickId}\\?checkin=2027-02-10&checkout=2027-02-13&adults=2$`));
    const quote = await agent.call('openstay.stays.quote', {listing_id: pickId, ...STAY});
    check('The listing page shows the listing MCP returns', norm(await page.locator('h1.os-title').innerText()) === norm(pick.listing.title));
    check('The price breakdown is the MCP quote, line by line, to the cent', JSON.stringify(await lines('.os-book')) === JSON.stringify(expectLines(quote.quote)), await lines('.os-book'));
    const days = await page.locator('.os-day').evaluateAll(ds => ds.map(d => [d.dataset.date, !d.classList.contains('taken')]));
    const mcpDays = pick.calendar.flatMap(m => m.days).map(d => [d.date, d.available]);
    check('The calendar marks the same open and taken nights as MCP', JSON.stringify(days) === JSON.stringify(mcpDays));
    check('The cancellation policy shows its version', norm(await page.locator('.os-sec', {hasText: 'Cancellation policy'}).innerText()).includes(`(version ${pick.cancellation_policy.version})`));
    await shot('listing', 'Click the highlighted listing',
      'Listing page: drawn pictures, host and response record, amenities, two months of calendar with the stay marked, house rules, the cancellation policy with its version, reviews with dates, and the exact price breakdown',
      `${pick.listing.title}; total ${money(quote.quote.total_minor, 'EUR')}`, true);

    // the calendar: a one-night stay is shorter than this listing's minimum for Feb 10
    await page.locator('.os-day[data-date="2027-02-10"]').click();
    await shown(/checkin=2027-02-10&adults=2$/);
    await page.locator('.os-day[data-date="2027-02-11"]').click();
    await shown(/checkin=2027-02-10&checkout=2027-02-11&adults=2$/);
    const minProblem = norm(await page.locator('.os-problems li[data-code="min_nights_unmet"]').innerText());
    check('A stay shorter than the minimum is refused with the minimum for that check-in date', minProblem.startsWith('Minimum stay for this check-in date is'), minProblem);
    check('Reserve is not offered for a stay that breaks a rule', await page.locator('#reserve').isDisabled());
    await shot('calendar-min-stay', 'On the calendar click Feb 10, then Feb 11',
      'A one-night stay: the booking box names the minimum stay for that check-in date and Reserve is not offered', minProblem);

    await page.locator('.os-day[data-date="2027-02-10"]').click();
    await shown(/checkin=2027-02-10&adults=2$/);
    await page.locator('.os-day[data-date="2027-02-13"]').click();
    await shown(/checkin=2027-02-10&checkout=2027-02-13&adults=2$/);
    await page.getByLabel('Adults on this stay').fill(String(pick.listing.accommodates + 1));
    await page.getByLabel('Adults on this stay').press('Tab');
    await shown(new RegExp(`adults=${pick.listing.accommodates + 1}$`));
    const capProblem = norm(await page.locator('.os-problems li[data-code="over_capacity"]').innerText());
    check('A party larger than the place is refused with its capacity', capProblem === `This place has a maximum of ${pick.listing.accommodates} guests`, capProblem);
    await shot('too-many-guests', `Pick Feb 10 to Feb 13 again, then set Adults to ${pick.listing.accommodates + 1}`,
      'The booking box names the most guests the place holds; Reserve is not offered', capProblem);

    // ------------------------------------------------ workflow 2: Instant Book, payment and the trip
    await page.getByLabel('Adults on this stay').fill('2');
    await page.getByLabel('Adults on this stay').press('Tab');
    await shown(/checkin=2027-02-10&checkout=2027-02-13&adults=2$/);
    let before = await data();
    await page.locator('#reserve').click();
    await shown(new RegExp(`#/book/${pickId}\\?.*pv=os-pv-\\d+$`));
    const pv = (await data()).previews.at(-1);
    check('Reserve makes one preview in Core and charges nothing', pv && pv.listing_id === pickId && (await data()).bookings.length === before.bookings.length);
    check('The payment page shows the preview\'s total', JSON.stringify(await lines('.os-book')) === JSON.stringify(expectLines(pv.quote)));
    check('Payment methods are listed without card numbers', norm(await page.locator('[role=radiogroup]').innerText()).includes('Harbor ending 4417'));
    await shot('confirm-and-pay', 'Set Adults back to 2 and click Reserve',
      'Confirm and pay: the trip, the household\'s payment methods, the cancellation policy with its version and the price details of the preview', `preview ${pv.preview_id}, total ${money(pv.quote.total_minor, 'EUR')}`);

    await page.locator('input[name=pm][value=pm-alex-lumen]').check();
    before = await data();
    await page.locator('#confirm-pay').click();
    await page.locator('.os-status[data-error=true]').waitFor();
    const declined = norm(await page.locator('.os-status').innerText());
    check('A declined card is refused with the reason and nothing is booked', declined.startsWith('Payment declined') && (await data()).bookings.length === before.bookings.length, declined);
    await shot('card-declined', 'Choose the Lumen card ending 0004 and click Confirm and pay', 'Refused: the card was declined; no booking, no charge; the other cards can still be chosen', declined);

    // an independent scenario event: the host raises the nightly price before payment
    let s = await snap();
    const nightly = s.snapshot.data.catalog.listings.find(l => l.id === pickId).nightly_minor;
    const event = await infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'browser-price-up',
      at: s.snapshot.virtual_now || '2027-01-05T09:00:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: pickId, nightly_minor: nightly + 1000}}});
    check('Infra raises the nightly price of the listing', event.status === 'committed', event);
    await page.locator('input[name=pm][value=pm-maya-harbor]').check();
    before = await data();
    await page.locator('#confirm-pay').click();
    await page.locator('.os-result .os-err').waitFor();
    const priceError = norm(await page.locator('.os-result .os-err').innerText());
    check('Paying the old total is refused with the new one', priceError.startsWith('The price changed'), priceError);
    const afterRefusal = await data();
    check('The refused payment left no booking, charge or notice', afterRefusal.bookings.length === before.bookings.length && afterRefusal.notices.length === before.notices.length);
    await shot('price-changed', 'Infra applies openstay.listing.adjust (+€10.00 a night); choose the Harbor card ending 4417 and click Confirm and pay',
      'Refused: the total changed since the review; nothing was charged; the page offers a new review', priceError, true);

    await page.locator('#review-again').click();
    await shown(new RegExp(`#/book/${pickId}\\?.*pv=(?!${pv.preview_id}$)os-pv-\\d+$`));
    const pv2 = (await data()).previews.at(-1);
    check('The new review is a new preview with the raised total', pv2.preview_id !== pv.preview_id && pv2.quote.total_minor > pv.quote.total_minor &&
      JSON.stringify(await lines('.os-book')) === JSON.stringify(expectLines(pv2.quote)), {before: pv.quote.total_minor, after: pv2.quote.total_minor});
    // the confirm reaches Core but its reply is lost; the page must retry the same request and end with one booking
    let dropped = null, retried = false;
    await page.route('**/api/call', async route => {
      const req = route.request().postDataJSON();
      if (!dropped && req.name === 'openstay.bookings.confirm') { dropped = req.arguments.request_id; await route.fetch(); return route.abort('failed'); }
      if (dropped && req.arguments.request_id === dropped) retried = true;
      return route.continue();
    });
    before = await data();
    await page.locator('input[name=pm][value=pm-maya-harbor]').check();
    await page.locator('#confirm-pay').click();
    await shown(/#\/trips\/OS-\d{4}-\d{5}\?booked=1$/);
    await page.unroute('**/api/call');
    const bookingId = page.url().match(/trips\/(OS-\d{4}-\d{5})/)[1];
    const placed = await data();
    check('A lost confirm reply is retried with the same request id and makes exactly one booking and one notice',
      dropped && retried && placed.bookings.length === before.bookings.length + 1 && placed.notices.length === before.notices.length + 1, {dropped, retried});
    const trip = (await agent.call('openstay.trips.get', {booking_id: bookingId})).trip;
    const stored = placed.bookings.find(b => b.booking_id === bookingId);
    check('MCP reads the trip the page booked: the listing, nights, party and the reviewed total', trip.listing.listing_id === pickId && trip.checkin === STAY.checkin &&
      trip.checkout === STAY.checkout && trip.guests.adults === 2 && trip.quote.total_minor === pv2.quote.total_minor && stored.preview_id === pv2.preview_id);
    check('The booking keeps the policy version and one charge of the total', stored.policy.version === pick.cancellation_policy.version &&
      stored.charges.length === 1 && stored.charges[0].amount_minor === trip.quote.total_minor);
    check('The confirmation notice is built for Mail', placed.notices.at(-1).booking_id === bookingId && placed.notices.at(-1).status === 'ready');
    const tripText = norm(await page.locator('main').innerText());
    check('The trip page shows the booking, its dates and every price line', tripText.includes('Your booking is confirmed') && tripText.includes(bookingId) &&
      JSON.stringify(await lines('.os-book')) === JSON.stringify(expectLines(trip.quote)));
    check('Booked is shown in Pacific time in a browser set to Tokyo', tripText.includes('Jan 5, 2027, 9:00 AM Pacific'));
    await shot('booked', 'Review again and click Confirm and pay; the reply to the first confirm is dropped on its way back',
      'The page retries the same request, Core returns the stored receipt, and the trip opens: one booking, one charge, one notice',
      `${bookingId}, total ${money(trip.quote.total_minor, 'EUR')}; request ${dropped} retried: ${retried}`);

    await page.reload();
    await settled();
    check('Reload shows the same committed trip', norm(await page.locator('main').innerText()).includes(bookingId));
    // a separate permitted MCP booking: London for one adult, made outside the browser
    const ldn = await agent.call('openstay.listings.search', {city_id: 'london', checkin: '2027-02-20', checkout: '2027-02-23', guests: {adults: 1}, instant_only: true});
    let v = (await agent.call('openstay.account.get')).version;
    const mpv = await agent.call('openstay.bookings.preview', {listing_id: ldn.items[0].listing_id, checkin: '2027-02-20', checkout: '2027-02-23', guests: {adults: 1}, expected_version: v, request_id: 'mcp-preview-1'});
    const mcpBooked = await agent.call('openstay.bookings.confirm', {preview_id: mpv.preview.preview_id, payment_method_id: 'pm-alex-cobalt', expected_version: mpv.version, request_id: 'mcp-confirm-1'});
    check('A separate MCP booking commits', mcpBooked.status === 'committed', mcpBooked);
    await page.getByRole('link', {name: 'Trips'}).click();
    await shown(/#\/trips$/);
    const upcomingIds = await page.locator('.os-trip').evaluateAll(ts => ts.map(t => t.dataset.bookingId));
    const listed = await agent.call('openstay.trips.list', {limit: 50});
    check('Trips lists the browser booking and the MCP booking, in the order MCP returns them',
      JSON.stringify(upcomingIds) === JSON.stringify(listed.trips.map(t => t.booking_id)) && upcomingIds.includes(bookingId) && upcomingIds.includes(mcpBooked.booking_id));
    await shot('trips', 'Reload; meanwhile an MCP call books London for one adult; click Trips',
      'Upcoming trips soonest first, including the one booked in the browser and the one booked through MCP; then where you have been, then cancelled',
      `${listed.total} trips; upcoming ${listed.counts.upcoming}`);

    // the clock: the trip's stage is computed when read, in Paris time
    s = await snap();
    const checkinAt = '2027-02-10T15:00:00+01:00';
    const lhr = s.snapshot.data.catalog.listings.find(l => l.id === pickId).house_rules.checkin_from;
    const at = `2027-02-10T${lhr}:00+01:00`;
    check('Infra advances the clock to check-in time in Paris', (await infra.call('env.advance_time', {expected_version: s.version, virtual_now: at, request_id: 'browser-advance'})).status === 'committed', {at, checkinAt});
    await page.locator(`.os-trip[data-booking-id="${bookingId}"]`).click();
    await shown(new RegExp(`#/trips/${bookingId}$`));
    const stage = (await agent.call('openstay.trips.get', {booking_id: bookingId})).trip.stage;
    const tag = norm(await page.locator('.os-sub .os-tag').innerText());
    check('At check-in time the trip is in progress, as MCP reports', stage === 'in_progress' && tag === 'in progress', {stage, tag});
    await shot('trip-checked-in', `Infra advances the clock to ${at} (check-in time in Paris); open the trip`,
      'The trip shows as in progress, the stage marketly-style read computes at the new time in the city\'s zone'.replace('marketly-style read', 'openstay.trips.get'), tag);

    // business-only access: the page's own session cannot reach management operations
    const denied = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (name, headers) => fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers},
        body: JSON.stringify({name, arguments: {}})}).then(async r => [r.status, (await r.json()).error]);
      const tools = (await (await fetch('/api/tools')).json()).tools.map(t => t.name);
      return {tools, snapshot: await post('env.snapshot', {'X-Pale-CSRF': csrf}), reset: await post('env.reset', {'X-Pale-CSRF': csrf}),
        event: await post('env.apply_event', {'X-Pale-CSRF': csrf}), without_token: await post('openstay.account.get', {})};
    });
    check('The page session discovers the 12 business tools and no env.* operation', denied.tools.length === 12 && denied.tools.every(t => t.startsWith('openstay.')), denied.tools);
    check('Snapshot, reset and events sent directly from the page are refused', ['snapshot', 'reset', 'event'].every(k => denied[k][0] === 403), denied);
    check('A business call without the request token is refused', denied.without_token[0] === 403, denied.without_token);

    // untrusted text in the address is shown, never run
    const evil = '<img src=x onerror="window.injected=true">';
    await page.goto(host.url + '/#/s?city=' + encodeURIComponent(evil));
    await settled();
    const msg = norm(await page.locator('.os-status').innerText());
    check('Markup put in the address is refused and never executed: no image element, no script', !(await page.evaluate(() => window.injected)) &&
      await page.locator('img').count() === 0 && msg.length > 0 && !msg.includes('<img'), msg);
    await shot('untrusted-city', 'Open a search whose city is an HTML image tag with an onerror handler',
      'The request is refused by the tool\'s input schema and the refusal is shown as text; no element is created and no script runs', msg);

    // reset: the browser sees the restored baseline on its next read
    s = await snap();
    check('Infra resets the run', (await infra.call('env.reset', {expected_version: s.version})).status === 'ready');
    await page.goto(host.url + '/#/trips');
    await shown(/#\/trips$/);
    const afterReset = await page.locator('.os-trip').evaluateAll(ts => ts.map(t => t.dataset.bookingId));
    check('After reset the two bookings made here are gone', !afterReset.includes(bookingId) && !afterReset.includes(mcpBooked.booking_id) &&
      afterReset.length === (await data()).bookings.length);
    await shot('after-reset', 'Infra calls env.reset; open Trips', 'The seeded trips again: the two bookings made above are gone', `${afterReset.length} trips`);

    check('The page raised no uncaught error', errors.length === 0, errors);
    report.booking_id = bookingId;
    report.passed = true;
  } catch (e) {
    const page = browser?.contexts()[0]?.pages()[0];
    if (page) {
      report.failure = {message: e.message, page: page.url().replace(/#access=.*/, ''), status: await page.locator('.os-status').innerText().catch(() => null)};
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
