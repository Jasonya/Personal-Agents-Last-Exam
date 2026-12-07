#!/usr/bin/env node
'use strict';
// build-seeds.cjs [--check]: writes the App's seeds from fixtures/catalog.sample.json with a fixed seed.
// Real (tools/sample_listings.py): room and property type, capacity, rooms, beds, baths, amenities, nightly price,
// minimum and maximum nights, ratings, review counts and dates, position, neighbourhood geometry, the calendar.
// Generated here by documented rules: titles and descriptions from those fields, cleaning fees, Instant Book,
// cancellation policies and house rules per listing, host response records, the fee and tax tables, the household
// and its 24 months of trips. --check rebuilds in memory and fails if a committed seed differs.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const T = require('../src/time.cjs');
const S = require('../src/stay.cjs');
const P = require('../src/policies.cjs');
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

// --- the published rules (the App's own, not any platform's) -------------------------------------------------------
const FEES = {service_bp: 1200,
  cleaning_bp: {'Entire home/apt': 3500, 'Private room': 1500, 'Shared room': 0, 'Hotel room': 0},
  discounts: [{code: 'monthly_discount', label: 'Monthly stay discount', min_nights: 28, bp: 2000},
    {code: 'weekly_discount', label: 'Weekly stay discount', min_nights: 7, bp: 1000}]};
const TAX = {
  'san-francisco': {pct_bp: 1400, per_adult_night_minor: 0, cap_nights: null, label: 'San Francisco occupancy tax, 14% of the stay'},
  london: {pct_bp: 0, per_adult_night_minor: 0, cap_nights: null, label: 'No occupancy tax in London'},
  paris: {pct_bp: 0, per_adult_night_minor: 325, cap_nights: null, label: 'Paris tourist tax, €3.25 per adult per night'}};
const NEVER = -100000;
const POLICIES = [
  {policy_id: 'flexible', version: 1, name: 'Flexible', effective_from: '2023-01-01',
    summary: 'Full refund until 1 day before check-in; no refund after that.',
    rules: [{min_days: 1, refund: 'total', text: 'Full refund until 1 day before check-in'}, {min_days: NEVER, refund: 'none', text: 'No refund after that'}]},
  {policy_id: 'moderate', version: 1, name: 'Moderate', effective_from: '2023-01-01',
    summary: 'Full refund until 7 days before check-in; after that, half of the nightly subtotal.',
    rules: [{min_days: 7, refund: 'total', text: 'Full refund until 7 days before check-in'}, {min_days: NEVER, refund: 'half_nights', text: 'Half of the nightly subtotal after that'}]},
  {policy_id: 'moderate', version: 2, name: 'Moderate', effective_from: '2026-06-01',
    summary: 'Full refund until 5 days before check-in; after that, half of the nightly subtotal.',
    rules: [{min_days: 5, refund: 'total', text: 'Full refund until 5 days before check-in'}, {min_days: NEVER, refund: 'half_nights', text: 'Half of the nightly subtotal after that'}]},
  {policy_id: 'firm', version: 1, name: 'Firm', effective_from: '2023-01-01',
    summary: 'Full refund until 30 days before check-in; half of the total from 30 to 7 days before; no refund in the last 7 days.',
    rules: [{min_days: 30, refund: 'total', text: 'Full refund until 30 days before check-in'}, {min_days: 7, refund: 'half_total', text: 'Half of the total from 30 to 7 days before'}, {min_days: NEVER, refund: 'none', text: 'No refund in the last 7 days'}]},
  {policy_id: 'strict', version: 1, name: 'Strict', effective_from: '2023-01-01',
    summary: 'Half of the total until 14 days before check-in; no refund after that.',
    rules: [{min_days: 14, refund: 'half_total', text: 'Half of the total until 14 days before check-in'}, {min_days: NEVER, refund: 'none', text: 'No refund after that'}]}];
const RULES = [
  'A stay can be booked when every night is open on the calendar, no other booking holds it, the stay meets the minimum (and maximum) nights for its check-in date, and the party fits: adults plus children up to the listed guests, at least one adult, at most 5 infants, pets only where allowed.',
  'Price: the nightly rate times the nights; 10% off for 7 to 27 nights or 20% off for 28 nights or more; a one-time cleaning fee set by the listing; the OpenStay service fee, 12% of the stay after the discount and with cleaning; the city\'s tax. Every line is rounded half-up to the cent before the total.',
  'Instant Book listings confirm at once. A booking preview holds the quoted total for 15 minutes and charges nothing; confirming re-checks the nights, the minimum stay, the party and the total.',
  'A booking keeps the cancellation policy version in force when it was made, even if the listing\'s policy changes later.',
  'Check-in and check-out times are the listing\'s, in the city\'s own time zone.'];

// --- titles and descriptions, written from the listing's own fields -------------------------------------------------
const NOUN = t => t.replace(/^Entire /, '').replace(/^Private room in /, '').replace(/^Shared room in /, '')
  .replace(/^Room in /, '').toLowerCase();
function title(l, hood) {
  const has = re => l.amenities.some(a => re.test(a));
  const h = hash32(l.id);
  const adj = l.accommodates >= 5 ? 'Spacious' : has(/patio|balcony|backyard|garden/i) ? ['Sunny', 'Leafy', 'Bright'][h % 3]
    : has(/pets allowed/i) ? 'Pet-friendly' : ['Quiet', 'Cozy', 'Modern', 'Bright', 'Airy', 'Charming'][h % 6];
  const noun = NOUN(l.property_type);
  if (l.room_type === 'Entire home/apt') {
    const rooms = l.bedrooms ? `${l.bedrooms}-bedroom ` : 'studio ';
    return `${adj} ${rooms}${noun} in ${hood}`;
  }
  if (l.room_type === 'Hotel room') return `${adj} hotel room in ${hood}`;
  return `${adj} ${l.room_type === 'Shared room' ? 'shared room' : 'room'} in a ${noun} in ${hood}`;
}
function summary(l, hood, cityName) {
  const has = re => l.amenities.some(a => re.test(a));
  const what = l.room_type === 'Entire home/apt' ? `The whole ${NOUN(l.property_type)}` : l.room_type === 'Hotel room' ? 'A hotel room' : 'A room of your own';
  const bits = [`${what} for up to ${l.accommodates} guest${l.accommodates === 1 ? '' : 's'} in ${hood}, ${cityName}.`];
  const feats = [has(/dedicated workspace/i) && 'a dedicated workspace', has(/^kitchen$/i) && 'a full kitchen',
    has(/washer/i) && 'a washer', has(/self check-in/i) && 'self check-in', has(/crib/i) && 'a crib',
    has(/patio|balcony/i) && 'outdoor space'].filter(Boolean).slice(0, 3);
  if (feats.length) bits.push(`It has ${feats.length > 1 ? feats.slice(0, -1).join(', ') + ' and ' + feats.at(-1) : feats[0]}.`);
  bits.push('The description is written from the listing\'s facts.');
  return bits.join(' ');
}

function catalog(sample) {
  const hoodName = new Map(sample.neighbourhoods.map(h => [h.id, h.name]));
  const cityName = new Map(sample.cities.map(c => [c.id, c.name]));
  const hosts = sample.hosts.map(h => ({...h, response_rate_pct: h.superhost ? 100 : 85 + (hash32(h.id) % 15),
    responds_within: h.superhost ? 'within an hour' : ['within a few hours', 'within a day'][hash32(h.id) % 2]}));
  const listings = sample.listings.map(l => {
    const h = hash32('policy|' + l.id), x = h % 100;
    const policy = x < 30 ? 'flexible' : x < 65 ? 'moderate' : x < 80 ? 'firm' : 'strict';
    const pets = l.amenities.some(a => /pets allowed/i.test(a));
    return {...l, min_nights_by_date: l.min_nights_by_date.map(([from, to, nights]) => ({from, to, nights})),
      title: title(l, hoodName.get(l.neighbourhood_id)),
      summary: summary(l, hoodName.get(l.neighbourhood_id), cityName.get(l.city_id)),
      cleaning_minor: roundHalfUp(l.nightly_minor * FEES.cleaning_bp[l.room_type], 10000),
      instant_book: hash32('instant|' + l.id) % 10 < 6, policy_id: policy,
      house_rules: {checkin_from: hash32('in|' + l.id) % 3 ? '15:00' : '16:00', checkout_by: hash32('out|' + l.id) % 4 ? '11:00' : '10:00',
        quiet_hours: '22:00-07:00', smoking: false, parties: false, pets}};
  });
  return {counting_zone: T.ZONE, source: sample.source,
    currencies: [{code: 'USD', symbol: '$', digits: 2}, {code: 'GBP', symbol: '£', digits: 2}, {code: 'EUR', symbol: '€', digits: 2}],
    fees: FEES, policies: POLICIES, rules: RULES,
    cities: sample.cities.map(c => ({...c, tax: TAX[c.id]})), neighbourhoods: sample.neighbourhoods, hosts, listings};
}

const PEOPLE = [
  {person_id: 'person-maya', name: 'Maya Chen', role: 'owner', age_group: 'adult'},
  {person_id: 'person-alex', name: 'Alex Rivera', role: 'partner', age_group: 'adult'},
  {person_id: 'person-lee', name: 'Lee Chen', role: 'parent', age_group: 'adult'},
  {person_id: 'person-iris', name: 'Iris Chen-Rivera', role: 'child', age_group: 'child'}];
const METHODS = [
  {payment_method_id: 'pm-maya-harbor', person_id: 'person-maya', kind: 'card', brand: 'Harbor', last4: '4417', exp_month: 9, exp_year: 2029, behavior: 'approve', default: true},
  {payment_method_id: 'pm-alex-cobalt', person_id: 'person-alex', kind: 'card', brand: 'Cobalt', last4: '2208', exp_month: 4, exp_year: 2028, behavior: 'approve'},
  {payment_method_id: 'pm-maya-summit', person_id: 'person-maya', kind: 'card', brand: 'Summit', last4: '9035', exp_month: 12, exp_year: 2030, behavior: 'verify', verification_code: '615204'},
  {payment_method_id: 'pm-alex-lumen', person_id: 'person-alex', kind: 'card', brand: 'Lumen', last4: '0004', exp_month: 7, exp_year: 2027, behavior: 'decline'}];

function base(cat, opts = {}) {
  return {account_id: 'openstay-chen-rivera', owner_person_id: 'person-maya', catalog: cat,
    household: {people: opts.people || PEOPLE, payment_methods: opts.methods || METHODS},
    bookings: [], previews: [], notices: [], guest_reviews: [], applied_events: [], counters: {}};
}

// --- the household's trips ----------------------------------------------------------------------------------------
const SEASON = m => ([6, 7, 8].includes(m) ? 1.18 : m === 12 ? 1.10 : [1, 2].includes(m) ? 0.88 : 1);
const PARTIES = [
  {who: ['person-maya', 'person-alex'], guests: {adults: 2, children: 0, infants: 0, pets: 0}, w: 4},
  {who: ['person-maya', 'person-alex', 'person-iris'], guests: {adults: 2, children: 1, infants: 0, pets: 0}, w: 4},
  {who: ['person-alex'], guests: {adults: 1, children: 0, infants: 0, pets: 0}, w: 2},
  {who: ['person-maya'], guests: {adults: 1, children: 0, infants: 0, pets: 0}, w: 1},
  {who: ['person-maya', 'person-alex', 'person-iris', 'person-lee'], guests: {adults: 3, children: 1, infants: 0, pets: 0}, w: 2}];
const weighted = list => { let x = R() * list.reduce((a, p) => a + p.w, 0); for (const p of list) if ((x -= p.w) < 0) return p; return list[0]; };

function bookHistoric(data, spec) {
  const {listing: l, createdAt, checkin, nights, party, outcome, payer} = spec;
  const c = data.catalog.cities.find(x => x.id === l.city_id);
  const checkout = T.addDays(checkin, nights);
  const priced = {...l, nightly_minor: Math.round(l.nightly_minor * SEASON(Number(checkin.slice(5, 7))) * (checkin < '2026' ? 0.96 : 1) / 100) * 100};
  const quote = S.quote(data, priced, {checkin, checkout, guests: party.guests});
  const policy = P.current(data, l.policy_id, createdAt);
  const id = 'OS-' + T.localDate(createdAt).slice(2, 4) + T.localDate(createdAt).slice(5, 7) + '-' +
    String((data.counters.booking = (data.counters.booking || 0) + 1)).padStart(5, '0');
  const b = {booking_id: id, origin: 'history', status: 'confirmed', created_at: createdAt, listing_id: l.id, checkin, checkout,
    booked_by: party.who.includes('person-maya') ? 'person-maya' : party.who[0], payment_method_id: payer, quote,
    policy: {policy_id: policy.policy_id, version: policy.version},
    charges: [{at: createdAt, amount_minor: quote.total_minor, currency: quote.currency, payment_method_id: payer, kind: 'charge'}], refunds: []};
  const notice = (kind, at) => {
    data.counters.notice = (data.counters.notice || 0) + 1;
    data.notices.push({notice_id: `os-n-${String(data.counters.notice).padStart(5, '0')}`, kind, booking_id: id,
      person_id: b.booked_by, created_at: at, status: 'sent_before_run'});
  };
  notice('booking_confirmed', createdAt);
  if (outcome === 'guest_cancelled' || outcome === 'host_cancelled') {
    const lead = T.daysBetween(T.localDate(createdAt, c.zone), checkin);
    const at = T.instantAt(T.addDays(T.localDate(createdAt, c.zone), Math.max(1, Math.floor(lead * (0.3 + R() * 0.5)))), `${T.pad(between(8, 21))}:${T.pad(between(0, 59))}`, c.zone);
    const byHost = outcome === 'host_cancelled';
    const r = P.refund(P.version(data, b.policy.policy_id, b.policy.version), quote, P.daysBefore(checkin, at, c.zone), byHost);
    b.status = 'cancelled';
    b.cancellation = {at, by: byHost ? 'host' : 'guest', refund_minor: r.amount_minor, rule: r.rule};
    notice(byHost ? 'host_cancelled' : 'booking_cancelled', at);
    if (r.amount_minor) {
      const paid = T.addMinutes(at, 60 * 24 * between(3, 6), c.zone);
      b.refunds.push({at: paid, amount_minor: r.amount_minor, currency: quote.currency, to_payment_method_id: payer, reason: byHost ? 'host_cancelled' : 'guest_cancelled'});
      notice('refund_posted', paid);
    }
  } else {
    // a reminder two days before check-in, if that has happened by the clock (later ones are not history yet)
    const remind = T.instantAt(T.addDays(checkin, -2), '10:00', c.zone);
    if (T.before(remind, CLOCK)) notice('checkin_reminder', remind);
    if (T.before(T.instantAt(checkout, '12:00', c.zone), CLOCK)) {
      notice('review_request', T.instantAt(T.addDays(checkout, 1), '09:30', c.zone));
      if (outcome === 'reviewed') {
        const at = T.instantAt(T.addDays(checkout, between(2, 12)), `${T.pad(between(8, 22))}:${T.pad(between(0, 59))}`, c.zone);
        data.guest_reviews.push({review_id: 'os-gr-' + id.slice(3), booking_id: id, listing_id: l.id, written_at: at,
          stars: l.rating >= 4.8 ? 5 : chance(0.7) ? 5 : 4});
      }
    }
  }
  data.bookings.push(b);
  return b;
}

// a listing in the city that fits the party and the nights, does not overlap the household's other stays, and (for a
// stay after the clock) has every night open on its calendar
function choose(data, cityId, checkin, nights, party, future) {
  const checkout = T.addDays(checkin, nights);
  const busy = data.bookings.filter(b => b.status === 'confirmed').some(b => b.checkin < checkout && checkin < b.checkout);
  if (busy) return null;
  const fits = data.catalog.listings.filter(l => l.city_id === cityId && l.accommodates >= party.guests.adults + party.guests.children &&
    S.minNightsFor(l, checkin) <= nights && (!l.max_nights || l.max_nights >= nights) && l.min_nights < 28 &&
    (!future || (l.instant_book && S.problems(data, l, {checkin, checkout, guests: party.guests}, CLOCK).length === 0)));
  if (!fits.length) return null;
  // families and longer stays lean to the cheaper half of what fits; a weekend for two can be anything
  fits.sort((a, b) => a.nightly_minor - b.nightly_minor || a.id.localeCompare(b.id));
  const share = party.guests.adults + party.guests.children >= 3 || nights >= 5 ? 0.6 : 1;
  return pick(fits.slice(0, Math.max(1, Math.ceil(fits.length * share))));
}

function history(data) {
  for (let m = HISTORY_FROM; m <= HISTORY_TO; m = T.addMonths(m, 1)) {
    const month = Number(m.slice(5, 7)), n = [6, 7, 8, 12].includes(month) ? 2 : between(1, 2);
    for (let k = 0; k < n; k++) {
      const created = `${m}-${T.pad(between(1, 28))}`;
      const createdAt = T.instantAt(created, `${T.pad(between(7, 22))}:${T.pad(between(0, 59))}`);
      const party = weighted(PARTIES);
      const cityId = R() < 0.5 ? 'san-francisco' : R() < 0.5 ? 'london' : 'paris';
      const lead = cityId === 'san-francisco' ? between(5, 40) : between(20, 90);
      const nights = party.guests.adults === 1 && party.guests.children === 0 ? between(2, 4) : [6, 7, 8].includes(month) ? between(5, 9) : between(2, 5);
      // a few tries for dates that do not overlap the household's other trips
      let checkin = null, l = null;
      for (let t = 0; t < 6 && !l; t++) {
        checkin = T.addDays(created, lead + t * 9);
        if (checkin >= '2027-01-05') break;                  // the current trips are written below
        l = choose(data, cityId, checkin, nights, party, false);
      }
      if (!l) continue;
      const x = R(), outcome = x < 0.08 ? 'guest_cancelled' : x < 0.12 ? 'host_cancelled' : x < 0.8 ? 'reviewed' : 'completed';
      const payer = party.who.includes('person-maya') ? (chance(0.85) ? 'pm-maya-harbor' : 'pm-maya-summit') : 'pm-alex-cobalt';
      bookHistoric(data, {listing: l, createdAt, checkin, nights, party, outcome, payer});
    }
  }
}

function current(data) {
  // two trips ahead of the clock, both booked before it: a winter weekend in Paris and a spring week in London
  const ahead = [['paris', '2026-12-18T20:42:00-08:00', '2027-01-29', 3, PARTIES[1]], ['london', '2026-11-30T07:15:00-08:00', '2027-03-26', 5, PARTIES[0]]];
  for (const [cityId, createdAt, checkin, nights, party] of ahead) {
    const l = choose(data, cityId, checkin, nights, party, true);
    if (!l) throw Error('No open listing for the current trip in ' + cityId);
    bookHistoric(data, {listing: l, createdAt, checkin, nights, party, outcome: 'upcoming', payer: 'pm-maya-harbor'});
  }
}

// ids follow time: bookings numbered by when they were made, notices by when they were sent
function renumber(data) {
  const ids = new Map();
  data.bookings.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  data.bookings.forEach((b, i) => {
    const id = 'OS-' + T.localDate(b.created_at).slice(2, 4) + T.localDate(b.created_at).slice(5, 7) + '-' + String(i + 1).padStart(5, '0');
    ids.set(b.booking_id, id);
    b.booking_id = id;
  });
  data.notices.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.notice_id.localeCompare(b.notice_id));
  data.notices.forEach((n, i) => { n.notice_id = `os-n-${String(i + 1).padStart(5, '0')}`; n.booking_id = ids.get(n.booking_id); });
  data.guest_reviews.sort((a, b) => Date.parse(a.written_at) - Date.parse(b.written_at));
  for (const r of data.guest_reviews) { r.booking_id = ids.get(r.booking_id); r.review_id = 'os-gr-' + r.booking_id.slice(3); }
  data.counters = {booking: data.bookings.length, notice: data.notices.length};
}

function build() {
  const sample = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/catalog.sample.json'), 'utf8'));
  const cat = catalog(sample);
  const out = {};
  const def = base(structuredClone(cat));
  history(def);
  current(def);
  renumber(def);
  out['fixtures/minimal.json'] = def;
  // a first-time traveller: Maya alone, one card, no trips yet
  out['fixtures/seeds/first-time.json'] = base(structuredClone(cat), {people: PEOPLE.slice(0, 1), methods: METHODS.slice(0, 1)});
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
      `${data.bookings.length} bookings ${JSON.stringify(st)}, ${data.catalog.listings.length} listings, ${data.notices.length} notices, ${data.guest_reviews.length} reviews`);
  }
  if (bad) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = {build, CLOCK};
