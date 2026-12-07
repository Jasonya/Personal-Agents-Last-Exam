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
const MAYA = {person_id: 'person-maya', first_name: 'Maya', last_name: 'Chen', birth_date: '1988-03-14', type: 'adult'};
const ALEX = {person_id: 'person-alex', first_name: 'Alex', last_name: 'Rivera', birth_date: '1987-11-02', type: 'adult'};
const IRIS = {person_id: 'person-iris', first_name: 'Iris', last_name: 'Chen-Rivera', birth_date: '2018-09-09', type: 'child'};
const passport = (number, expires_on) => ({kind: 'passport', country: 'US', number, expires_on});
const cheapest = (f, origin, destination, date, pax = {adults: 1}, extra = {}) => {
  const r = f.call('waylark.flights.search', {origin, destination, date, passengers: pax, ...extra});
  const it = r.items[0], o = it.offers.filter(x => x.available).sort((a, b) => a.total_minor - b.total_minor)[0];
  return {it, o, r};
};
const hold = (f, journeys, pax = {adults: 1}) => f.call('waylark.holds.create', {journeys, passengers: pax}).hold;

test('catalogue: 18 real airports with their zones, six carriers, three fare families each, block times from distance', () => {
  const f = fixture(), d = f.data.catalog;
  assert.equal(d.airports.length, 18);
  assert.ok(d.airports.every(a => a.ourairports_id > 0 && /^[A-Z]{3}$/.test(a.code) && a.zone.includes('/')));
  assert.equal(d.carriers.length, 6);
  for (const c of d.carriers) assert.equal(d.fare_families.filter(x => x.carrier_id === c.id).length, 3);
  const routes = new Set(d.schedules.map(s => [s.origin, s.destination].sort().join('-')));
  assert.ok(routes.size >= 40, routes.size);
  for (const s of d.schedules) {
    const there = d.schedules.find(x => x.origin === s.destination && x.destination === s.origin && x.carrier_id === s.carrier_id);
    assert.ok(there, s.flight_id + ' has a return');
    assert.ok(Math.abs(s.duration_min - (s.distance_km / 800 * 60 + 30)) <= 0.08 * s.duration_min + 5, s.flight_id);
  }
  const {airports} = f.call('waylark.airports.list');
  assert.equal(airports.find(a => a.code === 'NRT').zone, 'Asia/Tokyo');
});

test('search: nonstop and one-stop on one carrier, local times, filters combine, sorts are ordered, the total is exact', () => {
  const f = fixture();
  const r = f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-02-17', passengers: {adults: 2}});
  assert.ok(r.items.some(i => i.stops === 0) && r.items.some(i => i.stops === 1));
  for (const i of r.items) {
    assert.ok(i.segments.every(s => s.carrier_id === i.carrier.id));
    if (i.stops) {
      const wait = (Date.parse(i.segments[1].depart_at) - Date.parse(i.segments[0].arrive_at)) / 60000;
      assert.ok(wait >= 60 && wait <= 360, 'connection ' + wait);
    }
    assert.equal(i.segments[0].depart_local, T.localTime(i.segments[0].depart_at, 'America/Los_Angeles'));
    assert.equal(i.segments.at(-1).arrive_local, T.localTime(i.segments.at(-1).arrive_at, 'America/New_York'));
    assert.equal(i.cheapest_total_minor, Math.min(...i.offers.filter(o => o.available).map(o => o.total_minor)));
  }
  const totals = r.items.map(i => i.cheapest_total_minor);
  assert.deepEqual(totals, [...totals].sort((a, b) => a - b));
  const nonstop = f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-02-17', max_stops: 0, carriers: ['BL'], depart_windows: ['morning']});
  assert.ok(nonstop.items.length && nonstop.items.every(i => i.stops === 0 && i.carrier.id === 'BL' && Number(i.depart_local.slice(0, 2)) >= 6 && Number(i.depart_local.slice(0, 2)) < 12));
  const bags = f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-02-17', bags_min: 1});
  assert.ok(bags.items.every(i => i.offers.some(o => o.available && o.rules.checked_bags >= 1)));
  const fast = f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-02-17', sort: 'duration'}).items.map(i => i.duration_min);
  assert.deepEqual(fast, [...fast].sort((a, b) => a - b));
  assert.equal(r.facets.stops.reduce((a, x) => a + x.count, 0), r.total);
  assert.equal(codeOf(() => f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-01-04'})), 'invalid_arguments');
  assert.equal(codeOf(() => f.call('waylark.flights.search', {origin: 'SFO', destination: 'JFK', date: '2027-02-17', passengers: {adults: 1, infants: 2}})), 'invalid_arguments');
});

test('price: fares by passenger type, taxes and carrier fees, and the Waylark fee on its own line, add up', () => {
  const f = fixture(), P = f.data.catalog.pricing;
  const dom = cheapest(f, 'SFO', 'JFK', '2027-02-17', {adults: 2, children: 1, infants: 1});
  const h = hold(f, [{itinerary_id: dom.it.itinerary_id, family_id: dom.o.family_id}], {adults: 2, children: 1, infants: 1});
  const q = h.quote, line = code => (q.lines.find(l => l.code === code) || {amount_minor: 0}).amount_minor;
  const fare = q.per_adult_fare_minor, child = Math.floor((fare * P.child_bp * 2 + 10000) / 20000), infant = Math.floor((fare * P.infant_bp * 2 + 10000) / 20000);
  assert.equal(line('fare_adult'), 2 * fare);
  assert.equal(line('fare_child'), child);
  assert.equal(line('fare_infant'), infant);
  const legs = dom.it.segments.length, seatTax = x => Math.floor((x * 750 * 2 + 10000) / 20000) + legs * 1510;
  assert.equal(line('taxes'), 2 * seatTax(fare) + seatTax(child));
  assert.equal(line('agency_fee'), 3 * 1200);
  assert.equal(q.total_minor, q.lines.reduce((a, l) => a + l.amount_minor, 0));
  const intl = cheapest(f, 'SFO', 'NRT', '2027-04-07', {adults: 1, infants: 1});
  const hi = hold(f, [{itinerary_id: intl.it.itinerary_id, family_id: intl.o.family_id}], {adults: 1, infants: 1});
  assert.equal(hi.quote.lines.find(l => l.code === 'taxes').amount_minor, 9500 + 2500);
  assert.equal(hi.quote.lines.find(l => l.code === 'agency_fee').amount_minor, 2500);
});

test('seats: a hold takes them, a release or expiry gives them back, the airline can take them away', () => {
  const f = fixture();
  const {it} = cheapest(f, 'SFO', 'SEA', '2027-02-03');
  const seg = it.segments[0], fam = it.offers.find(o => o.seats_left >= 3);
  const left = () => f.call('waylark.flights.get', {itinerary_id: it.itinerary_id}).itinerary.offers.find(o => o.family_id === fam.family_id).seats_left;
  const n0 = left();
  const h = hold(f, [{itinerary_id: it.itinerary_id, family_id: fam.family_id}], {adults: 2});
  assert.equal(left(), n0 - 2);
  f.call('waylark.holds.release', {hold_id: h.hold_id});
  assert.equal(left(), n0);
  hold(f, [{itinerary_id: it.itinerary_id, family_id: fam.family_id}], {adults: 1});
  assert.equal(left(), n0 - 1);
  f.ctx.virtual_now = '2027-01-05T09:21:00-08:00';
  assert.equal(left(), n0, 'an expired hold holds nothing');
  f.ctx.virtual_now = '2027-01-05T09:00:00-08:00';
  f.event({event_id: 'sold-out', at: '2027-01-05T09:01:00-08:00', operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: fam.family_id, seats_left: 0}});
  assert.equal(left(), 0);
  assert.equal(codeOf(() => hold(f, [{itinerary_id: it.itinerary_id, family_id: fam.family_id}])), 'seats_unavailable');
});

test('hold: 20 minutes, nothing charged; a round trip must come back the way it went', () => {
  const f = fixture();
  const out = cheapest(f, 'SFO', 'LAX', '2027-02-05'), back = cheapest(f, 'LAX', 'SFO', '2027-02-08');
  const before = f.data.bookings.length;
  const h = hold(f, [{itinerary_id: out.it.itinerary_id, family_id: out.o.family_id}, {itinerary_id: back.it.itinerary_id, family_id: back.o.family_id}]);
  assert.equal(h.expires_at, '2027-01-05T09:20:00-08:00');
  assert.equal(h.minutes_left, 20);
  assert.equal(f.data.bookings.length, before);
  const wrong = cheapest(f, 'LAX', 'SEA', '2027-02-08');
  assert.equal(codeOf(() => hold(f, [{itinerary_id: out.it.itinerary_id, family_id: out.o.family_id}, {itinerary_id: wrong.it.itinerary_id, family_id: wrong.o.family_id}])), 'invalid_arguments');
  assert.equal(codeOf(() => hold(f, [{itinerary_id: out.it.itinerary_id, family_id: 'KP-light'}])), 'invalid_arguments');
});

test('booking: travellers match the hold by age, passports for a border, then one charge, tickets and the Mail notice', () => {
  const f = fixture();
  const {it, o} = cheapest(f, 'SFO', 'NRT', '2027-04-07', {adults: 2, children: 1});
  const h = hold(f, [{itinerary_id: it.itinerary_id, family_id: o.family_id}], {adults: 2, children: 1});
  const book = travellers => codeOf(() => f.call('waylark.bookings.confirm', {hold_id: h.hold_id, payment_method_id: 'pm-maya-harbor', travellers}));
  const pp = {maya: passport('A48210375', '2031-05-14'), alex: passport('C90155264', '2029-08-02'), iris: passport('D30657719', '2028-06-30')};
  assert.equal(book([MAYA, ALEX]), 'passengers_mismatch');
  assert.equal(book([{...MAYA, document: pp.maya}, {...ALEX, document: pp.alex}, {...IRIS, type: 'adult', document: pp.iris}]), 'passenger_type_mismatch');
  assert.equal(book([{...MAYA, document: pp.maya}, {...ALEX, document: pp.alex}, IRIS]), 'document_required');
  assert.equal(book([{...MAYA, document: pp.maya}, {...ALEX, document: passport('C90155264', '2027-06-01')}, {...IRIS, document: pp.iris}]), 'document_rejected');
  assert.equal(book([{...MAYA, first_name: 'M4ya', document: pp.maya}, {...ALEX, document: pp.alex}, {...IRIS, document: pp.iris}]), 'invalid_name');
  // a household passport can be named by its id instead of typed; it must belong to that traveller
  assert.equal(book([{...MAYA, document_id: 'doc-alex-pp'}, {...ALEX, document: pp.alex}, {...IRIS, document: pp.iris}]), 'document_rejected');
  const r = f.call('waylark.bookings.confirm', {hold_id: h.hold_id, payment_method_id: 'pm-maya-harbor',
    travellers: [{...MAYA, document_id: 'doc-maya-pp'}, {...ALEX, document: pp.alex}, {...IRIS, document_id: 'doc-iris-pp'}]});
  assert.match(r.booking_id, /^WL-2701-\d{5}$/);
  assert.match(r.record_locator, /^[A-Z]{6}$/);
  const b = f.data.bookings.find(x => x.booking_id === r.booking_id);
  assert.equal(b.charges.length, 1);
  assert.equal(b.charges[0].amount_minor, h.quote.total_minor);
  assert.ok(b.passengers.every(p => /^796\d{10}$/.test(p.ticket_number)));
  assert.equal(b.terms_version, 2);
  assert.ok(r.trip.passengers.every(p => !p.document || p.document.number.startsWith('•')), 'passport numbers are masked in views');
  const n = f.data.notices.find(x => x.notice_id === r.notice_id);
  assert.ok(wire(n.message) && n.status === 'ready' && n.message.data.content.body.text.includes(r.record_locator));
  assert.equal(codeOf(() => f.call('waylark.bookings.confirm', {hold_id: h.hold_id, payment_method_id: 'pm-maya-harbor', travellers: []})), 'hold_used');
});

test('booking refuses a stale hold and charges nothing: expiry, seats taken back, fare changed, payment', () => {
  const f = fixture();
  const {it} = cheapest(f, 'SFO', 'SEA', '2027-02-11');
  const o = it.offers.filter(x => x.seats_left >= 4)[0];
  const seg = it.segments[0];
  const fresh = () => hold(f, [{itinerary_id: it.itinerary_id, family_id: o.family_id}]);
  const book = (h, pm = 'pm-maya-harbor', code) => codeOf(() => f.call('waylark.bookings.confirm', {hold_id: h.hold_id, payment_method_id: pm, travellers: [MAYA], ...(code ? {verification_code: code} : {})}));
  const n0 = f.data.bookings.length;
  let h = fresh();
  f.call('waylark.holds.release', {hold_id: h.hold_id});
  assert.equal(book(h), 'hold_not_active');
  h = fresh();
  f.event({event_id: 'gone', at: '2027-01-05T09:02:00-08:00', operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: o.family_id, seats_left: 0}});
  assert.equal(book(h), 'seats_unavailable');
  f.event({event_id: 'back', at: '2027-01-05T09:03:00-08:00', operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: o.family_id, seats_left: 5}});
  h = fresh();
  f.event({event_id: 'fare', at: '2027-01-05T09:04:00-08:00', operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: o.family_id, fare_minor: o.per_adult_fare_minor + 2500}});
  assert.equal(book(h), 'price_changed');
  h = fresh();
  assert.equal(book(h, 'pm-alex-lumen'), 'payment_declined');
  assert.equal(book(h, 'pm-maya-summit'), 'verification_required');
  assert.equal(book(h, 'pm-maya-summit', '111111'), 'verification_failed');
  assert.equal(f.data.bookings.length, n0);
  assert.equal(book(h, 'pm-maya-summit', '615204'), null);
  // the clock only moves forward from here: a hold keeps its price while the fare moves to a later lead-time bucket
  const later = cheapest(f, 'SFO', 'LAX', '2027-01-12');
  const h2 = hold(f, [{itinerary_id: later.it.itinerary_id, family_id: later.o.family_id}]);
  const h3 = fresh();
  f.ctx.virtual_now = T.addMinutes(h2.expires_at, -1);
  assert.equal(book(h2), null);
  f.ctx.virtual_now = h3.expires_at;
  assert.equal(book(h3), 'hold_expired');
});

test('trips: the stage follows the clock from the first departure to the last arrival', () => {
  const f = fixture();
  const nyc = f.data.bookings.find(b => b.status === 'confirmed' && b.journeys[0].segments.at(-1).destination === 'JFK' && b.journeys[0].segments[0].date === '2027-02-10');
  const stageAt = now => { f.ctx.virtual_now = now; return f.call('waylark.trips.get', {booking_id: nyc.record_locator}).trip.stage; };
  const first = nyc.journeys[0].segments[0], last = nyc.journeys.at(-1).segments.at(-1);
  assert.equal(stageAt(T.addMinutes(first.depart_at, -1)), 'upcoming');
  assert.equal(stageAt(first.depart_at), 'in_progress');
  assert.equal(stageAt(last.arrive_at), 'completed');
  f.ctx.virtual_now = '2027-01-05T09:00:00-08:00';
  const list = f.call('waylark.trips.list', {limit: 50});
  assert.deepEqual(list.trips.slice(0, 2).map(t => t.stage), ['upcoming', 'upcoming']);
});

test('history: trips across all 24 months, none overlapping, rule versions of their day, refunds as the rules say', () => {
  const f = fixture(), d = f.data;
  const months = new Set(d.bookings.map(b => T.localDate(b.created_at).slice(0, 7)));
  for (let m = '2025-01'; m <= '2026-12'; m = T.addMonths(m, 1)) assert.ok(months.has(m), 'a trip booked in ' + m);
  const active = d.bookings.filter(b => b.status === 'confirmed').sort((a, b) => Date.parse(a.journeys[0].segments[0].depart_at) - Date.parse(b.journeys[0].segments[0].depart_at));
  for (let i = 1; i < active.length; i++) assert.ok(Date.parse(active[i].journeys[0].segments[0].depart_at) >= Date.parse(active[i - 1].journeys.at(-1).segments.at(-1).arrive_at));
  for (const b of d.bookings) {
    assert.ok(Date.parse(b.created_at) < Date.parse(b.journeys[0].segments[0].depart_at), 'booked before departure');
    for (const j of b.journeys) {
      const fam = d.catalog.fare_families.find(x => x.family_id === j.family_id);
      const want = fam.earlier.length && T.localDate(b.created_at) < fam.effective_from ? fam.earlier[0].version : fam.version;
      assert.equal(j.family_version, want, b.booking_id);
    }
    if (b.cancellation) {
      const fee = b.quote.lines.find(l => l.code === 'agency_fee').amount_minor;
      if (b.cancellation.by === 'carrier') assert.equal(b.cancellation.refund_minor, b.quote.total_minor);
      else assert.ok(b.cancellation.refund_minor + b.cancellation.credit_minor <= b.quote.total_minor - fee, 'the Waylark fee is kept');
    }
  }
});

test('events: only flights of the catalogue on days they fly, and fare families of their carrier', () => {
  const f = fixture(), at = '2027-01-05T09:10:00-08:00';
  assert.equal(codeOf(() => f.event({at, operation: 'waylark.supplier.change', payload: {flight_id: 'ZZ999', date: '2027-02-17', seats_left: 0}})), 'not_found');
  const longHaul = f.data.catalog.schedules.find(s => s.days.length < 7);
  const off = ['2027-02-14', '2027-02-15', '2027-02-16', '2027-02-17', '2027-02-18', '2027-02-19', '2027-02-20'].find(dd => !longHaul.days.includes(new Date(dd + 'T12:00:00Z').getUTCDay()));
  assert.equal(codeOf(() => f.event({at, operation: 'waylark.supplier.change', payload: {flight_id: longHaul.flight_id, date: off, seats_left: 0}})), 'invalid_event');
  assert.equal(codeOf(() => f.event({at, operation: 'waylark.supplier.change', payload: {flight_id: 'BL1456', date: '2027-02-17', family_id: 'KP-light', seats_left: 0}})), 'invalid_event');
});
