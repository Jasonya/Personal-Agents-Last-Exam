'use strict';
// Whether a stay can be booked, and what it costs. Everything is computed from the catalogue, the bookings and the
// time it is asked; nothing is advertised. Amounts are integer minor units of the listing's currency.
const T = require('./time.cjs');
const {fail, roundHalfUp, money} = require('./domain-utils.cjs');

const city = (data, id) => data.catalog.cities.find(c => c.id === id);
const listing = (data, id) => {
  const l = data.catalog.listings.find(x => x.id === id);
  if (!l) fail('not_found', 'Listing not found: ' + id);
  return l;
};
// The local date at the listing's city, which is what "today" means for a check-in there
const todayAt = (data, l, now) => T.localDate(now, city(data, l.city_id).zone);

function minNightsFor(l, checkin) {
  for (const r of l.min_nights_by_date) if (checkin >= r.from && checkin <= r.to) return r.nights;
  return l.min_nights;
}
// A night is free when the calendar has it open and no active booking holds it
function calendarOpen(l, ymd) {
  const i = T.daysBetween(l.calendar.start, ymd);
  return i >= 0 && i < l.calendar.avail.length && l.calendar.avail[i] === 'Y';
}
function heldNights(data, listingId, exceptBookingId) {
  const held = new Set();
  for (const b of data.bookings) {
    if (b.listing_id !== listingId || b.status !== 'confirmed' || b.booking_id === exceptBookingId) continue;
    for (let d = b.checkin; d < b.checkout; d = T.addDays(d, 1)) held.add(d);
  }
  return held;
}
function nightFree(data, l, ymd, held = heldNights(data, l.id)) {
  return calendarOpen(l, ymd) && !held.has(ymd);
}

const guestsOf = g => ({adults: g && Number.isInteger(g.adults) ? g.adults : 1, children: (g && g.children) || 0,
  infants: (g && g.infants) || 0, pets: (g && g.pets) || 0});
const petsAllowed = l => l.amenities.some(a => /pets allowed/i.test(a)) || !!l.house_rules.pets;

// Every rule a stay breaks, each with its own message; an empty list means the stay can be booked.
function problems(data, l, stay, now) {
  const out = [], g = guestsOf(stay.guests), today = todayAt(data, l, now);
  const say = (code, message) => out.push({code, message});
  if (!stay.checkin || !stay.checkout || stay.checkout <= stay.checkin) {
    say('invalid_dates', 'Check-out must be after check-in');
    return out;
  }
  if (stay.checkin < today) {
    say('invalid_dates', `Check-in can't be before ${fmtDay(today)}`);
    return out;
  }
  const nights = T.daysBetween(stay.checkin, stay.checkout), held = heldNights(data, l.id, stay.except_booking_id);
  const taken = [];
  for (let d = stay.checkin; d < stay.checkout; d = T.addDays(d, 1)) if (!nightFree(data, l, d, held)) taken.push(d);
  if (taken.length) say('nights_unavailable', 'Those dates are not available' + (taken.length <= 3 ? ` (${taken.map(fmtDay).join(', ')})` : ` (${taken.length} of the nights)`));
  const min = minNightsFor(l, stay.checkin);
  if (nights < min) say('min_nights_unmet', `Minimum stay for this check-in date is ${min} night${min === 1 ? '' : 's'}`);
  if (l.max_nights && nights > l.max_nights) say('max_nights_exceeded', `Maximum stay is ${l.max_nights} nights`);
  if (g.adults < 1) say('adults_required', 'At least one adult must be on the booking');
  if (g.adults + g.children > l.accommodates) say('over_capacity', `This place has a maximum of ${l.accommodates} guest${l.accommodates === 1 ? '' : 's'}`);
  if (g.infants > 5) say('over_capacity', 'No more than 5 infants');
  if (g.pets > 0 && !petsAllowed(l)) say('pets_not_allowed', 'Pets are not allowed');
  return out;
}

// The price breakdown, one line each, in order; every line is rounded half-up to the minor unit before the total
function quote(data, l, stay) {
  const c = city(data, l.city_id), fees = data.catalog.fees, g = guestsOf(stay.guests);
  const nights = T.daysBetween(stay.checkin, stay.checkout), cur = c.currency;
  const base = l.nightly_minor * nights;
  const discount = fees.discounts.find(d => nights >= d.min_nights);
  const off = discount ? roundHalfUp(base * discount.bp, 10000) : 0;
  const cleaning = l.cleaning_minor;
  const subtotal = base - off + cleaning;
  const service = roundHalfUp(subtotal * fees.service_bp, 10000);
  const taxNights = c.tax.cap_nights ? Math.min(nights, c.tax.cap_nights) : nights;
  const taxes = roundHalfUp(subtotal * c.tax.pct_bp, 10000) + c.tax.per_adult_night_minor * g.adults * taxNights;
  const lines = [{code: 'nights', label: `${money(l.nightly_minor, cur)} x ${nights} night${nights === 1 ? '' : 's'}`, amount_minor: base}];
  if (off) lines.push({code: discount.code, label: discount.label, amount_minor: -off});
  if (cleaning) lines.push({code: 'cleaning', label: 'Cleaning fee', amount_minor: cleaning});
  lines.push({code: 'service', label: 'OpenStay service fee', amount_minor: service});
  if (taxes) lines.push({code: 'taxes', label: 'Taxes', amount_minor: taxes});
  const total = lines.reduce((a, x) => a + x.amount_minor, 0);
  return {currency: cur, nightly_minor: l.nightly_minor, nights, guests: g, lines, total_minor: total,
    total_label: `Total (${cur})`, tax_rule: c.tax.label};
}

function fmtDay(ymd) {
  return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
}

module.exports = {city, listing, todayAt, minNightsFor, calendarOpen, heldNights, nightFree, guestsOf, petsAllowed,
  problems, quote, fmtDay};
