'use strict';
// Flights: schedules, itineraries (nonstop and one-stop on one carrier), fare families, seats and fares. Everything
// here is computed from the catalogue, the run's holds and bookings, Infra's supplier changes and the time it is asked.
// Amounts are integer cents.
const T = require('./time.cjs');
const {fail, roundHalfUp, hash32, money} = require('./domain-utils.cjs');

const airport = (data, code) => {
  const a = data.catalog.airports.find(x => x.code === code);
  if (!a) fail('not_found', 'Unknown airport: ' + code);
  return a;
};
const carrier = (data, id) => data.catalog.carriers.find(c => c.id === id);
const schedule = (data, flightId) => {
  const s = data.catalog.schedules.find(x => x.flight_id === flightId);
  if (!s) fail('not_found', 'Unknown flight: ' + flightId);
  return s;
};
const families = (data, carrierId) => data.catalog.fare_families.filter(f => f.carrier_id === carrierId);
const family = (data, id) => {
  const f = data.catalog.fare_families.find(x => x.family_id === id);
  if (!f) fail('not_found', 'Unknown fare family: ' + id);
  return f;
};
const international = (data, segs) => segs.some(s => airport(data, s.origin).country !== 'US' || airport(data, s.destination).country !== 'US');

// The departure and arrival of one leg on a date, as instants in each airport's own zone
function legTimes(data, s, date) {
  const from = airport(data, s.origin), to = airport(data, s.destination);
  const departAt = T.instantAt(date, s.departs, from.zone);
  const arriveAt = T.addMinutes(departAt, s.duration_min, to.zone);
  return {flight_id: s.flight_id, carrier_id: s.carrier_id, number: s.number, origin: s.origin, destination: s.destination,
    date, depart_at: departAt, arrive_at: arriveAt, duration_min: s.duration_min, aircraft: s.aircraft, distance_km: s.distance_km};
}
const operates = (s, date) => s.days.includes(T.weekday(date));
const override = (data, flightId, date, familyId) =>
  data.supplier_changes.filter(c => c.flight_id === flightId && c.date === date && (!c.family_id || c.family_id === familyId));

function km(a, b) {
  const rad = x => x * Math.PI / 180, [la1, lo1] = a.position, [la2, lo2] = b.position;
  const h = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
// Itineraries on a date: every nonstop leg, and every pair of legs on one carrier through a third airport with a
// connection of 60 minutes to 6 hours that flies no more than half again the direct distance
function itineraries(data, origin, destination, date) {
  const direct = km(airport(data, origin), airport(data, destination));
  const out = [];
  for (const s of data.catalog.schedules) {
    if (s.origin !== origin || !operates(s, date)) continue;
    if (s.destination === destination) { out.push([legTimes(data, s, date)]); continue; }
    const first = legTimes(data, s, date);
    for (const s2 of data.catalog.schedules) {
      if (s2.origin !== s.destination || s2.destination !== destination || s2.carrier_id !== s.carrier_id) continue;
      if (s.distance_km + s2.distance_km > 1.5 * direct + 300) continue;
      for (const d of [T.localDate(first.arrive_at, airport(data, s.destination).zone)]) {
        if (!operates(s2, d)) continue;
        const second = legTimes(data, s2, d);
        const wait = (Date.parse(second.depart_at) - Date.parse(first.arrive_at)) / 60000;
        if (wait >= 60 && wait <= 360) out.push([first, second]);
      }
    }
  }
  return out;
}
const itineraryId = segs => segs[0].date + '.' + segs.map(s => s.flight_id).join('.');
function parseItinerary(data, id) {
  const [date, ...flights] = String(id).split('.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !flights.length || flights.length > 2) fail('not_found', 'Unknown itinerary: ' + id);
  const segs = [];
  let d = date;
  for (const f of flights) {
    const s = schedule(data, f);
    if (segs.length) d = T.localDate(segs.at(-1).arrive_at, airport(data, s.origin).zone);
    if (!operates(s, d)) fail('not_found', `${f} does not fly on ${d}`);
    segs.push(legTimes(data, s, d));
  }
  for (let i = 1; i < segs.length; i++) {
    if (segs[i].origin !== segs[i - 1].destination || segs[i].carrier_id !== segs[0].carrier_id) fail('not_found', 'Unknown itinerary: ' + id);
  }
  return segs;
}

// Seats left in a fare family on one leg: the supplier's bucket for that flight and date, less this run's live holds
// and bookings, unless Infra has set the count
function seatsLeft(data, seg, familyId, now, exceptHoldId) {
  const set = override(data, seg.flight_id, seg.date, familyId).filter(c => Number.isInteger(c.seats_left)).at(-1);
  const f = family(data, familyId);
  let seats = set ? set.seats_left : f.bucket.min + hash32(`${seg.flight_id}|${seg.date}|${familyId}`) % (f.bucket.max - f.bucket.min + 1);
  const uses = (journeys, n) => journeys.some(j => j.family_id === familyId && j.segments.some(s => s.flight_id === seg.flight_id && s.date === seg.date)) ? n : 0;
  for (const h of data.holds) {
    if (h.hold_id === exceptHoldId || h.status !== 'active' || !T.before(now, h.expires_at)) continue;
    seats -= uses(h.journeys, h.passengers.adults + h.passengers.children);
  }
  for (const b of data.bookings) if (b.status === 'confirmed') seats -= uses(b.journeys, b.passengers.filter(p => p.type !== 'infant').length);
  return Math.max(0, seats);
}

// One passenger's fare for one leg, in whole dollars: distance, cabin and family, season, day of the week and how far
// ahead it is priced; a supplier change replaces it
function legFare(data, seg, f, pricedAt) {
  const set = override(data, seg.flight_id, seg.date, f.family_id).filter(c => Number.isInteger(c.fare_minor)).at(-1);
  if (set) return set.fare_minor;
  const P = data.catalog.pricing, c = carrier(data, seg.carrier_id);
  const longHaul = seg.distance_km > 4000 && international(data, [seg]);
  const month = Number(seg.date.slice(5, 7)), wd = T.weekday(seg.date);
  const lead = T.daysBetween(T.localDate(pricedAt), seg.date);
  const leadBp = (P.lead.find(x => lead >= x.min_days) || P.lead.at(-1)).bp;
  let cents = longHaul ? P.long_base_minor + seg.distance_km * P.per_km_long_minor : P.base_minor + seg.distance_km * P.per_km_minor;
  for (const bp of [f.price_bp, c.price_bp, P.season_bp[month - 1], P.weekday_bp[wd], leadBp]) cents = cents * bp / 10000;
  return Math.max(P.min_fare_minor, Math.round(cents / 100) * 100);
}

const PAX = ['adult', 'child', 'infant'];
const usd = m => money(m, 'USD');
// The all-in price of journeys for a party: fares by passenger type, taxes and carrier fees, and Waylark's own fee.
// Domestic taxes are a share of the domestic fare plus a fixed amount per leg; an international direction carries a
// fixed amount per seat (and a smaller one per infant). A child pays 75% of the adult fare, an infant on a lap 10%.
function quote(data, journeys, pax, pricedAt) {
  const P = data.catalog.pricing, A = data.catalog.agency;
  const n = {adult: pax.adults || 0, child: pax.children || 0, infant: pax.infants || 0};
  let fareAdult = 0, domesticFare = 0, domesticLegs = 0, intlDirections = 0;
  for (const j of journeys) {
    const f = family(data, j.family_id), intl = international(data, j.segments);
    for (const seg of j.segments) {
      const fare = legFare(data, seg, f, pricedAt);
      fareAdult += fare;
      if (!intl) { domesticFare += fare; domesticLegs++; }
    }
    if (intl) intlDirections++;
  }
  const fareChild = roundHalfUp(fareAdult * P.child_bp, 10000), fareInfant = roundHalfUp(fareAdult * P.infant_bp, 10000);
  const seatTaxes = share => roundHalfUp(share * P.taxes.domestic_pct_bp, 10000) + domesticLegs * P.taxes.domestic_per_leg_minor +
    intlDirections * P.taxes.international_per_direction_minor;
  const taxes = n.adult * seatTaxes(domesticFare) + n.child * seatTaxes(roundHalfUp(domesticFare * P.child_bp, 10000)) +
    n.infant * intlDirections * P.taxes.international_infant_per_direction_minor;
  const intl = intlDirections > 0, fee = intl ? A.service_fee.international_minor : A.service_fee.domestic_minor, seats = n.adult + n.child;
  const lines = [];
  const add = (code, label, amount) => { if (amount) lines.push({code, label, amount_minor: amount}); };
  add('fare_adult', `Fare: ${n.adult} adult${n.adult === 1 ? '' : 's'} x ${usd(fareAdult)}`, n.adult * fareAdult);
  add('fare_child', `Fare: ${n.child} child${n.child === 1 ? '' : 'ren'} x ${usd(fareChild)}`, n.child * fareChild);
  add('fare_infant', `Fare: ${n.infant} infant${n.infant === 1 ? '' : 's'} on a lap x ${usd(fareInfant)}`, n.infant * fareInfant);
  add('taxes', 'Taxes and carrier fees', taxes);
  add('agency_fee', `Waylark service fee (${seats} x ${usd(fee)})`, seats * fee);
  return {currency: 'USD', priced_at: pricedAt, international: intl, per_adult_fare_minor: fareAdult, lines,
    total_minor: lines.reduce((a, l) => a + l.amount_minor, 0)};
}

function legView(data, seg) {
  const from = airport(data, seg.origin), to = airport(data, seg.destination), c = carrier(data, seg.carrier_id);
  return {...seg, carrier_name: c.name, origin_city: from.city, destination_city: to.city, origin_zone: from.zone,
    destination_zone: to.zone, depart_local: T.localTime(seg.depart_at, from.zone), arrive_local: T.localTime(seg.arrive_at, to.zone),
    arrive_date: T.localDate(seg.arrive_at, to.zone)};
}
function rulesView(f) {
  return {family_id: f.family_id, name: f.name, cabin: f.cabin, version: f.version, effective_from: f.effective_from, ...f.rules};
}

module.exports = {airport, carrier, schedule, families, family, international, legTimes, itineraries, itineraryId,
  parseItinerary, seatsLeft, legFare, quote, legView, rulesView, PAX};
