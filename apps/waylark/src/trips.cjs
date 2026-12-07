'use strict';
// Trips are bookings seen from the traveller's side. The stage is computed when read: upcoming until the first
// departure, in progress until the last arrival, then completed.
const T = require('./time.cjs');
const F = require('./flights.cjs');
const {fail, money} = require('./domain-utils.cjs');

const mask = n => (n ? '•'.repeat(Math.max(0, n.length - 3)) + n.slice(-3) : null);
function stage(b, now) {
  if (b.status === 'cancelled') return 'cancelled';
  const first = b.journeys[0].segments[0], last = b.journeys.at(-1).segments.at(-1);
  return T.before(now, first.depart_at) ? 'upcoming' : T.before(now, last.arrive_at) ? 'in_progress' : 'completed';
}
function tripView(data, b, now) {
  const m = data.household.payment_methods.find(x => x.payment_method_id === b.payment_method_id);
  const terms = data.catalog.agency.terms.find(t => t.version === b.terms_version);
  const booker = data.household.people.find(p => p.person_id === b.booked_by);
  return {booking_id: b.booking_id, record_locator: b.record_locator, origin: b.origin, status: b.status, stage: stage(b, now),
    created_at: b.created_at, booked_by: booker ? booker.name : b.booked_by,
    journeys: b.journeys.map(j => ({itinerary_id: j.itinerary_id, carrier: F.carrier(data, j.segments[0].carrier_id).name,
      family: {...F.rulesView(F.family(data, j.family_id)), version: j.family_version}, segments: j.segments.map(s => F.legView(data, s))})),
    passengers: b.passengers.map(p => ({passenger_id: p.passenger_id, name: `${p.first_name} ${p.last_name}`, type: p.type,
      ticket_number: p.ticket_number, document: p.document ? {kind: p.document.kind, country: p.document.country, number: mask(p.document.number), expires_on: p.document.expires_on} : null})),
    quote: b.quote, total_label: money(b.quote.total_minor, 'USD'), terms: {version: terms.version, summary: terms.summary},
    payment_label: m ? `${m.brand} ending ${m.last4}` : b.payment_method_id, charges: b.charges, refunds: b.refunds, credits: b.credits,
    cancellation: b.cancellation || null, schedule_changes: b.schedule_changes,
    notice_ids: data.notices.filter(n => n.booking_id === b.booking_id).map(n => n.notice_id)};
}
function trips(data, args, now) {
  let list = data.bookings.map(b => tripView(data, b, now));
  if (args.stage) list = list.filter(t => t.stage === args.stage);
  const order = {in_progress: 0, upcoming: 1, completed: 2, cancelled: 3};
  const dep = t => t.journeys[0].segments[0].depart_at;
  list.sort((a, b) => order[a.stage] - order[b.stage] ||
    (a.stage === 'upcoming' || a.stage === 'in_progress' ? Date.parse(dep(a)) - Date.parse(dep(b)) : Date.parse(dep(b)) - Date.parse(dep(a))) ||
    a.booking_id.localeCompare(b.booking_id));
  const counts = {};
  for (const b of data.bookings) { const s = stage(b, now); counts[s] = (counts[s] || 0) + 1; }
  const offset = args.offset || 0, limit = args.limit || 10;
  return {total: list.length, offset, limit, counts, trips: list.slice(offset, offset + limit)};
}
function trip(data, id, now) {
  const b = data.bookings.find(x => x.booking_id === id || x.record_locator === id);
  if (!b) fail('not_found', 'Trip not found: ' + id);
  return {trip: tripView(data, b, now)};
}
module.exports = {stage, tripView, trips, trip, mask};
