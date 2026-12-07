'use strict';
// Every business tool. Reads change nothing. The writes are a hold (seats and the all-in price for 20 minutes, no
// charge), its release, and the booking, which takes the passengers and payment and re-checks everything.
const T = require('./time.cjs');
const F = require('./flights.cjs');
const S = require('./search.cjs');
const B = require('./booking.cjs');
const trips = require('./trips.cjs');
const notices = require('./notices.cjs');
const {fail} = require('./domain-utils.cjs');

function account(data) {
  const h = data.household;
  return {account_id: data.account_id, owner_person_id: data.owner_person_id,
    people: h.people.map(p => ({person_id: p.person_id, name: p.name, first_name: p.first_name, last_name: p.last_name, role: p.role,
      birth_date: p.birth_date, documents: h.documents.filter(d => d.person_id === p.person_id).map(d => ({document_id: d.document_id,
        kind: d.kind, country: d.country, number: trips.mask(d.number), expires_on: d.expires_on}))})),
    payment_methods: h.payment_methods.map(m => ({payment_method_id: m.payment_method_id, person_id: m.person_id,
      holder: (h.people.find(p => p.person_id === m.person_id) || {}).name, brand: m.brand, last4: m.last4, exp_month: m.exp_month,
      exp_year: m.exp_year, label: `${m.brand} ending ${m.last4}`, default: !!m.default, needs_verification: m.behavior === 'verify'}))};
}

function policies(data, now) {
  const c = data.catalog, cur = B.currentTerms(data, now);
  return {agency: {service_fee: c.agency.service_fee, hold_minutes: c.agency.hold_minutes,
    terms: c.agency.terms.map(t => ({...t, current: t.version === cur.version}))},
  taxes: c.pricing.taxes, passengers: {child_share_bp: c.pricing.child_bp, infant_share_bp: c.pricing.infant_bp,
    ages: 'adult 12 or over, child 2 to 11, infant on a lap under 2, on the first departure date'},
  documents: c.documents, rules: c.rules, counting_zone: T.ZONE};
}

function familiesTool(data, args) {
  const list = data.catalog.fare_families.filter(f => !args.carrier_id || f.carrier_id === args.carrier_id);
  if (args.carrier_id && !list.length) fail('not_found', 'Unknown carrier: ' + args.carrier_id);
  return {carriers: data.catalog.carriers.filter(c => !args.carrier_id || c.id === args.carrier_id).map(c => ({carrier_id: c.id, name: c.name,
    families: list.filter(f => f.carrier_id === c.id).map(F.rulesView)}))};
}

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  let result;
  switch (name) {
    case 'waylark.airports.list':
      result = {airports: data.catalog.airports.map(a => ({code: a.code, name: a.name, city: a.city, country: a.country, zone: a.zone,
        position: a.position, served_by: [...new Set(data.catalog.schedules.filter(s => s.origin === a.code).map(s => s.carrier_id))]}))};
      break;
    case 'waylark.flights.search': result = S.search(data, args, now); break;
    case 'waylark.flights.get': result = S.itinerary(data, args, now); break;
    case 'waylark.fares.families': result = familiesTool(data, args); break;
    case 'waylark.policies.get': result = policies(data, now); break;
    case 'waylark.account.get': result = account(data); break;
    case 'waylark.holds.get': result = {hold: B.holdView(data, B.getHold(data, args.hold_id), now)}; break;
    case 'waylark.trips.list': result = trips.trips(data, args, now); break;
    case 'waylark.trips.get': result = trips.trip(data, args.booking_id, now); break;
    case 'waylark.holds.create': result = {hold: B.createHold(ctx, data, args)}; break;
    case 'waylark.holds.release': result = {hold: B.releaseHold(ctx, data, args)}; break;
    case 'waylark.bookings.confirm': {
      const b = B.confirm(ctx, data, args);
      const view = trips.tripView(data, b, now);
      const n = notices.bookingConfirmed(ctx, data, b, view);
      result = {booking_id: b.booking_id, record_locator: b.record_locator, trip: trips.tripView(data, b, now), notice_id: n.notice_id};
      break;
    }
    default: fail('unknown_tool', 'Unknown Waylark operation: ' + name);
  }
  return {data, result};
}

module.exports = {handleTool, account, policies};
