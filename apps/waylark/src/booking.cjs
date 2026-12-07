'use strict';
// Holds and bookings. A hold keeps the seats and the quoted all-in price for 20 minutes and charges nothing; the
// booking takes the passengers' details and payment and re-checks seats, price, fare rules and documents.
const T = require('./time.cjs');
const F = require('./flights.cjs');
const {paxOf, checkParty} = require('./search.cjs');
const {fail, money, nextId, hash32} = require('./domain-utils.cjs');

const usd = m => money(m, 'USD');
function journeysOf(data, list, now) {
  if (!Array.isArray(list) || !list.length || list.length > 2) fail('invalid_arguments', 'A hold takes one journey, or two for a round trip.');
  const out = list.map(j => {
    const segs = F.parseItinerary(data, j.itinerary_id), f = F.family(data, j.family_id);
    if (f.carrier_id !== segs[0].carrier_id) fail('invalid_arguments', `${f.name} is not a fare of ${F.carrier(data, segs[0].carrier_id).name}.`);
    if (!T.before(now, segs[0].depart_at)) fail('departure_passed', `${segs[0].flight_id} on ${segs[0].date} has already left.`);
    return {itinerary_id: j.itinerary_id, family_id: f.family_id, family_version: f.version, segments: segs};
  });
  if (out.length === 2) {
    const [a, b] = out;
    if (b.segments[0].origin !== a.segments.at(-1).destination || b.segments.at(-1).destination !== a.segments[0].origin) {
      fail('invalid_arguments', 'The return must go back from where the outbound arrives.');
    }
    if (!T.before(a.segments.at(-1).arrive_at, b.segments[0].depart_at)) fail('invalid_arguments', 'The return leaves before the outbound arrives.');
  }
  return out;
}
const seatsShort = (data, journeys, seats, now, exceptHoldId) => {
  for (const j of journeys) for (const s of j.segments) {
    const left = F.seatsLeft(data, s, j.family_id, now, exceptHoldId);
    if (left < seats) return {flight_id: s.flight_id, date: s.date, left, family: F.family(data, j.family_id).name};
  }
  return null;
};

function createHold(ctx, data, args) {
  const now = ctx.virtual_now, pax = paxOf(args.passengers);
  checkParty(pax);
  const journeys = journeysOf(data, args.journeys, now);
  const short = seatsShort(data, journeys, pax.adults + pax.children, now);
  if (short) fail('seats_unavailable', `${short.family} on ${short.flight_id} on ${short.date} has ${short.left} seat${short.left === 1 ? '' : 's'} left.`);
  const A = data.catalog.agency, terms = currentTerms(data, now);
  const hold = {hold_id: nextId(data, 'hold', 'wl-h'), created_at: now, expires_at: T.addMinutes(now, A.hold_minutes), status: 'active',
    journeys, passengers: pax, quote: F.quote(data, journeys, pax, now), terms_version: terms.version};
  data.holds.push(hold);
  while (data.holds.length > 30) data.holds.shift();
  return holdView(data, hold, now);
}

function currentTerms(data, at) {
  const day = T.localDate(at);
  return data.catalog.agency.terms.filter(t => t.effective_from <= day).reduce((a, b) => (b.version > a.version ? b : a));
}

function holdView(data, h, now) {
  const live = h.status === 'active' && T.before(now, h.expires_at);
  return {hold_id: h.hold_id, status: h.status === 'active' && !live ? 'expired' : h.status, created_at: h.created_at, expires_at: h.expires_at,
    minutes_left: live ? Math.max(0, Math.ceil((Date.parse(h.expires_at) - Date.parse(now)) / 60000)) : 0,
    passengers: h.passengers, international: h.quote.international,
    journeys: h.journeys.map(j => ({itinerary_id: j.itinerary_id, family: F.rulesView(F.family(data, j.family_id)),
      carrier: F.carrier(data, j.segments[0].carrier_id).name, segments: j.segments.map(s => F.legView(data, s))})),
    quote: h.quote, terms: currentTermsView(data, h.terms_version), booking_id: h.booking_id || null};
}
const currentTermsView = (data, v) => {
  const t = data.catalog.agency.terms.find(x => x.version === v);
  return {version: t.version, effective_from: t.effective_from, summary: t.summary};
};

function getHold(data, id) {
  const h = data.holds.find(x => x.hold_id === id);
  if (!h) fail('not_found', 'No such hold: ' + id);
  return h;
}

function releaseHold(ctx, data, args) {
  const h = getHold(data, args.hold_id);
  if (h.status !== 'active' || !T.before(ctx.virtual_now, h.expires_at)) fail('hold_not_active', 'This hold is no longer active.');
  h.status = 'released';
  h.released_at = ctx.virtual_now;
  return holdView(data, h, ctx.virtual_now);
}

// Ages are counted on the first departure date: an adult is 12 or over, a child 2 to 11, an infant under 2
function ageOn(birth, day) {
  let age = Number(day.slice(0, 4)) - Number(birth.slice(0, 4));
  if (day.slice(5) < birth.slice(5)) age--;
  return age;
}
const typeFor = age => (age >= 12 ? 'adult' : age >= 2 ? 'child' : 'infant');

// A traveller may name a household document by id instead of typing it; it must be that person's
function resolveDocuments(data, list) {
  return (list || []).map((t, i) => {
    if (!t.document_id) return t;
    const d = data.household.documents.find(x => x.document_id === t.document_id);
    if (!d) fail('not_found', `Traveller ${i + 1}: unknown document ${t.document_id}.`);
    if (t.person_id && d.person_id !== t.person_id) fail('document_rejected', `Traveller ${i + 1}: document ${t.document_id} belongs to someone else.`);
    const {document_id, ...rest} = t;
    return {...rest, document: {kind: d.kind, country: d.country, number: d.number, expires_on: d.expires_on}};
  });
}

function checkTravellers(data, h, list) {
  const want = {adult: h.passengers.adults, child: h.passengers.children, infant: h.passengers.infants};
  if (!Array.isArray(list) || list.length !== want.adult + want.child + want.infant) {
    fail('passengers_mismatch', `This hold is for ${want.adult} adult(s), ${want.child} child(ren) and ${want.infant} infant(s); give one traveller each.`);
  }
  const first = h.journeys[0].segments[0], firstDay = T.localDate(first.depart_at, F.airport(data, first.origin).zone);
  const last = h.journeys.at(-1).segments.at(-1), lastDay = T.localDate(last.arrive_at, F.airport(data, last.destination).zone);
  const D = data.catalog.documents;
  const counted = {adult: 0, child: 0, infant: 0};
  list.forEach((t, i) => {
    const who = `Traveller ${i + 1}`;
    for (const k of ['first_name', 'last_name']) {
      if (!/^[A-Za-z][A-Za-z' -]{0,39}$/.test(t[k] || '')) fail('invalid_name', `${who}: ${k.replace('_', ' ')} must be 1 to 40 letters as on the travel document.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.birth_date || '')) fail('invalid_birth_date', `${who}: give a date of birth.`);
    const type = typeFor(ageOn(t.birth_date, firstDay));
    if (type !== t.type) fail('passenger_type_mismatch', `${who} is ${ageOn(t.birth_date, firstDay)} on ${firstDay}, so travels as ${type === 'adult' ? 'an adult' : type === 'child' ? 'a child' : 'an infant'}, not ${t.type}.`);
    counted[type]++;
    if (h.quote.international) {
      const d = t.document;
      if (!d || d.kind !== 'passport' || !/^[A-Z0-9]{6,9}$/.test(d.number || '') || !/^[A-Z]{2}$/.test(d.country || '')) {
        fail('document_required', `${who}: this trip crosses a border, so a passport (country and number) is required.`);
      }
      const until = T.addMonths(lastDay.slice(0, 7), D.passport_valid_months_after_return) + lastDay.slice(7);
      if (!d.expires_on || d.expires_on < until) fail('document_rejected', `${who}: the passport expires on ${d.expires_on}; this trip needs one valid until at least ${until}.`);
    }
  });
  for (const k of Object.keys(want)) if (counted[k] !== want[k]) fail('passengers_mismatch', `The travellers' ages give ${counted.adult} adult(s), ${counted.child} child(ren) and ${counted.infant} infant(s), not what the hold is for.`);
}

const locator = id => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let h = hash32('pnr|' + id), out = '';
  for (let i = 0; i < 6; i++) { out += A[h % A.length]; h = Math.floor(h / A.length) || hash32(out + id); }
  return out;
};

function confirm(ctx, data, args) {
  const now = ctx.virtual_now, h = getHold(data, args.hold_id);
  if (h.status === 'booked') fail('hold_used', 'This hold was already booked as ' + h.booking_id + '.');
  if (h.status === 'released') fail('hold_not_active', 'This hold was released.');
  if (!T.before(now, h.expires_at)) fail('hold_expired', 'This hold expired at ' + h.expires_at + '; search again for the current seats and price.');
  const travellers = resolveDocuments(data, args.travellers);
  checkTravellers(data, h, travellers);
  const seats = h.passengers.adults + h.passengers.children;
  const short = seatsShort(data, h.journeys, seats, now, h.hold_id);
  if (short) fail('seats_unavailable', `The airline has ${short.left} seat${short.left === 1 ? '' : 's'} left in ${short.family} on ${short.flight_id}; nothing was booked.`);
  for (const j of h.journeys) {
    const f = F.family(data, j.family_id);
    if (f.version !== j.family_version) fail('fare_rules_changed', `${f.name} rules changed to version ${f.version} since the hold; review the fare again.`);
  }
  // the hold keeps the price it was quoted at, unless the airline changed the fare since
  const again = F.quote(data, h.journeys, h.passengers, h.created_at);
  if (again.total_minor !== h.quote.total_minor) {
    fail('price_changed', `The airline changed the fare: the total is now ${usd(again.total_minor)} (was ${usd(h.quote.total_minor)}). Hold the seats again to book.`);
  }
  const m = data.household.payment_methods.find(x => x.payment_method_id === args.payment_method_id);
  if (!m) fail('not_found', 'Unknown payment method: ' + args.payment_method_id);
  const label = `${m.brand} ending ${m.last4}`;
  if (m.behavior === 'decline') fail('payment_declined', label + ' was declined. Choose another payment method.');
  if (m.behavior === 'verify') {
    if (!args.verification_code) fail('verification_required', label + ' needs the verification code its holder receives.');
    if (args.verification_code !== m.verification_code) fail('verification_failed', 'That verification code does not match.');
  }
  const day = T.localDate(now), id = nextId(data, 'booking', 'WL-' + day.slice(2, 4) + day.slice(5, 7));
  const prefix = F.carrier(data, h.journeys[0].segments[0].carrier_id).ticket_prefix;
  const b = {booking_id: id, record_locator: locator(id), origin: 'run', status: 'confirmed', created_at: now, hold_id: h.hold_id,
    booked_by: data.owner_person_id, journeys: h.journeys,
    passengers: travellers.map((t, i) => ({passenger_id: `${id}-P${i + 1}`, person_id: t.person_id || null, first_name: t.first_name,
      last_name: t.last_name, birth_date: t.birth_date, type: t.type, document: t.document || null,
      ticket_number: prefix + String(hash32(id + '|' + i) % 1e10).padStart(10, '0')})),
    quote: h.quote, terms_version: h.terms_version, payment_method_id: m.payment_method_id,
    charges: [{at: now, amount_minor: h.quote.total_minor, currency: 'USD', payment_method_id: m.payment_method_id, kind: 'charge'}],
    refunds: [], credits: [], schedule_changes: []};
  data.bookings.push(b);
  h.status = 'booked';
  h.booking_id = id;
  return b;
}

module.exports = {createHold, releaseHold, getHold, holdView, confirm, currentTerms, ageOn, typeFor, locator};
