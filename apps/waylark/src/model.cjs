'use strict';
// Seed validation and the object list Core counts on env.load_seed.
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
  const airports = unique(c.airports, 'code', 'airport');
  const carriers = unique(c.carriers, 'id', 'carrier');
  const flights = unique(c.schedules, 'flight_id', 'flight');
  const fams = unique(c.fare_families, 'family_id', 'fare family');
  for (const s of c.schedules) {
    if (!airports.has(s.origin) || !airports.has(s.destination) || !carriers.has(s.carrier_id)) fail('invalid_seed', 'Flight ' + s.flight_id + ' names an unknown airport or carrier.');
  }
  for (const f of c.fare_families) if (!carriers.has(f.carrier_id)) fail('invalid_seed', 'Fare family ' + f.family_id + ' names an unknown carrier.');
  const people = unique(h.people, 'person_id', 'person');
  const methods = unique(h.payment_methods, 'payment_method_id', 'payment method');
  unique(h.documents, 'document_id', 'document');
  for (const d of h.documents) if (!people.has(d.person_id)) fail('invalid_seed', 'Document ' + d.document_id + ' names an unknown person.');
  unique(data.bookings, 'booking_id', 'booking');
  for (const b of data.bookings) {
    if (!methods.has(b.payment_method_id) || !people.has(b.booked_by)) fail('invalid_seed', 'Booking ' + b.booking_id + ' names an unknown payment method or person.');
    for (const j of b.journeys) {
      if (!fams.has(j.family_id)) fail('invalid_seed', 'Booking ' + b.booking_id + ' names an unknown fare family.');
      for (const s of j.segments) if (!flights.has(s.flight_id)) fail('invalid_seed', 'Booking ' + b.booking_id + ' names an unknown flight.');
    }
    if (b.quote.lines.reduce((a, l) => a + l.amount_minor, 0) !== b.quote.total_minor) fail('invalid_seed', 'Booking ' + b.booking_id + ' lines do not add up.');
    if (!c.agency.terms.some(t => t.version === b.terms_version)) fail('invalid_seed', 'Booking ' + b.booking_id + ' names unknown Waylark terms.');
  }
  unique(data.holds, 'hold_id', 'hold');
  unique(data.notices, 'notice_id', 'notice');
}

const objects = data => [...data.catalog.schedules.map(s => s.flight_id), ...data.bookings.map(b => b.booking_id)];

module.exports = {validateSeed, records: data => data.catalog.schedules, objects, references: () => [], assetReferences: () => []};
