'use strict';
// Flight search and itinerary pages. Reads only.
const T = require('./time.cjs');
const F = require('./flights.cjs');
const {fail} = require('./domain-utils.cjs');

const PER_PAGE = 15;
const SORTS = ['price', 'duration', 'departure', 'arrival'];
const WINDOWS = {early: [0, 6], morning: [6, 12], afternoon: [12, 18], evening: [18, 24]};
const paxOf = p => ({adults: p && Number.isInteger(p.adults) ? p.adults : 1, children: (p && p.children) || 0, infants: (p && p.infants) || 0});

function checkParty(pax) {
  if (pax.adults < 1) fail('invalid_arguments', 'At least one adult must travel.');
  if (pax.infants > pax.adults) fail('invalid_arguments', 'Each infant on a lap needs an adult.');
  if (pax.adults + pax.children > 9) fail('invalid_arguments', 'At most 9 seats on one booking.');
}

// Every fare family of the itinerary's carrier in the cabin, with seats left (the least on any leg), the per-adult
// fare and the total for the party in this direction
function offers(data, segs, pax, cabin, now) {
  const seats = pax.adults + pax.children;
  return F.families(data, segs[0].carrier_id).filter(f => f.cabin === cabin).map(f => {
    const left = Math.min(...segs.map(s => F.seatsLeft(data, s, f.family_id, now)));
    const q = F.quote(data, [{segments: segs, family_id: f.family_id}], pax, now);
    return {family_id: f.family_id, name: f.name, cabin: f.cabin, version: f.version, seats_left: left, available: left >= seats,
      per_adult_fare_minor: q.per_adult_fare_minor, total_minor: q.total_minor, rules: F.rulesView(f)};
  });
}

function summary(data, segs, pax, cabin, now) {
  const c = F.carrier(data, segs[0].carrier_id);
  const legs = segs.map(s => F.legView(data, s));
  const o = offers(data, segs, pax, cabin, now), open = o.filter(x => x.available);
  return {itinerary_id: F.itineraryId(segs), carrier: {id: c.id, name: c.name}, segments: legs, stops: segs.length - 1,
    duration_min: Math.round((Date.parse(segs.at(-1).arrive_at) - Date.parse(segs[0].depart_at)) / 60000),
    depart_at: segs[0].depart_at, arrive_at: segs.at(-1).arrive_at, depart_local: legs[0].depart_local, arrive_local: legs.at(-1).arrive_local,
    arrive_date: legs.at(-1).arrive_date, international: F.international(data, segs), offers: o,
    cheapest_total_minor: open.length ? Math.min(...open.map(x => x.total_minor)) : null};
}

function search(data, args, now) {
  const pax = paxOf(args.passengers), cabin = args.cabin || 'economy', sort = args.sort || 'price';
  checkParty(pax);
  if (!SORTS.includes(sort)) fail('invalid_arguments', 'Sort must be one of ' + SORTS.join(', ') + '.');
  if (args.origin === args.destination) fail('invalid_arguments', 'Origin and destination must differ.');
  const from = F.airport(data, args.origin);
  if (args.date < T.localDate(now, from.zone)) fail('invalid_arguments', `The departure date has passed in ${from.city}.`);
  const all = F.itineraries(data, args.origin, args.destination, args.date)
    .filter(segs => Date.parse(segs[0].depart_at) > Date.parse(now))
    .map(segs => summary(data, segs, pax, cabin, now));
  const pass = (x, skip) => {
    if (x.cheapest_total_minor === null) return false;
    if (skip !== 'stops' && Number.isInteger(args.max_stops) && x.stops > args.max_stops) return false;
    if (skip !== 'carriers' && args.carriers && args.carriers.length && !args.carriers.includes(x.carrier.id)) return false;
    if (args.depart_windows && args.depart_windows.length) {
      const h = Number(x.depart_local.slice(0, 2));
      if (!args.depart_windows.some(w => h >= WINDOWS[w][0] && h < WINDOWS[w][1])) return false;
    }
    if (args.bags_min && !x.offers.some(o => o.available && o.rules.checked_bags >= args.bags_min)) return false;
    return true;
  };
  const rows = all.filter(x => pass(x));
  const by = {price: (a, b) => a.cheapest_total_minor - b.cheapest_total_minor, duration: (a, b) => a.duration_min - b.duration_min,
    departure: (a, b) => Date.parse(a.depart_at) - Date.parse(b.depart_at), arrival: (a, b) => Date.parse(a.arrive_at) - Date.parse(b.arrive_at)}[sort];
  rows.sort((a, b) => by(a, b) || Date.parse(a.depart_at) - Date.parse(b.depart_at) || a.itinerary_id.localeCompare(b.itinerary_id));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)), page = Math.min(Math.max(1, args.page || 1), pages);
  const facet = (skip, key, name) => {
    const m = new Map();
    for (const x of all) {
      if (!pass(x, skip)) continue;
      const k = key(x), cur = m.get(k) || {count: 0, from_minor: Infinity, name: name(x)};
      cur.count++; cur.from_minor = Math.min(cur.from_minor, x.cheapest_total_minor);
      m.set(k, cur);
    }
    return [...m].map(([k, v]) => ({value: k, name: v.name, count: v.count, from_minor: v.from_minor})).sort((a, b) => String(a.value).localeCompare(String(b.value)));
  };
  return {origin: args.origin, destination: args.destination, date: args.date, passengers: pax, cabin, sort, page, pages,
    per_page: PER_PAGE, total: rows.length, items: rows.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    facets: {carriers: facet('carriers', x => x.carrier.id, x => x.carrier.name), stops: facet('stops', x => x.stops, x => x.stops ? '1 stop' : 'Nonstop')}};
}

function itinerary(data, args, now) {
  const segs = F.parseItinerary(data, args.itinerary_id), pax = paxOf(args.passengers);
  checkParty(pax);
  const out = summary(data, segs, pax, args.cabin || 'economy', now);
  // every cabin's families, so the page can show what each permits
  out.all_offers = ['economy', 'business'].flatMap(c => offers(data, segs, pax, c, now));
  return {itinerary: out, passengers: pax};
}

module.exports = {search, itinerary, paxOf, checkParty, PER_PAGE, WINDOWS};
