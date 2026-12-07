#!/usr/bin/env node
'use strict';
// build-seeds.cjs [--check]: writes the App's seeds from fixtures/airports.sample.json with a fixed seed.
// Real (tools/sample_airports.py, OurAirports, public domain): the 18 airports' names, codes, countries and positions.
// Generated here by documented rules: six fictional carriers, their routes and daily schedules (block times from the
// great-circle distance), fare families and their rules, seats, the fare and tax rules, Waylark's own fee and terms,
// the household with its documents and payment methods, and its 24 months of trips. --check rebuilds in memory and
// fails if a committed seed differs.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const T = require('../src/time.cjs');
const F = require('../src/flights.cjs');
const {hash32, roundHalfUp} = require('../src/domain-utils.cjs');

const ROOT = path.resolve(__dirname, '..');
const SEED = 20261207;
const CLOCK = '2027-01-05T09:00:00-08:00';
const HISTORY_FROM = '2025-01', HISTORY_TO = '2026-12';

function rng(seed) {                       // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const R = rng(SEED);
const pick = list => list[Math.floor(R() * list.length)];
const between = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
const chance = p => R() < p;

// --- carriers, routes and schedules (fictional carriers; airports are real) ----------------------------------------
const CARRIERS = [
  {id: 'BL', name: 'Bayline', kind: 'full', price_bp: 10000, ticket_prefix: '731', hubs: ['SFO', 'LAX', 'SEA']},
  {id: 'CW', name: 'Crestway', kind: 'full', price_bp: 10400, ticket_prefix: '744', hubs: ['ATL', 'JFK', 'MIA']},
  {id: 'PJ', name: 'Prairiejet', kind: 'full', price_bp: 9800, ticket_prefix: '752', hubs: ['ORD', 'DFW', 'DEN']},
  {id: 'CQ', name: 'Coastline', kind: 'low_cost', price_bp: 8800, ticket_prefix: '769', hubs: ['LAS']},
  {id: 'AT', name: 'Atlantis Airways', kind: 'long_haul', price_bp: 10000, ticket_prefix: '781', hubs: ['JFK']},
  {id: 'KP', name: 'Kite Pacific', kind: 'long_haul', price_bp: 10300, ticket_prefix: '796', hubs: ['SFO']}];
const ROUTES = {
  BL: ['SFO-LAX', 'SFO-SEA', 'LAX-SEA', 'SFO-LAS', 'LAX-HNL', 'SFO-HNL', 'SEA-DEN', 'SFO-JFK', 'LAX-JFK', 'SFO-BOS', 'SEA-ORD', 'SFO-ORD'],
  CW: ['ATL-JFK', 'ATL-MIA', 'ATL-ORD', 'ATL-DFW', 'ATL-LAX', 'JFK-MIA', 'JFK-BOS', 'ATL-CUN', 'MIA-CUN', 'JFK-ALB', 'ATL-SFO', 'JFK-SFO'],
  PJ: ['ORD-DFW', 'ORD-DEN', 'DFW-DEN', 'ORD-JFK', 'DFW-LAX', 'DEN-LAS', 'ORD-IAD', 'DEN-SFO', 'DFW-SFO'],
  CQ: ['LAS-LAX', 'LAS-SFO', 'JFK-LAS', 'BOS-MIA', 'LAX-CUN', 'ATL-JFK', 'BOS-LAS'],
  AT: ['JFK-LHR', 'BOS-LHR', 'IAD-CDG', 'JFK-CDG', 'ORD-LHR'],
  KP: ['SFO-NRT', 'LAX-NRT', 'SEA-NRT', 'HNL-NRT']};
const FAMILIES = {
  full: [['basic', 'Basic', 'economy', 10000, [0, 6], {carry_on: true, checked_bags: 0, seat_selection: 'paid', change: 'not_allowed', change_fee_minor: 0, refund: 'none', refund_fee_minor: 0}],
    ['main', 'Main', 'economy', 12500, [2, 9], {carry_on: true, checked_bags: 0, seat_selection: 'free', change: 'free', change_fee_minor: 0, refund: 'credit', refund_fee_minor: 0}],
    ['flex', 'Flex', 'economy', 19000, [1, 9], {carry_on: true, checked_bags: 1, seat_selection: 'free', change: 'free', change_fee_minor: 0, refund: 'full', refund_fee_minor: 0}]],
  low_cost: [['saver', 'Saver', 'economy', 8500, [0, 7], {carry_on: false, checked_bags: 0, seat_selection: 'paid', change: 'fee', change_fee_minor: 7500, refund: 'none', refund_fee_minor: 0}],
    ['bundle', 'Bundle', 'economy', 11500, [2, 9], {carry_on: true, checked_bags: 1, seat_selection: 'free', change: 'fee', change_fee_minor: 4000, refund: 'credit', refund_fee_minor: 0}],
    ['flex', 'Flex', 'economy', 16000, [1, 9], {carry_on: true, checked_bags: 1, seat_selection: 'free', change: 'free', change_fee_minor: 0, refund: 'full', refund_fee_minor: 0}]],
  long_haul: [['light', 'Economy Light', 'economy', 10000, [0, 6], {carry_on: true, checked_bags: 0, seat_selection: 'paid', change: 'fee', change_fee_minor: 20000, refund: 'none', refund_fee_minor: 0}],
    ['classic', 'Economy Classic', 'economy', 13000, [2, 9], {carry_on: true, checked_bags: 1, seat_selection: 'free', change: 'fee', change_fee_minor: 10000, refund: 'fee', refund_fee_minor: 25000}],
    ['business', 'Business', 'business', 34000, [1, 6], {carry_on: true, checked_bags: 2, seat_selection: 'included', change: 'free', change_fee_minor: 0, refund: 'full', refund_fee_minor: 0}]]};

function distanceKm(a, b) {
  const rad = x => x * Math.PI / 180, [la1, lo1] = a.position, [la2, lo2] = b.position;
  const h = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}
// block time from distance: 800 km/h plus 30 minutes, 4% less flying east and 6% more flying west
function blockMinutes(a, b, km) {
  const d = ((b.position[1] - a.position[1] + 540) % 360) - 180, base = km / 800 * 60 + 30;
  return Math.round(base * (d > 0 ? 0.96 : 1.06) / 5) * 5;
}

function schedules(airports) {
  const byCode = new Map(airports.map(a => [a.code, a])), out = [], used = new Set();
  for (const c of CARRIERS) {
    for (const r of ROUTES[c.id]) {
      for (const [o, d] of [r.split('-'), r.split('-').reverse()]) {
        const A = byCode.get(o), B = byCode.get(d), km = distanceKm(A, B), dur = blockMinutes(A, B, km);
        const longHaul = km > 4000 && (A.country !== 'US' || B.country !== 'US'), hubs = c.hubs.includes(o) && c.hubs.includes(d);
        const n = longHaul ? 1 : c.kind === 'low_cost' ? 1 + hash32(c.id + o + d) % 2 : hubs || km < 1200 ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const lo = longHaul ? 10 * 60 : 6 * 60, hi = longHaul ? 22 * 60 : 21 * 60, slot = (hi - lo) / n;
          const minute = lo + Math.floor(slot * k + (hash32(`${c.id}${o}${d}${k}`) % Math.max(1, Math.floor(slot / 5))) * 5);
          let num, attempt = 0;
          do { num = 100 + hash32(`${c.id}|${o}|${d}|${k}|${attempt++}`) % 2900; } while (used.has(c.id + num));
          used.add(c.id + num);
          const days = longHaul && !(c.id === 'KP' && o + d === 'SFONRT') && !(c.id === 'KP' && o + d === 'NRTSFO') ? [0, 1, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6];
          out.push({flight_id: c.id + num, carrier_id: c.id, number: String(num), origin: o, destination: d,
            departs: `${T.pad(Math.floor(minute / 60))}:${T.pad(minute % 60)}`, duration_min: dur, days, distance_km: km,
            aircraft: longHaul ? (hash32(c.id + o) % 2 ? '787-9' : 'A350-900') : km > 3000 ? 'A321neo' : km > 1200 ? '737-800' : 'A220-300'});
        }
      }
    }
  }
  return out.sort((a, b) => a.flight_id.localeCompare(b.flight_id));
}

function catalog(sample) {
  const families = [];
  for (const c of CARRIERS) {
    for (const [key, name, cabin, bp, [min, max], rules] of FAMILIES[c.kind]) {
      const f = {family_id: `${c.id}-${key}`, carrier_id: c.id, name, cabin, price_bp: bp, bucket: {min, max}, version: 1,
        effective_from: '2023-01-01', rules, earlier: []};
      // Coastline raised its Saver change fee on 2026-08-01: bookings before then keep version 1
      if (c.id === 'CQ' && key === 'saver') {
        f.earlier = [{version: 1, effective_from: '2023-01-01', rules: {...rules, change_fee_minor: 5000}}];
        f.version = 2; f.effective_from = '2026-08-01';
      }
      families.push(f);
    }
  }
  return {counting_zone: T.ZONE, source: sample.source, airports: sample.airports,
    carriers: CARRIERS.map(({hubs, kind, ...c}) => ({...c, kind, hubs})), fare_families: families, schedules: schedules(sample.airports),
    pricing: {base_minor: 3500, per_km_minor: 6, long_base_minor: 12000, per_km_long_minor: 5, min_fare_minor: 4900,
      season_bp: [8800, 8800, 10500, 10000, 10000, 12000, 12000, 12000, 9500, 9500, 10000, 11500],
      weekday_bp: [11200, 10000, 9200, 9200, 10000, 11200, 9500],
      lead: [{min_days: 60, bp: 9000}, {min_days: 21, bp: 10000}, {min_days: 7, bp: 11500}, {min_days: 3, bp: 13500}, {min_days: 0, bp: 16000}],
      child_bp: 7500, infant_bp: 1000,
      taxes: {domestic_pct_bp: 750, domestic_per_leg_minor: 1510, international_per_direction_minor: 9500, international_infant_per_direction_minor: 2500}},
    agency: {service_fee: {domestic_minor: 1200, international_minor: 2500}, hold_minutes: 20,
      terms: [{version: 1, effective_from: '2023-01-01', summary: 'The Waylark service fee is not refundable. A booking cancelled within 24 hours of being made, at least 7 days before departure, gets the fare and taxes back even when the fare family allows no refund.'},
        {version: 2, effective_from: '2026-04-01', summary: 'The Waylark service fee is not refundable. A booking cancelled within 24 hours of being made, at least 7 days before departure, from a US airport, gets the fare and taxes back even when the fare family allows no refund.'}]},
    documents: {international_requires_passport: true, passport_valid_months_after_return: 6},
    rules: ['Search finds nonstop flights and one-stop connections on one carrier with 60 minutes to 6 hours between flights. Times are local to each airport.',
      'A fare family sets the bags, seat selection, changes and refunds; each family has a rule version, and a booking keeps the version it was bought under.',
      'Price: each leg\'s fare from its distance, the family, the carrier, the month, the day of the week and how far ahead it is priced, rounded to the dollar; a child pays 75% and an infant on a lap 10% of the adult fare; taxes and carrier fees: 7.5% of a domestic fare plus $15.10 a leg, or $95 a direction abroad ($25 for an infant); the Waylark service fee is $12 a seat at home and $25 abroad, shown on its own line.',
      'A hold keeps the seats and the price for 20 minutes and charges nothing. Booking re-checks the seats, the fare and the fare rules; a fare the airline changed during the hold, or seats it took back, refuse the booking and charge nothing.',
      'A trip that crosses a border needs each traveller\'s passport, valid for at least 6 months after the last arrival. Ages count on the first departure date: adult 12 or over, child 2 to 11, infant under 2.']};
}

const PEOPLE = [
  {person_id: 'person-maya', name: 'Maya Chen', first_name: 'Maya', last_name: 'Chen', role: 'owner', birth_date: '1988-03-14'},
  {person_id: 'person-alex', name: 'Alex Rivera', first_name: 'Alex', last_name: 'Rivera', role: 'partner', birth_date: '1987-11-02'},
  {person_id: 'person-lee', name: 'Lee Chen', first_name: 'Lee', last_name: 'Chen', role: 'parent', birth_date: '1956-07-21'},
  {person_id: 'person-iris', name: 'Iris Chen-Rivera', first_name: 'Iris', last_name: 'Chen-Rivera', role: 'child', birth_date: '2018-09-09'}];
const DOCS = [
  {document_id: 'doc-maya-pp', person_id: 'person-maya', kind: 'passport', country: 'US', number: 'A48210375', expires_on: '2031-05-14'},
  {document_id: 'doc-alex-pp', person_id: 'person-alex', kind: 'passport', country: 'US', number: 'C90155264', expires_on: '2029-08-02'},
  {document_id: 'doc-lee-pp', person_id: 'person-lee', kind: 'passport', country: 'US', number: 'B11734908', expires_on: '2027-04-18'},
  {document_id: 'doc-iris-pp', person_id: 'person-iris', kind: 'passport', country: 'US', number: 'D30657719', expires_on: '2028-06-30'}];
const METHODS = [
  {payment_method_id: 'pm-maya-harbor', person_id: 'person-maya', kind: 'card', brand: 'Harbor', last4: '4417', exp_month: 9, exp_year: 2029, behavior: 'approve', default: true},
  {payment_method_id: 'pm-alex-cobalt', person_id: 'person-alex', kind: 'card', brand: 'Cobalt', last4: '2208', exp_month: 4, exp_year: 2028, behavior: 'approve'},
  {payment_method_id: 'pm-maya-summit', person_id: 'person-maya', kind: 'card', brand: 'Summit', last4: '9035', exp_month: 12, exp_year: 2030, behavior: 'verify', verification_code: '615204'},
  {payment_method_id: 'pm-alex-lumen', person_id: 'person-alex', kind: 'card', brand: 'Lumen', last4: '0004', exp_month: 7, exp_year: 2027, behavior: 'decline'}];

function base(cat, opts = {}) {
  return {account_id: 'waylark-chen-rivera', owner_person_id: 'person-maya', catalog: cat,
    household: {people: opts.people || PEOPLE, documents: opts.documents || DOCS, payment_methods: opts.methods || METHODS},
    holds: [], bookings: [], notices: [], supplier_changes: [], applied_events: [], counters: {}};
}

// --- the household's trips ----------------------------------------------------------------------------------------
const PARTIES = [
  {who: ['person-maya', 'person-alex'], w: 4}, {who: ['person-maya', 'person-alex', 'person-iris'], w: 3},
  {who: ['person-alex'], w: 3}, {who: ['person-maya'], w: 1}, {who: ['person-maya', 'person-lee'], w: 1}];
const DEST = [['LAX', 3], ['SEA', 3], ['LAS', 2], ['JFK', 3], ['BOS', 2], ['ORD', 2], ['DEN', 1], ['HNL', 2], ['ATL', 1], ['NRT', 1], ['LHR', 1], ['CDG', 1], ['CUN', 1]];
const weighted = list => { let x = R() * list.reduce((a, p) => a + (p.w || p[1]), 0); for (const p of list) if ((x -= (p.w || p[1])) < 0) return p; return list[0]; };

function passengersFor(data, who, day, intl) {
  return who.map(id => {
    const p = data.household.people.find(x => x.person_id === id), age = Number(day.slice(0, 4)) - Number(p.birth_date.slice(0, 4)) - (day.slice(5) < p.birth_date.slice(5) ? 1 : 0);
    const d = data.household.documents.find(x => x.person_id === id);
    return {person_id: id, first_name: p.first_name, last_name: p.last_name, birth_date: p.birth_date,
      type: age >= 12 ? 'adult' : age >= 2 ? 'child' : 'infant', document: intl ? {kind: d.kind, country: d.country, number: d.number, expires_on: d.expires_on} : null};
  });
}
function familyFor(data, carrierId, party, longHaul) {
  const fams = F.families(data, carrierId).filter(f => f.cabin === 'economy' || (longHaul && party.who.length === 1 && chance(0.15)));
  const work = party.who.length === 1 && party.who[0] === 'person-alex';
  return work ? fams[Math.min(fams.length - 1, chance(0.6) ? 1 : 2)] : fams[chance(0.45) ? 0 : 1];
}
function journeyOn(data, from, to, day, party, prefer, nonstopFirst) {
  const options = F.itineraries(data, from, to, day).filter(s => !prefer || s[0].carrier_id === prefer);
  if (!options.length) return null;
  options.sort((a, b) => a.length - b.length || Date.parse(a[0].depart_at) - Date.parse(b[0].depart_at));
  const segs = nonstopFirst ? options[0] : options[Math.min(options.length - 1, Math.floor(R() * Math.min(3, options.length)))];
  return {itinerary_id: F.itineraryId(segs), segments: segs, family: familyFor(data, segs[0].carrier_id, party, segs.some(s => s.distance_km > 4000))};
}

function bookHistoric(data, spec) {
  const {createdAt, journeys, party, outcome, payer} = spec;
  const first = journeys[0].segments[0];
  const intl = journeys.some(j => F.international(data, j.segments));
  const pax = passengersFor(data, party.who, T.localDate(first.depart_at, F.airport(data, first.origin).zone), intl);
  const counts = {adults: pax.filter(p => p.type === 'adult').length, children: pax.filter(p => p.type === 'child').length, infants: pax.filter(p => p.type === 'infant').length};
  const js = journeys.map(j => {
    const f = j.family, v = f.earlier.find(e => T.localDate(createdAt) < f.effective_from) ? 1 : f.version;
    return {itinerary_id: j.itinerary_id, family_id: f.family_id, family_version: v, segments: j.segments};
  });
  const quote = F.quote(data, js, counts, createdAt);
  const terms = data.catalog.agency.terms.filter(t => t.effective_from <= T.localDate(createdAt)).reduce((a, b) => (b.version > a.version ? b : a));
  const id = 'WL-tmp-' + (data.bookings.length + 1);
  const prefix = F.carrier(data, first.carrier_id).ticket_prefix;
  const b = {booking_id: id, record_locator: '', origin: 'history', status: 'confirmed', created_at: createdAt, hold_id: null,
    booked_by: party.who.includes('person-maya') ? 'person-maya' : party.who[0], journeys: js,
    passengers: pax.map((p, i) => ({passenger_id: `${id}-P${i + 1}`, ...p, ticket_number: prefix + String(hash32(createdAt + '|' + i) % 1e10).padStart(10, '0')})),
    quote, terms_version: terms.version, payment_method_id: payer,
    charges: [{at: createdAt, amount_minor: quote.total_minor, currency: 'USD', payment_method_id: payer, kind: 'charge'}],
    refunds: [], credits: [], schedule_changes: []};
  const notice = (kind, at) => data.notices.push({notice_id: 'tmp', kind, booking_id: id, person_id: b.booked_by, created_at: at, status: 'sent_before_run'});
  notice('booking_confirmed', createdAt);
  const fareAndTaxes = quote.lines.filter(l => l.code !== 'agency_fee').reduce((a, l) => a + l.amount_minor, 0);
  if (outcome === 'traveller_cancelled' || outcome === 'carrier_cancelled') {
    const lead = Math.max(2, Math.floor((Date.parse(first.depart_at) - Date.parse(createdAt)) / 86400000));
    const at = T.addMinutes(createdAt, 60 * 24 * Math.max(1, Math.floor(lead * (0.2 + R() * 0.5))));
    const byCarrier = outcome === 'carrier_cancelled';
    const rule = js[0].family_id ? F.family(data, js[0].family_id).rules.refund : 'none';
    let refund = 0, credit = 0, how;
    if (byCarrier) { refund = quote.total_minor; how = 'Carrier cancelled the flight: everything back, including the Waylark fee'; }
    else if (rule === 'full') { refund = fareAndTaxes; how = 'Flex fare: fare and taxes back; the Waylark fee is not refundable'; }
    else if (rule === 'credit') { credit = fareAndTaxes; how = 'Fare kept as an airline credit; the Waylark fee is not refundable'; }
    else if (rule === 'fee') { refund = Math.max(0, fareAndTaxes - F.family(data, js[0].family_id).rules.refund_fee_minor); how = 'Refund less the airline\'s fee; the Waylark fee is not refundable'; }
    else { how = 'No refund under this fare family'; }
    b.status = 'cancelled';
    b.cancellation = {at, by: byCarrier ? 'carrier' : 'traveller', refund_minor: refund, credit_minor: credit, rule: how};
    notice(byCarrier ? 'flight_cancelled' : 'booking_cancelled', at);
    if (refund) { const paid = T.addMinutes(at, 60 * 24 * between(4, 9)); b.refunds.push({at: paid, amount_minor: refund, currency: 'USD', to_payment_method_id: payer, reason: b.cancellation.by + '_cancelled'}); notice('refund_posted', paid); }
    if (credit) { b.credits.push({at, amount_minor: credit, currency: 'USD', carrier_id: first.carrier_id, expires_on: T.addDays(T.localDate(at), 365)}); notice('credit_issued', at); }
  } else {
    const open = T.addMinutes(first.depart_at, -24 * 60);
    if (T.before(open, CLOCK)) notice('checkin_open', open);
    if (outcome === 'schedule_change') {
      const leg = js[0].segments[0], at = T.addMinutes(createdAt, 60 * 24 * between(2, 9));
      if (T.before(at, leg.depart_at)) {
        b.schedule_changes.push({at, flight_id: leg.flight_id, date: leg.date, change_minutes: pick([-30, -15, 20, 45, 70]), accepted: true});
        notice('schedule_changed', at);
      }
    }
  }
  data.bookings.push(b);
  return b;
}

// the household's stays never overlap: a new trip must start after the last one ends
const free = (data, from, to) => !data.bookings.some(b => b.status === 'confirmed' &&
  Date.parse(b.journeys[0].segments[0].depart_at) < Date.parse(to) && Date.parse(from) < Date.parse(b.journeys.at(-1).segments.at(-1).arrive_at));

function history(data) {
  for (let m = HISTORY_FROM; m <= HISTORY_TO; m = T.addMonths(m, 1)) {
    const month = Number(m.slice(5, 7)), n = [6, 7, 8, 12].includes(month) ? 2 : between(1, 2);
    for (let k = 0; k < n; k++) {
      for (let tryNo = 0; tryNo < 8; tryNo++) {
        const created = `${m}-${T.pad(between(1, 28))}`, createdAt = T.instantAt(created, `${T.pad(between(7, 22))}:${T.pad(between(0, 59))}`);
        const party = weighted(PARTIES), dest = weighted(DEST)[0];
        const intl = ['NRT', 'LHR', 'CDG', 'CUN'].includes(dest);
        if (intl && party.who.includes('person-lee') && created > '2026-09-01') continue;   // Lee's passport runs out in April 2027
        const lead = intl ? between(25, 90) : between(4, 45);
        const out = T.addDays(created, lead);
        if (out >= '2027-01-05') break;
        const o = journeyOn(data, 'SFO', dest, out, party);
        if (!o) continue;
        const roundTrip = !(party.who.length === 1 && chance(0.35));
        const backDay = T.addDays(out, intl ? between(6, 12) : between(2, 6));
        const r = roundTrip ? journeyOn(data, dest, 'SFO', backDay, party, o.segments[0].carrier_id) : null;
        if (roundTrip && !r) continue;
        const journeys = r ? [o, r] : [o];
        if (!free(data, journeys[0].segments[0].depart_at, journeys.at(-1).segments.at(-1).arrive_at)) continue;
        if (!T.before(journeys.at(-1).segments.at(-1).arrive_at, CLOCK)) continue;
        const x = R(), outcome = x < 0.07 ? 'traveller_cancelled' : x < 0.1 ? 'carrier_cancelled' : x < 0.2 ? 'schedule_change' : 'completed';
        const payer = party.who.includes('person-maya') ? (chance(0.85) ? 'pm-maya-harbor' : 'pm-maya-summit') : 'pm-alex-cobalt';
        bookHistoric(data, {createdAt, journeys, party, outcome, payer});
        break;
      }
    }
  }
}

function current(data) {
  // two trips ahead of the clock, booked before it: New York for two in February, and Tokyo for the family in March
  const plans = [['2026-12-28T19:12:00-08:00', 'JFK', '2027-02-10', '2027-02-14', PARTIES[0], 'BL'],
    ['2026-11-14T10:25:00-08:00', 'NRT', '2027-03-20', '2027-03-30', PARTIES[1], 'KP']];
  for (const [createdAt, dest, outDay, backDay, party, carrierId] of plans) {
    const o = journeyOn(data, 'SFO', dest, outDay, party, carrierId, true), r = journeyOn(data, dest, 'SFO', backDay, party, carrierId, true);
    o.family = F.families(data, carrierId)[1]; r.family = o.family;
    bookHistoric(data, {createdAt, journeys: [o, r], party, outcome: 'upcoming', payer: 'pm-maya-harbor'});
  }
  // and a hold Alex started ten minutes before the clock, for Las Vegas next week, which runs out at 09:10
  const segs = F.itineraries(data, 'SFO', 'LAS', '2027-01-15').filter(s => s.length === 1)[0];
  const j = [{itinerary_id: F.itineraryId(segs), family_id: F.families(data, segs[0].carrier_id)[1].family_id, family_version: 1, segments: segs}];
  const at = '2027-01-05T08:50:00-08:00', pax = {adults: 1, children: 0, infants: 0};
  data.holds.push({hold_id: 'wl-h-00001', created_at: at, expires_at: T.addMinutes(at, 20), status: 'active', journeys: j, passengers: pax,
    quote: F.quote(data, j, pax, at), terms_version: 2});
  data.counters.hold = 1;
}

// ids follow time: bookings numbered by when they were made, notices by when they were sent
function renumber(data) {
  const ids = new Map();
  data.bookings.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  data.bookings.forEach((b, i) => {
    const day = T.localDate(b.created_at), id = 'WL-' + day.slice(2, 4) + day.slice(5, 7) + '-' + String(i + 1).padStart(5, '0');
    ids.set(b.booking_id, id);
    b.booking_id = id;
    const {locator} = require('../src/booking.cjs');
    b.record_locator = locator(id);
    b.passengers.forEach((p, k) => { p.passenger_id = `${id}-P${k + 1}`; });
  });
  data.notices.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.kind.localeCompare(b.kind));
  data.notices.forEach((n, i) => { n.notice_id = `wl-n-${String(i + 1).padStart(5, '0')}`; n.booking_id = ids.get(n.booking_id); });
  data.counters = {...data.counters, booking: data.bookings.length, notice: data.notices.length};
}

function build() {
  const sample = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/airports.sample.json'), 'utf8'));
  const cat = catalog(sample);
  const out = {};
  const def = base(structuredClone(cat));
  history(def);
  current(def);
  renumber(def);
  out['fixtures/minimal.json'] = def;
  // a first-time booker: Maya alone, one card, no trips yet
  out['fixtures/seeds/first-time.json'] = base(structuredClone(cat), {people: PEOPLE.slice(0, 1), documents: DOCS.slice(0, 1), methods: METHODS.slice(0, 1)});
  void roundHalfUp;
  return out;
}

function main() {
  const check = process.argv.includes('--check');
  const built = build();
  let bad = 0;
  for (const [rel, data] of Object.entries(built)) {
    const text = JSON.stringify(data) + '\n', file = path.join(ROOT, rel);
    const size = Buffer.byteLength(text);
    if (size > 1900000) throw Error(rel + ' is ' + size + ' bytes; a seed must fit the 2 MiB request cap.');
    if (check) {
      const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
      if (!same) { bad++; console.error('DIFFERS: ' + rel); }
    } else {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, text);
    }
    const st = {};
    for (const b of data.bookings) st[b.status] = (st[b.status] || 0) + 1;
    console.log(`${rel}: ${size} bytes, sha256 ${crypto.createHash('sha256').update(text).digest('hex').slice(0, 16)}, ` +
      `${data.bookings.length} bookings ${JSON.stringify(st)}, ${data.catalog.schedules.length} flights, ${data.notices.length} notices`);
  }
  if (bad) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = {build, CLOCK};
