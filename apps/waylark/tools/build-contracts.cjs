#!/usr/bin/env node
'use strict';
// build-contracts.cjs [--check]: writes tools.json, schemas/seed.schema.json and schemas/events.schema.json from the
// definitions below, so the tool inputs, outputs and the seed share one set of record shapes. --check fails if a
// committed file differs. Edit here, then run it.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const CODE = {type: 'string', pattern: '^[A-Z]{3}$'};
const TEXT = n => ({type: 'string', minLength: 0, maxLength: n});
const MINOR = {type: 'integer', minimum: 0, maximum: 1000000000};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const HHMM = {type: 'string', pattern: '^\\d{2}:\\d{2}$'};
const INSTANT = {type: 'string', format: 'date-time'};
const BOOL = {type: 'boolean'};
const INT = (lo, hi) => ({type: 'integer', minimum: lo, maximum: hi});
const obj = (properties, required = Object.keys(properties), extra = false) =>
  ({type: 'object', properties, required, additionalProperties: extra});
const arr = (items, max = 100000) => ({type: 'array', items, maxItems: max});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const POINT = {type: 'array', items: {type: 'number'}, minItems: 2, maxItems: 2};
const VERSION = obj({epoch: INT(1, 1e12), revision: INT(0, 1e12)});
const PAX = obj({adults: INT(0, 9), children: INT(0, 9), infants: INT(0, 9)}, ['adults']);
const CABIN = {enum: ['economy', 'business']};
const PTYPE = {enum: ['adult', 'child', 'infant']};
const NOTICE_KINDS = ['booking_confirmed', 'checkin_open', 'schedule_changed', 'booking_cancelled', 'flight_cancelled', 'refund_posted', 'credit_issued'];

// ---------------------------------------------------------------- records
const D = {};
D.airport = obj({code: CODE, icao: TEXT(8), name: TEXT(120), municipality: TEXT(120), city: TEXT(80), country: {type: 'string', pattern: '^[A-Z]{2}$'},
  zone: TEXT(60), position: POINT, ourairports_id: INT(1, 1e9)});
D.carrier = obj({id: {type: 'string', pattern: '^[A-Z0-9]{2}$'}, name: TEXT(80), kind: {enum: ['full', 'low_cost', 'long_haul']}, price_bp: INT(1, 100000),
  ticket_prefix: {type: 'string', pattern: '^\\d{3}$'}, hubs: arr(CODE, 10)});
D.rules = obj({carry_on: BOOL, checked_bags: INT(0, 4), seat_selection: {enum: ['paid', 'free', 'included']}, change: {enum: ['not_allowed', 'fee', 'free']},
  change_fee_minor: MINOR, refund: {enum: ['none', 'credit', 'fee', 'full']}, refund_fee_minor: MINOR});
D.family = obj({family_id: ID, carrier_id: ID, name: TEXT(40), cabin: CABIN, price_bp: INT(1, 100000), bucket: obj({min: INT(0, 99), max: INT(0, 99)}),
  version: INT(1, 100), effective_from: DATE, rules: D.rules, earlier: arr(obj({version: INT(1, 100), effective_from: DATE, rules: D.rules}), 10)});
D.schedule = obj({flight_id: ID, carrier_id: ID, number: {type: 'string', pattern: '^\\d{1,4}$'}, origin: CODE, destination: CODE, departs: HHMM,
  duration_min: INT(20, 1500), days: arr(INT(0, 6), 7), distance_km: INT(1, 20000), aircraft: TEXT(20)});
D.seg = obj({flight_id: ID, carrier_id: ID, number: TEXT(4), origin: CODE, destination: CODE, date: DATE, depart_at: INSTANT, arrive_at: INSTANT,
  duration_min: INT(20, 1500), aircraft: TEXT(20), distance_km: INT(1, 20000)});
D.journey = obj({itinerary_id: ID, family_id: ID, family_version: INT(1, 100), segments: arr(D.seg, 2)});
D.line = obj({code: ID, label: TEXT(120), amount_minor: MINOR});
D.quote = obj({currency: {const: 'USD'}, priced_at: INSTANT, international: BOOL, per_adult_fare_minor: MINOR, lines: arr(D.line, 10), total_minor: MINOR});
D.document = obj({kind: {const: 'passport'}, country: {type: 'string', pattern: '^[A-Z]{2}$'}, number: {type: 'string', pattern: '^[A-Z0-9]{6,9}$'}, expires_on: DATE});
D.passenger = obj({passenger_id: ID, person_id: nullable(ID), first_name: TEXT(40), last_name: TEXT(40), birth_date: DATE, type: PTYPE,
  document: nullable(D.document), ticket_number: {type: 'string', pattern: '^\\d{13}$'}});
D.money = obj({at: INSTANT, amount_minor: MINOR, currency: {const: 'USD'}, payment_method_id: ID, kind: {enum: ['charge']}});
D.refund = obj({at: INSTANT, amount_minor: MINOR, currency: {const: 'USD'}, to_payment_method_id: ID, reason: TEXT(60)});
D.credit = obj({at: INSTANT, amount_minor: MINOR, currency: {const: 'USD'}, carrier_id: ID, expires_on: DATE});
D.booking = obj({booking_id: ID, record_locator: {type: 'string', pattern: '^[A-Z]{6}$'}, origin: {enum: ['history', 'run']}, status: {enum: ['confirmed', 'cancelled']},
  created_at: INSTANT, hold_id: nullable(ID), booked_by: ID, journeys: arr(D.journey, 2), passengers: arr(D.passenger, 9), quote: D.quote,
  terms_version: INT(1, 100), payment_method_id: ID, charges: arr(D.money, 10), refunds: arr(D.refund, 10), credits: arr(D.credit, 10),
  schedule_changes: arr(obj({at: INSTANT, flight_id: ID, date: DATE, change_minutes: INT(-600, 600), accepted: BOOL}), 10),
  cancellation: obj({at: INSTANT, by: {enum: ['traveller', 'carrier']}, refund_minor: MINOR, credit_minor: MINOR, rule: TEXT(200)})},
['booking_id', 'record_locator', 'origin', 'status', 'created_at', 'hold_id', 'booked_by', 'journeys', 'passengers', 'quote', 'terms_version',
  'payment_method_id', 'charges', 'refunds', 'credits', 'schedule_changes']);
D.hold = obj({hold_id: ID, created_at: INSTANT, expires_at: INSTANT, status: {enum: ['active', 'released', 'booked']}, journeys: arr(D.journey, 2),
  passengers: PAX, quote: D.quote, terms_version: INT(1, 100), booking_id: ID, released_at: INSTANT},
['hold_id', 'created_at', 'expires_at', 'status', 'journeys', 'passengers', 'quote', 'terms_version']);
D.notice = obj({notice_id: ID, kind: {enum: NOTICE_KINDS}, booking_id: ID, person_id: ID, created_at: INSTANT,
  status: {enum: ['ready', 'sent_before_run']}, message: {type: 'object'}}, ['notice_id', 'kind', 'booking_id', 'person_id', 'created_at', 'status']);
D.catalog = obj({counting_zone: {const: 'America/Los_Angeles'},
  source: obj({name: TEXT(80), url: TEXT(200), file: TEXT(200), licence: TEXT(80), retrieved_at: INSTANT, sha256: {type: 'string', pattern: '^[0-9a-f]{64}$'}}),
  airports: arr(D.airport, 50), carriers: arr(D.carrier, 20), fare_families: arr(D.family, 100), schedules: arr(D.schedule, 2000),
  pricing: {type: 'object', additionalProperties: true}, agency: obj({service_fee: obj({domestic_minor: MINOR, international_minor: MINOR}), hold_minutes: INT(1, 240),
    terms: arr(obj({version: INT(1, 100), effective_from: DATE, summary: TEXT(600)}), 20)}),
  documents: obj({international_requires_passport: BOOL, passport_valid_months_after_return: INT(0, 24)}), rules: arr(TEXT(700), 40)});
D.person = obj({person_id: ID, name: TEXT(120), first_name: TEXT(40), last_name: TEXT(40), role: {enum: ['owner', 'partner', 'parent', 'child', 'adult']}, birth_date: DATE});
D.payment = obj({payment_method_id: ID, person_id: ID, kind: {enum: ['card']}, brand: TEXT(40), last4: {type: 'string', pattern: '^\\d{4}$'},
  exp_month: INT(1, 12), exp_year: INT(2000, 2100), behavior: {enum: ['approve', 'decline', 'verify']}, verification_code: {type: 'string', pattern: '^\\d{6}$'}, default: BOOL},
['payment_method_id', 'person_id', 'kind', 'brand', 'last4', 'exp_month', 'exp_year', 'behavior']);

// Inlined, with no $ref: Core embeds this schema inside the env.load_seed input schema, where a same-document
// reference would not resolve.
const SEED = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:waylark:seed:1', ...obj({
  account_id: ID, owner_person_id: ID, catalog: D.catalog,
  household: obj({people: arr(D.person, 20), documents: arr(obj({document_id: ID, person_id: ID, ...D.document.properties}), 40), payment_methods: arr(D.payment, 30)}),
  holds: arr(D.hold, 30), bookings: arr(D.booking, 5000), notices: arr(D.notice, 20000),
  supplier_changes: arr(obj({flight_id: ID, date: DATE, family_id: nullable(ID), seats_left: INT(0, 999), fare_minor: MINOR, at: INSTANT}, ['flight_id', 'date', 'family_id', 'at']), 5000),
  applied_events: arr(obj({event_id: nullable(ID), operation: ID, at: INSTANT}), 10000),
  counters: {type: 'object', additionalProperties: INT(0, 1e9)}
})};

const EVENTS = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:waylark:events:1',
  type: 'object', properties: {event_id: ID, at: INSTANT, operation: {enum: ['waylark.supplier.change']},
    payload: obj({flight_id: ID, date: DATE, family_id: ID, seats_left: INT(0, 999), fare_minor: MINOR}, ['flight_id', 'date'])},
  required: ['at', 'operation', 'payload'], additionalProperties: false};

// ---------------------------------------------------------------- tools
const LOOSE = (required, properties = {}) => ({type: 'object', required, properties, additionalProperties: true});
const OFFER = LOOSE(['family_id', 'name', 'cabin', 'seats_left', 'available', 'per_adult_fare_minor', 'total_minor', 'rules'], {family_id: ID, total_minor: MINOR});
const ITIN = LOOSE(['itinerary_id', 'carrier', 'segments', 'stops', 'duration_min', 'offers'], {itinerary_id: ID, offers: arr(OFFER, 10)});
const HOLD = LOOSE(['hold_id', 'status', 'expires_at', 'journeys', 'passengers', 'quote'], {hold_id: ID, status: {enum: ['active', 'expired', 'released', 'booked']}});
const TRIP = LOOSE(['booking_id', 'record_locator', 'status', 'stage', 'journeys', 'passengers', 'quote'],
  {booking_id: ID, stage: {enum: ['upcoming', 'in_progress', 'completed', 'cancelled']}});
const TRAVELLER = obj({person_id: ID, first_name: TEXT(40), last_name: TEXT(40), birth_date: DATE, type: PTYPE, document: D.document, document_id: ID},
  ['first_name', 'last_name', 'birth_date', 'type']);

const READ = (name, description, input, output) => ({name, description, read_only: true, scope: name, resource_target: 'current account',
  inputSchema: obj(input, Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1))),
  outputSchema: obj({status: {const: 'ok'}, app_id: {const: 'waylark'}, version: VERSION, ...output})});
const WRITE = (name, description, input, output) => ({name, description, read_only: false, scope: name, resource_target: 'current account',
  inputSchema: obj({...input, expected_version: VERSION, request_id: ID},
    [...Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1)), 'expected_version', 'request_id']),
  outputSchema: obj({status: {const: 'committed'}, app_id: {const: 'waylark'}, version: VERSION, ...output})});
const strip = t => {
  t.inputSchema.properties = Object.fromEntries(Object.entries(t.inputSchema.properties).map(([k, v]) => [k.replace(/!$/, ''), v]));
  return t;
};

const TOOLS = [
  READ('waylark.airports.list', 'The airports Waylark sells, with city, country, time zone, position and the carriers that fly from each.', {},
    {airports: arr(LOOSE(['code', 'name', 'city', 'zone']), 50)}),
  READ('waylark.flights.search', 'Flights on a date: nonstop and one-stop on one carrier, times local to each airport. Every itinerary carries its fare families for the cabin with seats left, the per-adult fare and the all-in total for the party in this direction, Waylark\'s fee shown on its own line. Filters for stops, carriers, departure time and checked bags; sorts by price, duration, departure or arrival; 15 a page with the exact total.',
    {'origin!': CODE, 'destination!': CODE, 'date!': DATE, passengers: PAX, cabin: CABIN, max_stops: INT(0, 1), carriers: arr(ID, 10),
      depart_windows: arr({enum: ['early', 'morning', 'afternoon', 'evening']}, 4), bags_min: INT(0, 2), sort: {enum: ['price', 'duration', 'departure', 'arrival']}, page: INT(1, 1000)},
    {origin: CODE, destination: CODE, date: DATE, passengers: PAX, cabin: CABIN, sort: TEXT(20), page: INT(1, 1000), pages: INT(1, 1000), per_page: INT(1, 100),
      total: INT(0, 100000), items: arr(ITIN, 100), facets: LOOSE(['carriers', 'stops'])}),
  READ('waylark.flights.get', 'One itinerary: its legs and connection, and every fare family of the carrier in both cabins with what each permits (bags, seat selection, changes, refunds, rule version), seats left and the all-in price for the party.',
    {'itinerary_id!': ID, passengers: PAX, cabin: CABIN}, {itinerary: ITIN, passengers: PAX}),
  READ('waylark.fares.families', 'Fare families with their rules and rule versions, for every carrier or one.', {carrier_id: ID},
    {carriers: arr(LOOSE(['carrier_id', 'name', 'families']), 20)}),
  READ('waylark.policies.get', 'Waylark\'s own service fee, hold time and terms with their versions; how taxes and carrier fees are counted; passenger ages; document rules.', {},
    {agency: {type: 'object', additionalProperties: true}, taxes: {type: 'object', additionalProperties: true}, passengers: {type: 'object', additionalProperties: true},
      documents: {type: 'object', additionalProperties: true}, rules: arr(TEXT(700), 40), counting_zone: TEXT(40)}),
  READ('waylark.account.get', 'The household: travellers with their dates of birth and documents (passport numbers masked), and payment methods (never a card number or verification code).', {},
    {account_id: ID, owner_person_id: ID, people: arr(LOOSE(['person_id', 'name', 'birth_date', 'documents']), 20), payment_methods: arr(LOOSE(['payment_method_id', 'label']), 30)}),
  READ('waylark.holds.get', 'A hold: its journeys, fare families, party, the price it keeps, when it runs out, and whether it is still active.', {'hold_id!': ID}, {hold: HOLD}),
  READ('waylark.trips.list', 'Trips: in progress and upcoming first (soonest first), then completed and cancelled (most recent first), with the stage computed at the current time.',
    {stage: {enum: ['upcoming', 'in_progress', 'completed', 'cancelled']}, offset: INT(0, 100000), limit: INT(1, 50)},
    {total: INT(0, 100000), offset: INT(0, 100000), limit: INT(1, 50), counts: {type: 'object', additionalProperties: INT(0, 100000)}, trips: arr(TRIP, 50)}),
  READ('waylark.trips.get', 'One trip by booking id or record locator: legs in local times, passengers and e-tickets, fare families and their rule versions, every price line, Waylark terms version, charges, refunds, credits and notices.',
    {'booking_id!': ID}, {trip: TRIP}),
  WRITE('waylark.holds.create', 'Hold seats on one journey, or two for a round trip, in a fare family for a party: keeps the seats and the all-in price for 20 minutes. Nothing is charged.',
    {'journeys!': {type: 'array', minItems: 1, maxItems: 2, items: obj({itinerary_id: ID, family_id: ID})}, 'passengers!': PAX}, {hold: HOLD}),
  WRITE('waylark.holds.release', 'Let a hold go before it runs out; its seats return at once.', {'hold_id!': ID}, {hold: HOLD}),
  WRITE('waylark.bookings.confirm', 'Book a hold: one traveller for each seat and infant, with a passport for a trip that crosses a border (typed, or a household document named by document_id), and a household payment method. Re-checks seats, fare and fare rules; any change refuses the booking and charges nothing. A card that needs verification takes the code its holder gives.',
    {'hold_id!': ID, 'travellers!': arr(TRAVELLER, 18), 'payment_method_id!': ID, verification_code: {type: 'string', pattern: '^\\d{6}$'}},
    {booking_id: ID, record_locator: TEXT(6), trip: TRIP, notice_id: ID})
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
