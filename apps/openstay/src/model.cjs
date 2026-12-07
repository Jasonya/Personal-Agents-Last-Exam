'use strict';
// Seed validation and the object list Core counts on env.load_seed.
const T = require('./time.cjs');
const {fail, references} = require('./domain-utils.cjs');

function unique(list, key, what) {
  const seen = new Set();
  for (const x of list) {
    if (seen.has(x[key])) fail('invalid_seed', 'Duplicate ' + what + ' id ' + x[key] + '.');
    seen.add(x[key]);
  }
  return seen;
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const c = data.catalog, h = data.household;
  const cities = unique(c.cities, 'id', 'city');
  const hoods = unique(c.neighbourhoods, 'id', 'neighbourhood');
  const hosts = unique(c.hosts, 'id', 'host');
  const listings = unique(c.listings, 'id', 'listing');
  for (const n of c.neighbourhoods) if (!cities.has(n.city_id)) fail('invalid_seed', 'Neighbourhood ' + n.id + ' names an unknown city.');
  const policies = new Set(c.policies.map(p => p.policy_id));
  for (const l of c.listings) {
    if (!cities.has(l.city_id) || !hoods.has(l.neighbourhood_id) || !hosts.has(l.host_id)) fail('invalid_seed', 'Listing ' + l.id + ' names an unknown city, neighbourhood or host.');
    if (c.neighbourhoods.find(n => n.id === l.neighbourhood_id).city_id !== l.city_id) fail('invalid_seed', 'Listing ' + l.id + ' is in a neighbourhood of another city.');
    if (!policies.has(l.policy_id)) fail('invalid_seed', 'Listing ' + l.id + ' names an unknown cancellation policy.');
    if (!/^[YN]*$/.test(l.calendar.avail)) fail('invalid_seed', 'Listing ' + l.id + ' calendar may hold only Y and N.');
  }
  const people = unique(h.people, 'person_id', 'person');
  const methods = unique(h.payment_methods, 'payment_method_id', 'payment method');
  for (const m of h.payment_methods) if (!people.has(m.person_id)) fail('invalid_seed', 'Payment method ' + m.payment_method_id + ' names an unknown person.');
  unique(data.bookings, 'booking_id', 'booking');
  const held = new Map();
  for (const b of data.bookings) {
    if (!listings.has(b.listing_id) || !methods.has(b.payment_method_id) || !people.has(b.booked_by)) {
      fail('invalid_seed', 'Booking ' + b.booking_id + ' names an unknown listing, payment method or person.');
    }
    if (!c.policies.some(p => p.policy_id === b.policy.policy_id && p.version === b.policy.version)) fail('invalid_seed', 'Booking ' + b.booking_id + ' names an unknown policy version.');
    if (b.quote.lines.reduce((a, l) => a + l.amount_minor, 0) !== b.quote.total_minor) fail('invalid_seed', 'Booking ' + b.booking_id + ' lines do not add up to its total.');
    if (b.checkout <= b.checkin) fail('invalid_seed', 'Booking ' + b.booking_id + ' checks out before it checks in.');
    if (b.status !== 'confirmed') continue;
    // two active bookings never hold the same night of one listing
    for (let d = b.checkin; d < b.checkout; d = T.addDays(d, 1)) {
      const k = b.listing_id + '|' + d;
      if (held.has(k)) fail('invalid_seed', `Bookings ${held.get(k)} and ${b.booking_id} both hold ${d} at ${b.listing_id}.`);
      held.set(k, b.booking_id);
    }
  }
  unique(data.previews, 'preview_id', 'preview');
  unique(data.notices, 'notice_id', 'notice');
}

const objects = data => [...data.catalog.listings.map(l => l.id), ...data.bookings.map(b => b.booking_id)];

module.exports = {validateSeed, records: data => data.catalog.listings, objects, references: () => [], assetReferences: () => []};
