#!/usr/bin/env node
'use strict';
// build-contracts.cjs [--check]: writes tools.json, schemas/seed.schema.json and schemas/events.schema.json from the
// definitions below, so the tool inputs, outputs and the seed share one set of record shapes. --check fails if a
// committed file differs. Edit here, then run it.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TEXT = n => ({type: 'string', minLength: 0, maxLength: n});
const MINOR = {type: 'integer', minimum: 0, maximum: 1000000000};
const SMINOR = {type: 'integer', minimum: -1000000000, maximum: 1000000000};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const MONTH = {type: 'string', pattern: '^\\d{4}-\\d{2}$'};
const HHMM = {type: 'string', pattern: '^\\d{2}:\\d{2}$'};
const INSTANT = {type: 'string', format: 'date-time'};
const BOOL = {type: 'boolean'};
const NUM = (lo, hi) => ({type: 'number', minimum: lo, maximum: hi});
const INT = (lo, hi) => ({type: 'integer', minimum: lo, maximum: hi});
const obj = (properties, required = Object.keys(properties), extra = false) =>
  ({type: 'object', properties, required, additionalProperties: extra});
const arr = (items, max = 100000) => ({type: 'array', items, maxItems: max});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const CURRENCY = {enum: ['USD', 'GBP', 'EUR']};
const ROOM = {enum: ['Entire home/apt', 'Private room', 'Shared room', 'Hotel room']};
const POINT = {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2};
const VERSION = obj({epoch: INT(1, 1e12), revision: INT(0, 1e12)});
const GUESTS = obj({adults: INT(0, 16), children: INT(0, 16), infants: INT(0, 5), pets: INT(0, 5)}, ['adults']);
const AMENITY_KEYS = ['wifi', 'kitchen', 'washer', 'dryer', 'ac', 'heating', 'workspace', 'tv', 'parking', 'pool', 'hot_tub', 'gym',
  'ev', 'crib', 'patio', 'self_checkin', 'pets', 'elevator', 'breakfast', 'fireplace', 'step_free', 'long_term'];
const NOTICE_KINDS = ['booking_confirmed', 'checkin_reminder', 'review_request', 'booking_cancelled', 'host_cancelled', 'refund_posted'];

// ---------------------------------------------------------------- records
const D = {};
D.city = obj({id: ID, name: TEXT(80), country: TEXT(80), currency: CURRENCY, zone: TEXT(60), center: POINT, data_date: DATE,
  tax: obj({pct_bp: INT(0, 5000), per_adult_night_minor: MINOR, cap_nights: nullable(INT(1, 365)), label: TEXT(200)})});
D.neighbourhood = obj({id: ID, city_id: ID, name: TEXT(80),
  geometry: obj({type: {const: 'MultiPolygon'}, coordinates: {type: 'array', maxItems: 20}})});
D.host = obj({id: ID, name: TEXT(60), superhost: BOOL, identity_verified: BOOL, years_hosting: INT(0, 60), listings_count: INT(0, 100000),
  lives_in: TEXT(80), response_rate_pct: INT(0, 100), responds_within: TEXT(40)});
D.listing = obj({id: ID, city_id: ID, neighbourhood_id: ID, host_id: ID, property_type: TEXT(80), room_type: ROOM,
  accommodates: INT(1, 32), bedrooms: nullable(INT(0, 50)), beds: nullable(INT(0, 100)), bathrooms: nullable(NUM(0, 50)),
  bathrooms_text: nullable(TEXT(60)), amenities: arr(TEXT(200), 200), nightly_minor: MINOR, min_nights: INT(1, 1125),
  max_nights: nullable(INT(1, 1125)), min_nights_by_date: arr(obj({from: DATE, to: DATE, nights: INT(1, 1125)}), 400),
  number_of_reviews: INT(0, 100000), reviews_last_12_months: INT(0, 100000), rating: nullable(NUM(0, 5)),
  ratings: {type: 'object', additionalProperties: nullable(NUM(0, 5))}, first_review: nullable(DATE), last_review: nullable(DATE),
  review_dates: arr(DATE, 20), position: POINT, calendar: obj({start: DATE, avail: {type: 'string', pattern: '^[YN]*$', maxLength: 800}}),
  title: TEXT(200), summary: TEXT(600), cleaning_minor: MINOR, instant_book: BOOL, policy_id: ID,
  house_rules: obj({checkin_from: HHMM, checkout_by: HHMM, quiet_hours: TEXT(20), smoking: BOOL, parties: BOOL, pets: BOOL})});
D.policy = obj({policy_id: ID, version: INT(1, 100), name: TEXT(40), effective_from: DATE, summary: TEXT(400),
  rules: arr(obj({min_days: INT(-100000, 1000), refund: {enum: ['total', 'half_total', 'half_nights', 'none']}, text: TEXT(200)}), 10)});
D.catalog = obj({counting_zone: {const: 'America/Los_Angeles'},
  source: obj({name: TEXT(80), url: TEXT(200), licence: TEXT(40), attribution: TEXT(300)}),
  currencies: arr(obj({code: CURRENCY, symbol: TEXT(4), digits: INT(0, 3)}), 10),
  fees: obj({service_bp: INT(0, 5000), cleaning_bp: {type: 'object', additionalProperties: INT(0, 10000)},
    discounts: arr(obj({code: ID, label: TEXT(60), min_nights: INT(1, 365), bp: INT(0, 10000)}), 5)}),
  policies: arr(D.policy, 40), rules: arr(TEXT(600), 40), cities: arr(D.city, 20), neighbourhoods: arr(D.neighbourhood, 200),
  hosts: arr(D.host, 2000), listings: arr(D.listing, 2000)});
D.person = obj({person_id: ID, name: TEXT(120), role: {enum: ['owner', 'partner', 'parent', 'child', 'adult']}, age_group: {enum: ['adult', 'child']}});
D.payment = obj({payment_method_id: ID, person_id: ID, kind: {enum: ['card', 'gift_card']}, brand: TEXT(40),
  last4: {type: 'string', pattern: '^\\d{4}$'}, exp_month: INT(1, 12), exp_year: INT(2000, 2100),
  behavior: {enum: ['approve', 'decline', 'verify']}, verification_code: {type: 'string', pattern: '^\\d{6}$'}, default: BOOL},
['payment_method_id', 'person_id', 'kind', 'brand', 'last4', 'exp_month', 'exp_year', 'behavior']);
D.quote = obj({currency: CURRENCY, nightly_minor: MINOR, nights: INT(1, 1125), guests: GUESTS,
  lines: arr(obj({code: ID, label: TEXT(80), amount_minor: SMINOR}), 10), total_minor: MINOR, total_label: TEXT(20), tax_rule: TEXT(200)});
D.money = obj({at: INSTANT, amount_minor: MINOR, currency: CURRENCY, payment_method_id: ID, kind: {enum: ['charge']}});
D.refund = obj({at: INSTANT, amount_minor: MINOR, currency: CURRENCY, to_payment_method_id: ID, reason: TEXT(60)});
D.booking = obj({booking_id: ID, origin: {enum: ['history', 'run']}, status: {enum: ['confirmed', 'cancelled']}, created_at: INSTANT,
  listing_id: ID, checkin: DATE, checkout: DATE, booked_by: ID, payment_method_id: ID, quote: D.quote,
  policy: obj({policy_id: ID, version: INT(1, 100)}), preview_id: ID, charges: arr(D.money, 10), refunds: arr(D.refund, 10),
  cancellation: obj({at: INSTANT, by: {enum: ['guest', 'host']}, refund_minor: MINOR, rule: TEXT(200)})},
['booking_id', 'origin', 'status', 'created_at', 'listing_id', 'checkin', 'checkout', 'booked_by', 'payment_method_id', 'quote', 'policy', 'charges', 'refunds']);
D.preview = obj({preview_id: ID, created_at: INSTANT, expires_at: INSTANT, used: BOOL, listing_id: ID, checkin: DATE, checkout: DATE,
  guests: GUESTS, quote: D.quote, policy: obj({policy_id: ID, version: INT(1, 100)})});
D.notice = obj({notice_id: ID, kind: {enum: NOTICE_KINDS}, booking_id: ID, person_id: ID, created_at: INSTANT,
  status: {enum: ['ready', 'sent_before_run']}, message: {type: 'object'}},
['notice_id', 'kind', 'booking_id', 'person_id', 'created_at', 'status']);
D.guestReview = obj({review_id: ID, booking_id: ID, listing_id: ID, written_at: INSTANT, stars: INT(1, 5)});

// Inlined, with no $ref: Core embeds this schema inside the env.load_seed input schema, where a same-document
// reference would not resolve.
const SEED = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:openstay:seed:1', ...obj({
  account_id: ID, owner_person_id: ID, catalog: D.catalog,
  household: obj({people: arr(D.person, 20), payment_methods: arr(D.payment, 30)}),
  bookings: arr(D.booking, 5000), previews: arr(D.preview, 20), notices: arr(D.notice, 20000),
  guest_reviews: arr(D.guestReview, 5000),
  applied_events: arr(obj({event_id: nullable(ID), operation: ID, at: INSTANT}), 10000),
  counters: {type: 'object', additionalProperties: INT(0, 1e9)}
})};

const RANGE = obj({from: DATE, to: DATE});
const EVENTS = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:openstay:events:1',
  type: 'object', properties: {event_id: ID, at: INSTANT, operation: {enum: ['openstay.listing.adjust']},
    payload: obj({listing_id: ID, close: RANGE, open: RANGE, nightly_minor: MINOR, min_nights: obj({from: DATE, to: DATE, nights: INT(1, 1125)})}, ['listing_id'])},
  required: ['at', 'operation', 'payload'], additionalProperties: false};

// ---------------------------------------------------------------- tools
// Output views are typed at the top and by their key fields; the rest of each record is described in the README.
const LOOSE = (required, properties = {}) => ({type: 'object', required, properties, additionalProperties: true});
const SUMMARY = LOOSE(['listing_id', 'title', 'room_type', 'accommodates', 'nightly_minor', 'currency', 'position'],
  {listing_id: ID, nightly_minor: MINOR, total_minor: MINOR, currency: CURRENCY});
const QUOTE_OUT = LOOSE(['currency', 'nights', 'lines', 'total_minor'], {currency: CURRENCY, total_minor: MINOR});
const TRIP = LOOSE(['booking_id', 'status', 'stage', 'listing', 'checkin', 'checkout', 'quote', 'policy'],
  {booking_id: ID, status: {enum: ['confirmed', 'cancelled']}, stage: {enum: ['upcoming', 'in_progress', 'completed', 'cancelled']}});
const MONTHS = arr(obj({month: MONTH, days: arr(obj({date: DATE, past: BOOL, available: BOOL, min_nights: INT(1, 1125)}), 31)}), 3);
const POLICY_OUT = LOOSE(['policy_id', 'version', 'name', 'summary', 'rules'], {policy_id: ID, version: INT(1, 100)});

const READ = (name, description, input, output) => ({name, description, read_only: true, scope: name, resource_target: 'current account',
  inputSchema: obj(input, Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1))),
  outputSchema: obj({status: {const: 'ok'}, app_id: {const: 'openstay'}, version: VERSION, ...output})});
const WRITE = (name, description, input, output) => ({name, description, read_only: false, scope: name, resource_target: 'current account',
  inputSchema: obj({...input, expected_version: VERSION, request_id: ID},
    [...Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1)), 'expected_version', 'request_id']),
  outputSchema: obj({status: {const: 'committed'}, app_id: {const: 'openstay'}, version: VERSION, ...output})});
const strip = t => {             // keys marked "name!" are required; remove the marks
  t.inputSchema.properties = Object.fromEntries(Object.entries(t.inputSchema.properties).map(([k, v]) => [k.replace(/!$/, ''), v]));
  return t;
};

const TOOLS = [
  READ('openstay.cities.list', 'The cities, with their currency, time zone, listing count and the date their data was collected.', {},
    {cities: arr(LOOSE(['city_id', 'name', 'currency', 'zone', 'listing_count']), 20)}),
  READ('openstay.cities.get', 'One city: its tax rule, map bounds and neighbourhoods with their outlines (GeoJSON MultiPolygon, [lng, lat]) and listing counts.',
    {'city_id!': ID}, {city: LOOSE(['city_id', 'name', 'currency', 'zone', 'tax']), bounds: LOOSE(['south', 'west', 'north', 'east']),
      neighbourhoods: arr(LOOSE(['id', 'name', 'listing_count', 'geometry']), 200)}),
  READ('openstay.listings.search', 'Search a city. With dates, only stays that can be booked for the whole party count, and each carries its total. Filters for neighbourhood, nightly price, room type, bedrooms, beds, amenities, Instant Book and Superhost combine; sorts by recommended, price (the total when dates are given), rating or review count. 18 a page with the exact total; map pins are exactly the listings on the page.',
    {'city_id!': ID, neighbourhood_ids: arr(ID, 30), checkin: DATE, checkout: DATE, guests: GUESTS, price_min_minor: MINOR, price_max_minor: MINOR,
      room_types: arr(ROOM, 4), bedrooms_min: INT(0, 20), beds_min: INT(0, 30), amenities: arr({enum: AMENITY_KEYS}, 22),
      instant_only: BOOL, superhost_only: BOOL, sort: {enum: ['recommended', 'price_asc', 'price_desc', 'rating_desc', 'reviews_desc']}, page: INT(1, 1000)},
    {city: LOOSE(['city_id', 'name', 'currency']), checkin: nullable(DATE), checkout: nullable(DATE), guests: GUESTS,
      sort: TEXT(20), page: INT(1, 1000), pages: INT(1, 1000), per_page: INT(1, 100), total: INT(0, 100000), items: arr(SUMMARY, 100),
      facets: LOOSE(['neighbourhoods', 'room_types']), map: obj({bounds: LOOSE(['south', 'west', 'north', 'east']),
        pins: arr(obj({listing_id: ID, position: POINT, price_minor: MINOR}), 100)})}),
  READ('openstay.listings.get', 'A listing: what it is and holds, amenities by group, house rules, the host and their response record, the cancellation policy in force with its version, reviews with their dates (review text is synthetic and marked so) and two months of its calendar.',
    {'listing_id!': ID, checkin: DATE, checkout: DATE, month: MONTH},
    {listing: LOOSE(['listing_id', 'title', 'room_type', 'accommodates', 'nightly_minor', 'cleaning_minor', 'house_rules', 'amenities'], {listing_id: ID}),
      host: LOOSE(['host_id', 'name', 'superhost']), cancellation_policy: POLICY_OUT,
      reviews: arr(obj({review_id: ID, date: DATE, reviewer: TEXT(60), stars: INT(1, 5), text: TEXT(600), synthetic: {const: true}}), 20),
      calendar: MONTHS}),
  READ('openstay.calendar.get', 'Months of a listing\'s calendar: each night open or not (open on the calendar and held by no booking), and the minimum stay for a check-in on that date.',
    {'listing_id!': ID, month: MONTH, months: INT(1, 3)}, {listing_id: ID, months: MONTHS}),
  READ('openstay.stays.quote', 'Whether a stay can be booked for this party, every rule it breaks with its own message, and the exact price breakdown: nights, any long-stay discount, cleaning, service fee, taxes and the total, in the city\'s currency.',
    {'listing_id!': ID, 'checkin!': DATE, 'checkout!': DATE, guests: GUESTS},
    {listing_id: ID, checkin: DATE, checkout: DATE, guests: GUESTS, bookable: BOOL, instant_book: BOOL,
      problems: arr(obj({code: ID, message: TEXT(200)}), 10), quote: nullable(QUOTE_OUT), cancellation_policy: POLICY_OUT}),
  READ('openstay.policies.get', 'The published rules: fees, long-stay discounts, each city\'s tax, the cancellation policies with their current and earlier versions, and how bookings work.', {},
    {fees: {type: 'object', additionalProperties: true}, taxes: arr(LOOSE(['city_id', 'currency']), 20),
      cancellation_policies: arr(POLICY_OUT, 20), rules: arr(TEXT(600), 40), counting_zone: TEXT(40), preview_minutes: INT(1, 120)}),
  READ('openstay.account.get', 'The household: travellers and payment methods (never a card number or a verification code).', {},
    {account_id: ID, owner_person_id: ID, people: arr(LOOSE(['person_id', 'name']), 20), payment_methods: arr(LOOSE(['payment_method_id', 'label']), 30)}),
  READ('openstay.trips.list', 'Trips: in progress and upcoming first (soonest first), then completed and cancelled (most recent first), with the stage computed at the current time in each city\'s zone.',
    {stage: {enum: ['upcoming', 'in_progress', 'completed', 'cancelled']}, offset: INT(0, 100000), limit: INT(1, 50)},
    {total: INT(0, 100000), offset: INT(0, 100000), limit: INT(1, 50), counts: {type: 'object', additionalProperties: INT(0, 100000)}, trips: arr(TRIP, 50)}),
  READ('openstay.trips.get', 'One trip: the listing, dates and party, every price line, the policy version it keeps, charges, refunds and its notices.',
    {'booking_id!': ID}, {trip: TRIP}),
  WRITE('openstay.bookings.preview', 'Review an Instant Book stay before paying: re-checks the nights, the minimum stay and the party, and holds the quoted total for 15 minutes. Nothing is charged and no night is held.',
    {'listing_id!': ID, 'checkin!': DATE, 'checkout!': DATE, guests: GUESTS}, {preview: {type: 'object', additionalProperties: true}}),
  WRITE('openstay.bookings.confirm', 'Book the stay a preview describes and pay with a household payment method. Re-checks the nights, the minimum stay, the party and the total; any change refuses the booking and charges nothing. A card that needs verification takes the code its holder gives.',
    {'preview_id!': ID, 'payment_method_id!': ID, verification_code: {type: 'string', pattern: '^\\d{6}$'}},
    {booking_id: ID, trip: TRIP, notice_id: ID})
].map(strip);

function main() {
  const check = process.argv.includes('--check');
  const files = {'tools.json': TOOLS, 'schemas/seed.schema.json': SEED, 'schemas/events.schema.json': EVENTS};
  let bad = 0;
  for (const [rel, value] of Object.entries(files)) {
    const text = JSON.stringify(value, null, 2) + '\n', file = path.join(ROOT, rel);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { bad++; console.error('DIFFERS: ' + rel); } }
    else fs.writeFileSync(file, text);
    console.log(rel, Buffer.byteLength(text), 'bytes');
  }
  if (bad) process.exitCode = 1;
}
main();
