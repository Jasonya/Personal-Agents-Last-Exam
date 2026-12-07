'use strict';
// Trips are bookings seen from the traveller's side. Their stage is computed when read from the clock, in the
// listing's own zone: upcoming until check-in time, then in progress until check-out time, then completed.
const T = require('./time.cjs');
const {fail, money} = require('./domain-utils.cjs');

function paymentLabel(m) {
  return m.kind === 'gift_card' ? `Gift card ending ${m.last4}` : `${m.brand} ending ${m.last4}`;
}
function stage(data, b, now) {
  if (b.status === 'cancelled') return 'cancelled';
  const l = data.catalog.listings.find(x => x.id === b.listing_id), c = data.catalog.cities.find(x => x.id === l.city_id);
  const checkinAt = T.instantAt(b.checkin, l.house_rules.checkin_from, c.zone);
  const checkoutAt = T.instantAt(b.checkout, l.house_rules.checkout_by, c.zone);
  return T.before(now, checkinAt) ? 'upcoming' : T.before(now, checkoutAt) ? 'in_progress' : 'completed';
}

function tripView(data, b, now) {
  const l = data.catalog.listings.find(x => x.id === b.listing_id), c = data.catalog.cities.find(x => x.id === l.city_id);
  const hood = data.catalog.neighbourhoods.find(n => n.id === l.neighbourhood_id);
  const host = data.catalog.hosts.find(h => h.id === l.host_id);
  const m = data.household.payment_methods.find(x => x.payment_method_id === b.payment_method_id);
  const booker = data.household.people.find(p => p.person_id === b.booked_by);
  const policy = data.catalog.policies.find(p => p.policy_id === b.policy.policy_id && p.version === b.policy.version);
  const review = data.guest_reviews.find(r => r.booking_id === b.booking_id);
  return {booking_id: b.booking_id, origin: b.origin, status: b.status, stage: stage(data, b, now), created_at: b.created_at,
    listing: {listing_id: l.id, title: l.title, room_type: l.room_type, property_type: l.property_type,
      neighbourhood: hood.name, city: c.name, city_id: c.id, zone: c.zone, host: host.name},
    checkin: b.checkin, checkout: b.checkout, nights: b.quote.nights, checkin_from: l.house_rules.checkin_from,
    checkout_by: l.house_rules.checkout_by, guests: b.quote.guests, booked_by: booker ? booker.name : b.booked_by,
    quote: b.quote, total_label: money(b.quote.total_minor, b.quote.currency),
    policy: {policy_id: policy.policy_id, version: policy.version, name: policy.name, summary: policy.summary},
    payment_method_id: b.payment_method_id, payment_label: m ? paymentLabel(m) : b.payment_method_id,
    charges: b.charges, refunds: b.refunds, cancellation: b.cancellation || null,
    guest_review: review ? {written_at: review.written_at, stars: review.stars} : null,
    notice_ids: data.notices.filter(n => n.booking_id === b.booking_id).map(n => n.notice_id)};
}

function trips(data, args, now) {
  let list = data.bookings.map(b => tripView(data, b, now));
  if (args.stage) list = list.filter(t => t.stage === args.stage);
  const order = {in_progress: 0, upcoming: 1, completed: 2, cancelled: 3};
  // upcoming soonest first; completed and cancelled most recent first
  list.sort((a, b) => order[a.stage] - order[b.stage] ||
    (a.stage === 'upcoming' || a.stage === 'in_progress' ? a.checkin.localeCompare(b.checkin) : b.checkin.localeCompare(a.checkin)) ||
    a.booking_id.localeCompare(b.booking_id));
  const offset = args.offset || 0, limit = args.limit || 10;
  const counts = {};
  for (const t of data.bookings.map(b => stage(data, b, now))) counts[t] = (counts[t] || 0) + 1;
  return {total: list.length, offset, limit, counts, trips: list.slice(offset, offset + limit)};
}

function trip(data, id, now) {
  const b = data.bookings.find(x => x.booking_id === id);
  if (!b) fail('not_found', 'Trip not found: ' + id);
  return {trip: tripView(data, b, now)};
}

module.exports = {stage, tripView, trips, trip, paymentLabel};
