'use strict';
// App-only business tests: every rule the first version prints, checked through the tools with the harness, which
// also validates the seed after each call, each input and output against tools.json, and that reads change nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const T = require('../src/time.cjs');

const ROOT = path.resolve(__dirname, '..');
const wire = compile(require('../schemas/router-message.schema.json'), ROOT);
const codeOf = fn => { try { fn(); } catch (e) { return e.code; } return null; };
const TWO = {adults: 2};
// a listing that takes Instant Book and has these nights open for two
function open(f, cityId, checkin, nights, guests = TWO, pred = () => true) {
  const checkout = T.addDays(checkin, nights);
  for (const l of f.data.catalog.listings) {
    if (l.city_id !== cityId || !l.instant_book || !pred(l)) continue;
    if (f.call('openstay.stays.quote', {listing_id: l.id, checkin, checkout, guests}).bookable) return {l, checkin, checkout};
  }
  throw Error('no open listing');
}

test('catalogue: three cities of 100 listings in 25 neighbourhoods; facts kept, names and words generated', () => {
  const f = fixture();
  const {cities} = f.call('openstay.cities.list');
  assert.deepEqual(cities.map(c => [c.city_id, c.currency, c.listing_count]), [['san-francisco', 'USD', 100], ['london', 'GBP', 100], ['paris', 'EUR', 100]]);
  const d = f.data.catalog;
  assert.equal(d.neighbourhoods.length, 25);
  for (const l of d.listings) assert.equal(d.neighbourhoods.find(n => n.id === l.neighbourhood_id).city_id, l.city_id);
  // no listing carries a source name, description or review text: only the fields below
  const fields = 'accommodates,amenities,bathrooms,bathrooms_text,bedrooms,beds,calendar,city_id,cleaning_minor,first_review,host_id,house_rules,id,instant_book,last_review,max_nights,min_nights,min_nights_by_date,neighbourhood_id,nightly_minor,number_of_reviews,policy_id,position,property_type,rating,ratings,review_dates,reviews_last_12_months,room_type,summary,title';
  for (const l of d.listings) assert.equal(Object.keys(l).sort().join(','), fields);
  const london = f.call('openstay.cities.get', {city_id: 'london'});
  assert.equal(london.neighbourhoods.length, 8);
  assert.ok(london.bounds.south < london.bounds.north && london.bounds.west < london.bounds.east);
});

test('search: dates count only stays that can be booked; filters combine; sorts are ordered; pins are the page', () => {
  const f = fixture();
  const any = f.call('openstay.listings.search', {city_id: 'san-francisco'});
  assert.equal(any.total, 100);
  const dated = f.call('openstay.listings.search', {city_id: 'san-francisco', checkin: '2027-02-12', checkout: '2027-02-15', guests: {adults: 2, children: 1}});
  assert.ok(dated.total > 0 && dated.total < 100);
  const seen = new Set();
  for (let page = 1; page <= dated.pages; page++) {
    const r = f.call('openstay.listings.search', {city_id: 'san-francisco', checkin: '2027-02-12', checkout: '2027-02-15', guests: {adults: 2, children: 1}, page});
    assert.deepEqual(r.map.pins.map(p => p.listing_id), r.items.map(i => i.listing_id));
    for (const i of r.items) {
      seen.add(i.listing_id);
      const q = f.call('openstay.stays.quote', {listing_id: i.listing_id, checkin: '2027-02-12', checkout: '2027-02-15', guests: {adults: 2, children: 1}});
      assert.ok(q.bookable, i.listing_id);
      assert.equal(i.total_minor, q.quote.total_minor);
    }
  }
  assert.equal(seen.size, dated.total);
  const narrow = f.call('openstay.listings.search', {city_id: 'paris', room_types: ['Entire home/apt'], bedrooms_min: 2, amenities: ['wifi', 'kitchen'], instant_only: true});
  for (const i of narrow.items) {
    const l = f.data.catalog.listings.find(x => x.id === i.listing_id);
    assert.ok(l.room_type === 'Entire home/apt' && l.bedrooms >= 2 && l.instant_book);
    assert.ok(l.amenities.some(a => /wifi/i.test(a)) && l.amenities.some(a => /kitchen/i.test(a) && !/kitchenette/i.test(a)));
  }
  const asc = f.call('openstay.listings.search', {city_id: 'london', sort: 'price_asc'}).items.map(i => i.nightly_minor);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  const byTotal = f.call('openstay.listings.search', {city_id: 'london', sort: 'price_desc', checkin: '2027-03-01', checkout: '2027-03-04', guests: TWO}).items.map(i => i.total_minor);
  assert.deepEqual(byTotal, [...byTotal].sort((a, b) => b - a));
  // a neighbourhood facet counts what the other filters leave, whichever neighbourhood is chosen
  const hood = f.call('openstay.listings.search', {city_id: 'paris', neighbourhood_ids: ['par-temple']});
  assert.equal(hood.total, hood.facets.neighbourhoods.find(n => n.id === 'par-temple').count);
  assert.equal(hood.facets.neighbourhoods.reduce((a, n) => a + n.count, 0), 100);
  assert.equal(codeOf(() => f.call('openstay.listings.search', {city_id: 'paris', neighbourhood_ids: ['sf-mission']})), 'not_found');
});

test('availability: every rule a stay breaks has its own message', () => {
  const f = fixture();
  const {l, checkin, checkout} = open(f, 'paris', '2027-02-10', 3);
  const q = (args) => f.call('openstay.stays.quote', {listing_id: l.id, checkin, checkout, guests: TWO, ...args}).problems.map(p => p.code);
  assert.deepEqual(q({}), []);
  assert.deepEqual(q({checkout: checkin}), ['invalid_dates']);
  assert.deepEqual(q({checkin: '2027-01-04', checkout: '2027-01-07'}), ['invalid_dates']);
  assert.ok(q({guests: {adults: l.accommodates + 1}}).includes('over_capacity'));
  assert.ok(q({guests: {adults: 0, children: 1}}).includes('adults_required'));
  if (!l.house_rules.pets) assert.ok(q({guests: {adults: 1, pets: 1}}).includes('pets_not_allowed'));
  // a closed night, and a night another booking holds
  const shut = f.data.catalog.listings.find(x => x.calendar.avail.indexOf('N', T.daysBetween(x.calendar.start, '2027-01-06')) > 0);
  const night = T.addDays(shut.calendar.start, shut.calendar.avail.indexOf('N', T.daysBetween(shut.calendar.start, '2027-01-06')));
  assert.ok(f.call('openstay.stays.quote', {listing_id: shut.id, checkin: night, checkout: T.addDays(night, Math.max(shut.min_nights, 1)), guests: {adults: 1}}).problems.some(p => p.code === 'nights_unavailable'));
  const upcoming = f.data.bookings.find(b => b.status === 'confirmed' && b.checkin > '2027-01-05');
  const held = f.call('openstay.stays.quote', {listing_id: upcoming.listing_id, checkin: upcoming.checkin, checkout: upcoming.checkout, guests: TWO});
  assert.ok(held.problems.some(p => p.code === 'nights_unavailable'));
  // the minimum stay depends on the check-in date
  const ranged = f.data.catalog.listings.find(x => x.min_nights_by_date.some(r => r.nights > x.min_nights && r.from > '2027-01-10'));
  const r = ranged.min_nights_by_date.find(x => x.nights > ranged.min_nights && x.from > '2027-01-10');
  const short = f.call('openstay.stays.quote', {listing_id: ranged.id, checkin: r.from, checkout: T.addDays(r.from, r.nights - 1), guests: {adults: 1}});
  assert.ok(short.problems.some(p => p.code === 'min_nights_unmet' && p.message.includes(String(r.nights))));
  // "today" is the listing's own city date: 2027-01-05 09:00 in California is already 18:00 in Paris
  const listingView = f.call('openstay.listings.get', {listing_id: l.id});
  assert.equal(listingView.calendar[0].days.find(d => d.date === '2027-01-04').past, true);
});

test('price: nights, long-stay discount, cleaning, a 12% service fee and the city tax, each line rounded, add up', () => {
  const f = fixture();
  for (const [cityId, nights] of [['san-francisco', 3], ['london', 8], ['paris', 4]]) {
    const {l, checkin, checkout} = open(f, cityId, '2027-03-02', nights, TWO, x => x.min_nights <= nights);
    const q = f.call('openstay.stays.quote', {listing_id: l.id, checkin, checkout, guests: TWO}).quote;
    const base = l.nightly_minor * nights, off = nights >= 7 ? Math.floor((base * 1000 * 2 + 10000) / 20000) : 0;
    const stay = base - off + l.cleaning_minor, service = Math.floor((stay * 1200 * 2 + 10000) / 20000);
    const tax = cityId === 'san-francisco' ? Math.floor((stay * 1400 * 2 + 10000) / 20000) : cityId === 'paris' ? 325 * 2 * nights : 0;
    assert.equal(q.lines[0].amount_minor, base);
    if (off) assert.deepEqual(q.lines[1], {code: 'weekly_discount', label: 'Weekly stay discount', amount_minor: -off});
    assert.equal(q.lines.find(x => x.code === 'service').amount_minor, service);
    assert.equal((q.lines.find(x => x.code === 'taxes') || {amount_minor: 0}).amount_minor, tax);
    assert.equal(q.total_minor, base - off + l.cleaning_minor + service + tax);
    assert.equal(q.total_minor, q.lines.reduce((a, x) => a + x.amount_minor, 0));
    assert.equal(q.currency, f.data.catalog.cities.find(c => c.id === cityId).currency);
  }
  const month = f.data.catalog.listings.find(x => x.min_nights >= 28);
  const qm = f.call('openstay.stays.quote', {listing_id: month.id, checkin: '2027-04-01', checkout: '2027-04-29', guests: {adults: 1}}).quote;
  assert.equal(qm.lines[1].code, 'monthly_discount');
  assert.equal(qm.lines[1].amount_minor, -Math.floor((month.nightly_minor * 28 * 2000 * 2 + 10000) / 20000));
});

test('listing page: amenities grouped without loss, synthetic reviews stable between reads, calendar marks held nights', () => {
  const f = fixture();
  const upcoming = f.data.bookings.find(b => b.status === 'confirmed' && b.checkin > '2027-01-05');
  const a = f.call('openstay.listings.get', {listing_id: upcoming.listing_id, checkin: upcoming.checkin});
  const b = f.call('openstay.listings.get', {listing_id: upcoming.listing_id, checkin: upcoming.checkin});
  assert.deepEqual(a, b);
  const l = f.data.catalog.listings.find(x => x.id === upcoming.listing_id);
  assert.equal(a.listing.amenities.reduce((n, g) => n + g.items.length, 0), l.amenities.length);
  assert.ok(a.reviews.length >= 1 && a.reviews.every(r => r.synthetic === true && l.review_dates.includes(r.date)));
  const days = a.calendar.flatMap(m => m.days);
  for (let d = upcoming.checkin; d < upcoming.checkout; d = T.addDays(d, 1)) assert.equal(days.find(x => x.date === d).available, false);
  assert.equal(a.cancellation_policy.policy_id, l.policy_id);
});

test('preview holds the total for 15 minutes and charges nothing; request-to-book places are not offered yet', () => {
  const f = fixture();
  const {l, checkin, checkout} = open(f, 'london', '2027-02-17', 3);
  const before = f.data;
  const {preview} = f.call('openstay.bookings.preview', {listing_id: l.id, checkin, checkout, guests: TWO});
  assert.equal(preview.expires_at, '2027-01-05T09:15:00-08:00');
  assert.deepEqual(f.data.bookings, before.bookings);
  assert.deepEqual(f.data.notices, before.notices);
  const request = f.data.catalog.listings.find(x => !x.instant_book && x.city_id === 'london');
  const stay = (() => { for (let k = 0; k < 120; k++) { const ci = T.addDays('2027-02-01', k); const co = T.addDays(ci, Math.max(3, request.min_nights));
    if (f.call('openstay.stays.quote', {listing_id: request.id, checkin: ci, checkout: co, guests: {adults: 1}}).bookable) return {ci, co}; } })();
  assert.equal(codeOf(() => f.call('openstay.bookings.preview', {listing_id: request.id, checkin: stay.ci, checkout: stay.co, guests: {adults: 1}})), 'request_required');
  assert.equal(codeOf(() => f.call('openstay.bookings.preview', {listing_id: l.id, checkin, checkout, guests: {adults: l.accommodates + 1}})), 'over_capacity');
});

test('confirm books once: the nights are held, the policy version kept, one charge and the Mail notice built', () => {
  const f = fixture();
  const {l, checkin, checkout} = open(f, 'paris', '2027-02-24', 3, {adults: 2, children: 1});
  const {preview} = f.call('openstay.bookings.preview', {listing_id: l.id, checkin, checkout, guests: {adults: 2, children: 1}});
  const r = f.call('openstay.bookings.confirm', {preview_id: preview.preview_id, payment_method_id: 'pm-maya-harbor'});
  assert.match(r.booking_id, /^OS-2701-\d{5}$/);
  const b = f.data.bookings.find(x => x.booking_id === r.booking_id);
  assert.deepEqual(b.policy, preview.policy);
  assert.equal(b.charges.length, 1);
  assert.equal(b.charges[0].amount_minor, preview.quote.total_minor);
  assert.equal(r.trip.stage, 'upcoming');
  assert.equal(f.call('openstay.stays.quote', {listing_id: l.id, checkin, checkout, guests: TWO}).problems[0].code, 'nights_unavailable');
  assert.equal(codeOf(() => f.call('openstay.bookings.confirm', {preview_id: preview.preview_id, payment_method_id: 'pm-maya-harbor'})), 'preview_used');
  const n = f.data.notices.find(x => x.notice_id === r.notice_id);
  assert.equal(n.status, 'ready');
  assert.ok(wire(n.message), 'the notice is Mail\'s own wire message');
  assert.match(n.message.data.content.body.text, new RegExp(r.booking_id));
  assert.equal(n.message.data.recipient.id, 'person-maya');
});

test('confirm refuses a stale stay and charges nothing: expiry, nights closed, price, minimum stay, payment', () => {
  const f = fixture();
  const {l, checkin, checkout} = open(f, 'san-francisco', '2027-02-03', 3);
  const fresh = () => f.call('openstay.bookings.preview', {listing_id: l.id, checkin, checkout, guests: TWO}).preview;
  const confirm = (pv, pm = 'pm-maya-harbor', code) => codeOf(() => f.call('openstay.bookings.confirm', {preview_id: pv.preview_id, payment_method_id: pm, ...(code ? {verification_code: code} : {})}));
  const unchanged = () => f.data.bookings.length;
  const n0 = unchanged();
  let pv = fresh();
  f.ctx.virtual_now = '2027-01-05T09:16:00-08:00';
  assert.equal(confirm(pv), 'preview_expired');
  f.ctx.virtual_now = '2027-01-05T09:00:00-08:00';
  pv = fresh();
  f.event({event_id: 'close-1', at: '2027-01-05T09:01:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: l.id, close: {from: checkin, to: checkin}}});
  assert.equal(confirm(pv), 'nights_unavailable');
  f.event({event_id: 'open-1', at: '2027-01-05T09:02:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: l.id, open: {from: checkin, to: checkin}}});
  pv = fresh();
  f.event({event_id: 'price-1', at: '2027-01-05T09:03:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: l.id, nightly_minor: l.nightly_minor + 1000}});
  assert.equal(confirm(pv), 'price_changed');
  pv = fresh();
  f.event({event_id: 'min-1', at: '2027-01-05T09:04:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: l.id, min_nights: {from: checkin, to: checkin, nights: 5}}});
  assert.equal(confirm(pv), 'min_nights_unmet');
  f.event({event_id: 'min-2', at: '2027-01-05T09:05:00-08:00', operation: 'openstay.listing.adjust', payload: {listing_id: l.id, min_nights: {from: checkin, to: checkin, nights: 1}}});
  pv = fresh();
  assert.equal(confirm(pv, 'pm-alex-lumen'), 'payment_declined');
  assert.equal(confirm(pv, 'pm-maya-summit'), 'verification_required');
  assert.equal(confirm(pv, 'pm-maya-summit', '000000'), 'verification_failed');
  assert.equal(unchanged(), n0);
  assert.ok(f.call('openstay.bookings.confirm', {preview_id: pv.preview_id, payment_method_id: 'pm-maya-summit', verification_code: '615204'}).booking_id);
});

test('trips: the stage follows the clock in the city\'s own zone', () => {
  const f = fixture();
  const paris = f.data.bookings.find(b => b.status === 'confirmed' && b.checkin === '2027-01-29');
  const l = f.data.catalog.listings.find(x => x.id === paris.listing_id);
  const stageAt = now => { f.ctx.virtual_now = now; return f.call('openstay.trips.get', {booking_id: paris.booking_id}).trip.stage; };
  // check-in time in Paris, written as California time
  const inAt = T.instantAt(paris.checkin, l.house_rules.checkin_from, 'Europe/Paris');
  assert.equal(stageAt(T.addMinutes(inAt, -1)), 'upcoming');
  assert.equal(stageAt(inAt), 'in_progress');
  assert.equal(stageAt(T.instantAt(paris.checkout, l.house_rules.checkout_by, 'Europe/Paris')), 'completed');
  f.ctx.virtual_now = '2027-01-05T09:00:00-08:00';
  const list = f.call('openstay.trips.list', {limit: 50});
  assert.deepEqual(list.trips.slice(0, 2).map(t => t.stage), ['upcoming', 'upcoming']);
  assert.ok(list.trips[0].checkin <= list.trips[1].checkin);
});

test('history: trips across all 24 months, no overlapping stays, refunds under the policy version at booking', () => {
  const f = fixture(), d = f.data;
  const months = new Set(d.bookings.map(b => T.localDate(b.created_at).slice(0, 7)));
  for (let m = '2025-01'; m <= '2026-12'; m = T.addMonths(m, 1)) assert.ok(months.has(m), 'a trip booked in ' + m);
  const active = d.bookings.filter(b => b.status === 'confirmed').sort((a, b) => a.checkin.localeCompare(b.checkin));
  for (let i = 1; i < active.length; i++) assert.ok(active[i].checkin >= active[i - 1].checkout, 'stays do not overlap');
  for (const b of d.bookings) {
    const v = d.catalog.policies.filter(p => p.policy_id === b.policy.policy_id && p.effective_from <= T.localDate(b.created_at))
      .reduce((x, y) => (y.version > x.version ? y : x));
    assert.equal(b.policy.version, v.version, b.booking_id + ' keeps the version in force when booked');
    assert.ok(Date.parse(b.created_at) < Date.parse(T.instantAt(b.checkin, '00:00', 'Pacific/Kiritimati')), 'booked before check-in');
    if (b.cancellation) {
      assert.ok(b.cancellation.at > b.created_at && b.refunds.every(r => r.at > b.cancellation.at));
      if (b.cancellation.by === 'host') assert.equal(b.cancellation.refund_minor, b.quote.total_minor);
    }
  }
  for (const r of d.guest_reviews) assert.ok(r.written_at.slice(0, 10) > d.bookings.find(b => b.booking_id === r.booking_id).checkout);
  assert.ok(d.bookings.some(b => b.policy.policy_id === 'moderate' && b.policy.version === 1) || d.bookings.some(b => b.policy.policy_id === 'moderate'));
});

test('events: only listings of the seed and nights of their calendar; a minimum-stay change keeps the rest', () => {
  const f = fixture();
  const at = '2027-01-05T09:10:00-08:00';
  assert.equal(codeOf(() => f.event({at, operation: 'openstay.listing.adjust', payload: {listing_id: 'os-xx-999', nightly_minor: 100}})), 'invalid_event');
  assert.equal(codeOf(() => f.event({at, operation: 'openstay.listing.adjust', payload: {listing_id: 'os-par-022', close: {from: '2030-01-01', to: '2030-01-02'}}})), 'invalid_event');
  const l = f.data.catalog.listings.find(x => x.min_nights_by_date.some(r => r.to > r.from && T.daysBetween(r.from, r.to) >= 4));
  const r = l.min_nights_by_date.find(x => T.daysBetween(x.from, x.to) >= 4);
  const mid = T.addDays(r.from, 2);
  f.event({at, operation: 'openstay.listing.adjust', payload: {listing_id: l.id, min_nights: {from: mid, to: mid, nights: r.nights + 3}}});
  const after = f.data.catalog.listings.find(x => x.id === l.id).min_nights_by_date;
  assert.ok(after.some(x => x.from === r.from && x.to === T.addDays(mid, -1) && x.nights === r.nights));
  assert.ok(after.some(x => x.from === mid && x.to === mid && x.nights === r.nights + 3));
  assert.ok(after.some(x => x.from === T.addDays(mid, 1) && x.to === r.to && x.nights === r.nights));
});
