#!/usr/bin/env node
'use strict';
// Waylark in a real browser on the public Web Host: workflow 1 (flight search and fare families) and workflow 3
// (holds, travellers and payment, then the trip), clicked through the App's own controls. After each browser write
// the same run is read back through MCP. Infra changes a fare, advances the clock and resets the run, and a separate
// MCP booking appears on the trips page. Every step is screenshotted in order with the action, what was expected and
// what was seen (report.json).
//
// Run from the repository root: node apps/waylark/tests/browser.cjs
// Needs the pinned Playwright (npm ci) and Chromium (npx playwright install chromium), or an installed Chrome named by
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH. PALE_WEB_REPORT_DIR chooses the report directory (default .artifacts/waylark);
// the sequence in apps/waylark/evidence/gui was written with PALE_WEB_REPORT_DIR=apps/waylark/evidence/gui.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..'), pkg = path.resolve(__dirname, '..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/waylark'));
const VIEWPORT = {width: 1440, height: 900}, BROWSER_ZONE = 'Asia/Tokyo';
const usd = m => (m < 0 ? '-$' : '$') + String(Math.floor(Math.abs(m) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(Math.abs(m) % 100).padStart(2, '0');
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const TRIP = {from: 'SFO', to: 'JFK', date: '2027-02-17', ret: '2027-02-21', pax: {adults: 2, children: 0, infants: 0}};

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'waylark-browser-'));
  const steps = [], checks = [], errors = [];
  const report = {schema: 'waylark.browser-evidence.v1', checked_at: new Date().toISOString(), node: process.version,
    playwright: require('playwright/package.json').version, viewport: VIEWPORT, browser_timezone: BROWSER_ZONE,
    app_source_sha256: sourceDigest(), steps, checks, page_errors: errors, passed: false};
  const check = (name, ok, detail) => { assert.ok(ok, name + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 400))); checks.push(name); };
  let host, infra, browser;
  try {
    host = await start({app: 'waylark', registry: path.join(root, 'apps/waylark.registry.json'), run: 'waylark-browser', stateDir, profile: 'sandbox'});
    infra = new Client('waylark', 'infra', host.run, stateDir, 'waylark-browser-inspector', {registry: host.registry});
    await infra.initialize();
    const agent = host.client;
    Object.assign(report, {run: host.run, profile: 'sandbox', seed: 'fixtures/minimal.json',
      account: 'waylark-chen-rivera, owned by person-maya (Maya Chen); household of four, fixtures/binding.json'});
    const exe = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
    browser = await chromium.launch({headless: true, ...(exe ? {executablePath: exe} : {})});
    report.browser = 'Chromium ' + browser.version();
    const context = await browser.newContext({viewport: VIEWPORT, timezoneId: BROWSER_ZONE, locale: 'en-US'});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));

    const settled = () => page.locator('#app[aria-busy=false]').waitFor();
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
    const lines = async () => page.locator('.wl-side .wl-lines tr').evaluateAll(rows => rows.map(r => [...r.querySelectorAll('td')].map(td => td.textContent.trim())));
    const expectLines = q => [...q.lines.map(l => [l.label, usd(l.amount_minor)]), ['Total (USD)', usd(q.total_minor)]];
    const resultsUrl = new RegExp(`#/flights\\?from=SFO&to=JFK&date=${TRIP.date}&ret=${TRIP.ret}&adults=2$`);
    const openFares = async id => {
      await page.locator(`.wl-card[data-itinerary-id="${id}"]`).getByRole('button', {name: 'Choose fare'}).click();
      await page.locator(`.wl-card[data-itinerary-id="${id}"] .wl-fares`).waitFor();
    };
    // search from the form, pick the outbound and the return in the named families, and arrive on the hold page
    const holdTrip = async (outId, outFam, backId, backFam) => {
      await page.goto(host.url + '/#/flights?' + new URLSearchParams({from: 'SFO', to: 'JFK', date: TRIP.date, ret: TRIP.ret, adults: '2'}));
      await shown(resultsUrl);
      await openFares(outId);
      await page.locator(`.wl-card[data-itinerary-id="${outId}"] button[data-family-id="${outFam}"]`).click();
      await shown(/leg=back/);
      await openFares(backId);
      await page.locator(`.wl-card[data-itinerary-id="${backId}"] button[data-family-id="${backFam}"]`).click();
      await shown(/#\/hold\/wl-h-\d+$/);
      return page.url().match(/hold\/(wl-h-\d+)/)[1];
    };

    // ------------------------------------------------ workflow 1: flight search and fare families
    await page.goto(host.accessUrl);
    await page.locator('.wl-search').waitFor();
    await settled();
    check('The Host serves the App-owned page with the flight search', await page.getByRole('button', {name: 'Search flights'}).count() === 1);
    check('The access token is removed from the address bar after sign-in', !page.url().includes('access='));
    await shot('home', 'Open the access link printed by the Host', 'Home page: the flight search (trip type, from, to, dates, travellers, cabin) and routes from San Francisco',
      norm(await page.locator('.wl-routes').innerText()).slice(0, 140));

    await page.getByRole('combobox', {name: 'From'}).selectOption('SFO');
    await page.getByRole('combobox', {name: 'To'}).selectOption('JFK');
    await page.getByLabel('Depart', {exact: true}).fill(TRIP.date);
    await page.getByLabel('Return', {exact: true}).fill(TRIP.ret);
    await page.getByLabel('Adults', {exact: true}).fill('2');
    await page.getByRole('button', {name: 'Search flights'}).click();
    await shown(resultsUrl);
    const found = await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: TRIP.date, passengers: TRIP.pax});
    let ids = await page.locator('.wl-card').evaluateAll(cs => cs.map(c => c.dataset.itineraryId));
    check('Outbound results are the itineraries MCP search returns, in its order', JSON.stringify(ids) === JSON.stringify(found.items.map(i => i.itinerary_id)), ids);
    const fromText = norm(await page.locator('.wl-card .wl-from b').first().innerText());
    check('Each card shows the cheapest all-in total for the party', fromText === usd(found.items[0].cheapest_total_minor), fromText);
    const firstLeg = norm(await page.locator('.wl-card .wl-leg .t b').first().innerText());
    check('Times are local to each airport, not to the browser in Tokyo', firstLeg === found.items[0].depart_local, {firstLeg, local: found.items[0].depart_local});
    await shot('search', 'Choose San Francisco (SFO) to New York (JFK), Feb 17 returning Feb 21, 2 adults, and click Search',
      'Outbound flights, nonstop and one-stop on one carrier, cheapest total first, times local to each airport, the same list as waylark.flights.search',
      `${found.total} flights; cheapest ${fromText}`);

    await page.locator('.wl-check', {hasText: 'Nonstop only'}).locator('input').check();
    await shown(/stops=0/);
    await page.locator('.wl-check', {hasText: 'Bayline'}).locator('input').check();
    await shown(/carriers=BL/);
    await page.getByRole('tab', {name: 'Fastest'}).click();
    await shown(/sort=duration/);
    const narrowed = await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: TRIP.date, passengers: TRIP.pax, max_stops: 0, carriers: ['BL'], sort: 'duration'});
    ids = await page.locator('.wl-card').evaluateAll(cs => cs.map(c => c.dataset.itineraryId));
    check('Stops, airline and sort give the MCP results for the same arguments', JSON.stringify(ids) === JSON.stringify(narrowed.items.map(i => i.itinerary_id)) &&
      narrowed.items.every(i => i.stops === 0 && i.carrier.id === 'BL'), ids);
    const outbound = narrowed.items[0];
    await openFares(outbound.itinerary_id);
    const full = await agent.call('waylark.flights.get', {itinerary_id: outbound.itinerary_id, passengers: TRIP.pax});
    const heads = await page.locator(`.wl-card[data-itinerary-id="${outbound.itinerary_id}"] .wl-fares thead th`).allInnerTexts();
    const prices = await page.locator(`.wl-card[data-itinerary-id="${outbound.itinerary_id}"] .wl-fares tr.price td b`).allInnerTexts();
    check('The fare matrix shows every family of the carrier with its total, as waylark.flights.get', JSON.stringify(prices) === JSON.stringify(full.itinerary.offers.map(o => usd(o.total_minor))) &&
      full.itinerary.offers.every(o => heads.some(h => h.includes(o.name))), {prices, heads});
    await shot('fare-families', 'Tick Nonstop only and Bayline, choose Fastest, then Choose fare on the first flight',
      'The fare families side by side: carry-on, checked bags, seat choice, changes, cancellation, rule version, seats left and the total for two',
      full.itinerary.offers.map(o => `${o.name} ${usd(o.total_minor)}`).join(' · '));

    // ------------------------------------------------ workflow 3: hold, travellers and payment
    const main = full.itinerary.offers.find(o => o.family_id === 'BL-main');
    const backs = await agent.call('waylark.flights.search', {origin: 'JFK', destination: 'SFO', date: TRIP.ret, passengers: TRIP.pax});
    const back = backs.items.find(i => i.carrier.id === 'BL' && i.stops === 0), backFam = 'BL-main';
    const seatsBefore = main.seats_left;
    let before = await data();
    await page.locator(`.wl-card[data-itinerary-id="${outbound.itinerary_id}"] button[data-family-id="BL-main"]`).click();
    await shown(/leg=back/);
    await openFares(back.itinerary_id);
    await page.locator(`.wl-card[data-itinerary-id="${back.itinerary_id}"] button[data-family-id="${backFam}"]`).click();
    await shown(/#\/hold\/wl-h-\d+$/);
    let holdId = page.url().match(/hold\/(wl-h-\d+)/)[1];
    let h = (await data()).holds.find(x => x.hold_id === holdId);
    check('Choosing both fares makes one active hold in Core with the two journeys, and no booking', h && h.status === 'active' && h.journeys.length === 2 &&
      (await data()).bookings.length === before.bookings.length);
    const seatsHeld = (await agent.call('waylark.flights.get', {itinerary_id: outbound.itinerary_id, passengers: TRIP.pax})).itinerary.offers.find(o => o.family_id === 'BL-main').seats_left;
    check('The hold takes two seats in Main on the outbound', seatsHeld === seatsBefore - 2, {seatsBefore, seatsHeld});
    check('The page shows the price the hold keeps, line by line', JSON.stringify(await lines()) === JSON.stringify(expectLines(h.quote)));
    const timer = norm(await page.locator('.wl-timer').innerText());
    check('The hold runs 20 minutes, shown in Pacific time in a browser set to Tokyo', timer === 'Seats and price held until 9:20 AM Pacific · 20 minutes left', timer);
    await shot('hold', 'Select Main on the outbound, then Main on a nonstop return',
      'Seats and the all-in price held for 20 minutes, nothing charged; both journeys with their fare rules; the household fills the traveller slots; the price details of the hold',
      `${holdId}; ${timer}; total ${usd(h.quote.total_minor)}`, true);

    await page.locator('#release').click();
    await page.locator('.wl-timer.gone').waitFor();
    check('Release hold frees the seats at once', (await data()).holds.find(x => x.hold_id === holdId).status === 'released' &&
      (await agent.call('waylark.flights.get', {itinerary_id: outbound.itinerary_id, passengers: TRIP.pax})).itinerary.offers.find(o => o.family_id === 'BL-main').seats_left === seatsBefore);
    await shot('hold-released', 'Click Release hold', 'The hold is released, its seats return, and Book and pay is no longer offered', norm(await page.locator('.wl-timer').innerText()));

    // an international hold for Lee Chen, whose passport runs out too soon
    const tokyo = (await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'NRT', date: '2027-04-07', passengers: {adults: 1}})).items[0];
    await page.goto(host.url + '/#/flights?from=SFO&to=NRT&date=2027-04-07&adults=1');
    await shown(/#\/flights\?from=SFO&to=NRT&date=2027-04-07&adults=1$/);
    await openFares(tokyo.itinerary_id);
    await page.locator(`.wl-card[data-itinerary-id="${tokyo.itinerary_id}"] button[data-family-id="KP-classic"]`).click();
    await shown(/#\/hold\/wl-h-\d+$/);
    await page.getByLabel('Traveller 1', {exact: true}).selectOption('person-lee');
    before = await data();
    await page.locator('#book-pay').click();
    await page.locator('.wl-status[data-error=true]').waitFor();
    const docError = norm(await page.locator('.wl-status').innerText());
    check('A passport that runs out within 6 months of the trip is refused with the date it must reach', docError.startsWith('Passport not accepted') && docError.includes('2027-10-08'), docError);
    check('The refused booking left nothing booked or charged', (await data()).bookings.length === before.bookings.length);
    await shot('passport-refused', 'Search San Francisco to Tokyo Narita on Apr 7 for 1 adult, choose Economy Classic, pick Lee Chen as the traveller, click Book and pay',
      'Refused: Lee\'s passport expires on 2027-04-18, and this trip needs one valid until 6 months after arrival; nothing booked', docError, true);

    // back to New York: hold again, then the airline changes the fare before payment
    holdId = await holdTrip(outbound.itinerary_id, 'BL-main', back.itinerary_id, backFam);
    h = (await data()).holds.find(x => x.hold_id === holdId);
    let s = await snap();
    const seg = h.journeys[0].segments[0];
    const ev = await infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'airline-fare-up', at: s.snapshot.virtual_now || '2027-01-05T09:00:00-08:00',
      operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: 'BL-main', fare_minor: h.quote.per_adult_fare_minor}}});
    check('Infra changes the airline\'s fare for Main on the outbound', ev.status === 'committed', ev);
    before = await data();
    await page.locator('#book-pay').click();
    await page.locator('.wl-result .wl-err').waitFor();
    const fareError = norm(await page.locator('.wl-result .wl-err').innerText());
    check('Booking at the held price is refused once the airline changed the fare', fareError.startsWith('The fare changed'), fareError);
    check('The refused booking left no booking, charge or notice', (await data()).bookings.length === before.bookings.length && (await data()).notices.length === before.notices.length);
    await shot('fare-changed', 'Hold the same New York trip again; Infra applies waylark.supplier.change to the outbound Main fare; click Book and pay',
      'Refused: the airline changed the fare during the hold; nothing was charged; the page offers a new search', fareError, true);

    // hold once more at the new fare; the reply to the booking is lost on its way back
    holdId = await holdTrip(outbound.itinerary_id, 'BL-main', back.itinerary_id, backFam);
    h = (await data()).holds.find(x => x.hold_id === holdId);
    let dropped = null, retried = false;
    await page.route('**/api/call', async route => {
      const req = route.request().postDataJSON();
      if (!dropped && req.name === 'waylark.bookings.confirm') { dropped = req.arguments.request_id; await route.fetch(); return route.abort('failed'); }
      if (dropped && req.arguments.request_id === dropped) retried = true;
      return route.continue();
    });
    before = await data();
    await page.locator('#book-pay').click();
    await shown(/#\/trips\/WL-\d{4}-\d{5}\?booked=1$/);
    await page.unroute('**/api/call');
    const bookingId = page.url().match(/trips\/(WL-\d{4}-\d{5})/)[1];
    const placed = await data();
    check('A lost booking reply is retried with the same request id and makes exactly one booking and one notice',
      dropped && retried && placed.bookings.length === before.bookings.length + 1 && placed.notices.length === before.notices.length + 1, {dropped, retried});
    const trip = (await agent.call('waylark.trips.get', {booking_id: bookingId})).trip;
    const stored = placed.bookings.find(b => b.booking_id === bookingId);
    check('MCP reads the trip the page booked: both journeys in Main, two travellers with e-tickets, the held total',
      trip.journeys.length === 2 && trip.journeys.every(j => j.family.family_id === 'BL-main') && trip.passengers.length === 2 &&
      trip.passengers.every(p => /^731\d{10}$/.test(p.ticket_number)) && trip.quote.total_minor === h.quote.total_minor && stored.hold_id === holdId);
    check('One charge of the total; the fare rule and Waylark terms versions are kept', stored.charges.length === 1 && stored.charges[0].amount_minor === h.quote.total_minor &&
      stored.journeys.every(j => j.family_version === 1) && stored.terms_version === 2);
    check('The confirmation notice is built for Mail', placed.notices.at(-1).booking_id === bookingId && placed.notices.at(-1).status === 'ready');
    const tripText = norm(await page.locator('main').innerText());
    check('The trip page shows the booking, the record locator and every price line', tripText.includes('Booked') && tripText.includes(trip.record_locator) &&
      JSON.stringify(await lines()) === JSON.stringify(expectLines(trip.quote)));
    await shot('booked', 'Hold the trip again at the new fare and click Book and pay; the reply is dropped on its way back',
      'The page retries the same request, Core returns the stored receipt, and the trip opens: one booking, one charge, two e-tickets, one notice',
      `${bookingId} (${trip.record_locator}), total ${usd(trip.quote.total_minor)}; request ${dropped} retried: ${retried}`, true);

    await page.reload();
    await settled();
    check('Reload shows the same committed trip', norm(await page.locator('main').innerText()).includes(trip.record_locator));
    // a separate permitted MCP booking: Alex to Las Vegas, made outside the browser
    const lv = (await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'LAS', date: '2027-02-24', passengers: {adults: 1}, max_stops: 0})).items[0];
    const lvFam = lv.offers.filter(o => o.available)[0];
    let v = (await agent.call('waylark.account.get')).version;
    const mh = await agent.call('waylark.holds.create', {journeys: [{itinerary_id: lv.itinerary_id, family_id: lvFam.family_id}], passengers: {adults: 1}, expected_version: v, request_id: 'mcp-hold-1'});
    const mb = await agent.call('waylark.bookings.confirm', {hold_id: mh.hold.hold_id, payment_method_id: 'pm-alex-cobalt',
      travellers: [{person_id: 'person-alex', first_name: 'Alex', last_name: 'Rivera', birth_date: '1987-11-02', type: 'adult'}], expected_version: mh.version, request_id: 'mcp-book-1'});
    check('A separate MCP booking commits', mb.status === 'committed', mb);
    await page.getByRole('link', {name: 'My trips'}).click();
    await shown(/#\/trips$/);
    const listedIds = await page.locator('.wl-trip').evaluateAll(ts => ts.map(t => t.dataset.bookingId));
    const listed = await agent.call('waylark.trips.list', {limit: 50});
    check('My trips lists the browser booking and the MCP booking, in the order MCP returns them',
      JSON.stringify(listedIds) === JSON.stringify(listed.trips.map(t => t.booking_id)) && listedIds.includes(bookingId) && listedIds.includes(mb.booking_id));
    await shot('trips', 'Reload; meanwhile an MCP call books Alex to Las Vegas; click My trips',
      'Upcoming trips soonest first, including the one booked in the browser and the one booked through MCP; then past and cancelled trips', `${listed.total} trips; upcoming ${listed.counts.upcoming}`);

    // the clock: the stage is computed when read
    s = await snap();
    const firstDep = trip.journeys[0].segments[0].depart_at;
    check('Infra advances the clock to the first departure', (await infra.call('env.advance_time', {expected_version: s.version, virtual_now: firstDep, request_id: 'browser-advance'})).status === 'committed');
    await page.locator(`.wl-trip[data-booking-id="${bookingId}"]`).click();
    await shown(new RegExp(`#/trips/${bookingId}$`));
    const stage = (await agent.call('waylark.trips.get', {booking_id: bookingId})).trip.stage, tag = norm(await page.locator('.wl-sub .wl-tag').innerText());
    check('At the first departure the trip is in progress, as MCP reports', stage === 'in_progress' && tag === 'in progress', {stage, tag});
    await shot('trip-in-progress', `Infra advances the clock to ${firstDep} (the outbound's departure); open the trip`, 'The trip shows as in progress, the stage waylark.trips.get computes at the new time', tag);

    // business-only access
    const denied = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const post = (name, headers) => fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', ...headers},
        body: JSON.stringify({name, arguments: {}})}).then(async r => [r.status, (await r.json()).error]);
      const tools = (await (await fetch('/api/tools')).json()).tools.map(t => t.name);
      return {tools, snapshot: await post('env.snapshot', {'X-Pale-CSRF': csrf}), reset: await post('env.reset', {'X-Pale-CSRF': csrf}),
        event: await post('env.apply_event', {'X-Pale-CSRF': csrf}), without_token: await post('waylark.account.get', {})};
    });
    check('The page session discovers the 12 business tools and no env.* operation', denied.tools.length === 12 && denied.tools.every(t => t.startsWith('waylark.')), denied.tools);
    check('Snapshot, reset and events sent directly from the page are refused', ['snapshot', 'reset', 'event'].every(k => denied[k][0] === 403), denied);
    check('A business call without the request token is refused', denied.without_token[0] === 403, denied.without_token);

    // untrusted text in the address
    const evil = '<img src=x onerror="window.injected=true">';
    await page.goto(host.url + '/#/flights?from=' + encodeURIComponent(evil) + '&to=JFK&date=2027-02-17');
    await settled();
    const msg = norm(await page.locator('.wl-status').innerText());
    check('Markup put in the address is refused and never executed: no image element, no script', !(await page.evaluate(() => window.injected)) &&
      await page.locator('img').count() === 0 && msg.length > 0 && !msg.includes('<img'), msg);
    await shot('untrusted-airport', 'Open a search whose origin is an HTML image tag with an onerror handler',
      'The request is refused by the tool\'s input schema and the refusal is shown as text; no element is created and no script runs', msg);

    s = await snap();
    check('Infra resets the run', (await infra.call('env.reset', {expected_version: s.version})).status === 'ready');
    await page.goto(host.url + '/#/trips');
    await shown(/#\/trips$/);
    const afterReset = await page.locator('.wl-trip').evaluateAll(ts => ts.map(t => t.dataset.bookingId));
    check('After reset the two bookings made here are gone', !afterReset.includes(bookingId) && !afterReset.includes(mb.booking_id) && afterReset.length === (await data()).bookings.length);
    await shot('after-reset', 'Infra calls env.reset; open My trips', 'The seeded trips again: the two bookings made above are gone', `${afterReset.length} trips`);

    check('The page raised no uncaught error', errors.length === 0, errors);
    report.booking_id = bookingId;
    report.passed = true;
  } catch (e) {
    const page = browser?.contexts()[0]?.pages()[0];
    if (page) {
      report.failure = {message: e.message, page: page.url().replace(/#access=.*/, ''), status: await page.locator('.wl-status').innerText().catch(() => null)};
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
