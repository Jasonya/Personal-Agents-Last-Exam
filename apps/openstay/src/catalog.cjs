'use strict';
// Cities, search with its map, listing pages and calendars. Reads only: nothing here changes state.
const T = require('./time.cjs');
const S = require('./stay.cjs');
const P = require('./policies.cjs');
const {fail} = require('./domain-utils.cjs');
const {reviewsFor} = require('./reviews.cjs');

const PER_PAGE = 18;
const SORTS = ['recommended', 'price_asc', 'price_desc', 'rating_desc', 'reviews_desc'];
const ROOM_TYPES = ['Entire home/apt', 'Private room', 'Shared room', 'Hotel room'];
// A filter matches when any amenity of the listing contains one of its patterns, unless an exclusion also matches
const AMENITY_FILTERS = [
  ['wifi', 'Wifi', [/wifi/i]], ['kitchen', 'Kitchen', [/kitchen/i], /kitchenette/i], ['washer', 'Washer', [/washer/i]],
  ['dryer', 'Dryer', [/dryer/i], /hair dryer/i], ['ac', 'Air conditioning', [/air conditioning/i, /\bac -/i, /central air/i]],
  ['heating', 'Heating', [/heating/i]], ['workspace', 'Dedicated workspace', [/dedicated workspace/i]], ['tv', 'TV', [/\btv\b/i]],
  ['parking', 'Free parking', [/free parking/i, /free street parking/i]], ['pool', 'Pool', [/pool/i], /pool table/i],
  ['hot_tub', 'Hot tub', [/hot tub/i]], ['gym', 'Gym', [/\bgym\b/i, /exercise equipment/i]], ['ev', 'EV charger', [/ev charger/i]],
  ['crib', 'Crib', [/\bcrib\b/i]], ['patio', 'Patio or balcony', [/patio/i, /balcony/i]], ['self_checkin', 'Self check-in', [/self check-in/i]],
  ['pets', 'Pets allowed', [/pets allowed/i]], ['elevator', 'Elevator', [/elevator/i]], ['breakfast', 'Breakfast', [/breakfast/i]],
  ['fireplace', 'Indoor fireplace', [/fireplace/i]], ['step_free', 'Step-free access', [/step-free/i, /single level home/i]],
  ['long_term', 'Long term stays allowed', [/long term stays allowed/i]]
].map(([key, label, patterns, not]) => ({key, label, patterns, not}));
const hasAmenity = (l, f) => l.amenities.some(a => f.patterns.some(p => p.test(a)) && !(f.not && f.not.test(a)));
// How the listing page groups amenities
const GROUPS = [
  ['Bathroom', /bath|shower|hair dryer|shampoo|conditioner|body soap|hot water$/i],
  ['Bedroom and laundry', /washer|dryer|hanger|bed linens|pillows|iron|clothing storage|blackout|drying rack|essentials/i],
  ['Entertainment', /\btv\b|sound system|books|game|piano|record player|streaming/i],
  ['Family', /crib|high chair|children|baby|babysitter|outlet covers|window guards|board games/i],
  ['Heating and cooling', /heating|air conditioning|\bac -|fan|fireplace/i],
  ['Home safety', /smoke alarm|carbon monoxide|fire extinguisher|first aid|lock|security|camera/i],
  ['Internet and office', /wifi|ethernet|workspace/i],
  ['Kitchen and dining', /kitchen|refrigerator|microwave|cooking|dishes|freezer|dishwasher|stove|oven|coffee|kettle|wine glasses|toaster|baking|dining|blender|rice maker|trash compactor/i],
  ['Location features', /waterfront|beach|lake|resort|private entrance|laundromat nearby/i],
  ['Outdoor', /patio|balcony|backyard|garden|outdoor|bbq|hammock|fire pit/i],
  ['Parking and facilities', /parking|elevator|gym|pool|hot tub|ev charger|single level|step-free/i],
  ['Services', /self check-in|keypad|lockbox|smart lock|host greets|luggage|long term|cleaning|breakfast|pets allowed/i]
];
function amenityGroups(l) {
  const out = new Map(GROUPS.map(([g]) => [g, []]));
  out.set('Other', []);
  for (const a of l.amenities) out.get((GROUPS.find(([, re]) => re.test(a)) || ['Other'])[0]).push(a);
  return [...out].filter(([, items]) => items.length).map(([group, items]) => ({group, items}));
}

function index(data) {
  const ix = {cities: new Map(), hoods: new Map(), hosts: new Map()};
  for (const c of data.catalog.cities) ix.cities.set(c.id, c);
  for (const h of data.catalog.neighbourhoods) ix.hoods.set(h.id, h);
  for (const h of data.catalog.hosts) ix.hosts.set(h.id, h);
  return ix;
}

const bathsLabel = l => l.bathrooms_text || (l.bathrooms ? `${l.bathrooms} bath${l.bathrooms === 1 ? '' : 's'}` : null);
function summary(data, ix, l, stay) {
  const c = ix.cities.get(l.city_id), h = ix.hosts.get(l.host_id), n = ix.hoods.get(l.neighbourhood_id);
  const out = {listing_id: l.id, title: l.title, property_type: l.property_type, room_type: l.room_type,
    city_id: l.city_id, neighbourhood: {id: n.id, name: n.name}, accommodates: l.accommodates, bedrooms: l.bedrooms,
    beds: l.beds, baths: bathsLabel(l), rating: l.rating, number_of_reviews: l.number_of_reviews,
    superhost: !!h.superhost, instant_book: !!l.instant_book, nightly_minor: l.nightly_minor, currency: c.currency,
    position: l.position};
  if (stay) {
    const q = S.quote(data, l, stay);
    out.nights = q.nights;
    out.total_minor = q.total_minor;
  }
  return out;
}

function bounds(hoods) {
  let lo = [90, 180], hi = [-90, -180];
  for (const h of hoods) for (const poly of h.geometry.coordinates) for (const [lng, lat] of poly[0]) {
    lo = [Math.min(lo[0], lat), Math.min(lo[1], lng)];
    hi = [Math.max(hi[0], lat), Math.max(hi[1], lng)];
  }
  return {south: lo[0], west: lo[1], north: hi[0], east: hi[1]};
}

function cities(data) {
  return data.catalog.cities.map(c => ({city_id: c.id, name: c.name, country: c.country, currency: c.currency, zone: c.zone,
    listing_count: data.catalog.listings.filter(l => l.city_id === c.id).length, data_date: c.data_date}));
}
function cityView(data, cityId) {
  const c = data.catalog.cities.find(x => x.id === cityId);
  if (!c) fail('not_found', 'Unknown city: ' + cityId);
  const hoods = data.catalog.neighbourhoods.filter(h => h.city_id === c.id);
  return {city: {city_id: c.id, name: c.name, country: c.country, currency: c.currency, zone: c.zone, center: c.center,
    data_date: c.data_date, tax: c.tax}, bounds: bounds(hoods),
    neighbourhoods: hoods.map(h => ({id: h.id, name: h.name, listing_count: data.catalog.listings.filter(l => l.neighbourhood_id === h.id).length,
      geometry: h.geometry}))};
}

function search(data, args, now) {
  const ix = index(data), c = ix.cities.get(args.city_id);
  if (!c) fail('not_found', 'Unknown city: ' + args.city_id);
  const sort = args.sort || 'recommended';
  if (!SORTS.includes(sort)) fail('invalid_arguments', 'Sort must be one of ' + SORTS.join(', ') + '.');
  const hoodSet = new Set(args.neighbourhood_ids || []);
  for (const id of hoodSet) if (!ix.hoods.has(id) || ix.hoods.get(id).city_id !== c.id) fail('not_found', 'Unknown neighbourhood in ' + c.name + ': ' + id);
  const amen = (args.amenities || []).map(k => {
    const f = AMENITY_FILTERS.find(x => x.key === k);
    if (!f) fail('invalid_arguments', 'Unknown amenity filter: ' + k);
    return f;
  });
  const dated = !!(args.checkin || args.checkout);
  if (dated && (!args.checkin || !args.checkout)) fail('invalid_arguments', 'Give both check-in and check-out, or neither.');
  const guests = S.guestsOf(args.guests);
  const stay = dated ? {checkin: args.checkin, checkout: args.checkout, guests} : null;
  // every filter but the ones a facet counts over
  const base = (l, skip) => {
    if (l.city_id !== c.id) return false;
    if (skip !== 'hood' && hoodSet.size && !hoodSet.has(l.neighbourhood_id)) return false;
    if (skip !== 'room' && args.room_types && args.room_types.length && !args.room_types.includes(l.room_type)) return false;
    if (Number.isInteger(args.price_min_minor) && l.nightly_minor < args.price_min_minor) return false;
    if (Number.isInteger(args.price_max_minor) && l.nightly_minor > args.price_max_minor) return false;
    if (args.bedrooms_min && !(l.bedrooms >= args.bedrooms_min)) return false;
    if (args.beds_min && !(l.beds >= args.beds_min)) return false;
    if (args.instant_only && !l.instant_book) return false;
    if (args.superhost_only && !ix.hosts.get(l.host_id).superhost) return false;
    for (const f of amen) if (!hasAmenity(l, f)) return false;
    if (stay) return S.problems(data, l, stay, now).length === 0;
    return guests.adults + guests.children <= l.accommodates && (guests.pets === 0 || S.petsAllowed(l));
  };
  const rows = data.catalog.listings.filter(l => base(l)).map(l => summary(data, ix, l, stay));
  const price = r => (stay ? r.total_minor : r.nightly_minor);
  const score = r => (r.rating || 0) * Math.log(1 + r.number_of_reviews);
  const by = {
    recommended: (a, b) => score(b) - score(a), price_asc: (a, b) => price(a) - price(b), price_desc: (a, b) => price(b) - price(a),
    rating_desc: (a, b) => (b.rating ?? -1) - (a.rating ?? -1), reviews_desc: (a, b) => b.number_of_reviews - a.number_of_reviews
  }[sort];
  rows.sort((a, b) => by(a, b) || a.listing_id.localeCompare(b.listing_id));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)), page = Math.min(Math.max(1, args.page || 1), pages);
  const items = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const count = (skip, key) => {
    const m = new Map();
    for (const l of data.catalog.listings) if (base(l, skip)) m.set(key(l), (m.get(key(l)) || 0) + 1);
    return m;
  };
  const hoodCounts = count('hood', l => l.neighbourhood_id), roomCounts = count('room', l => l.room_type);
  const hoods = data.catalog.neighbourhoods.filter(h => h.city_id === c.id);
  return {city: {city_id: c.id, name: c.name, currency: c.currency, zone: c.zone}, checkin: args.checkin || null,
    checkout: args.checkout || null, guests, sort, page, pages, per_page: PER_PAGE, total: rows.length, items,
    facets: {neighbourhoods: hoods.map(h => ({id: h.id, name: h.name, count: hoodCounts.get(h.id) || 0})),
      room_types: ROOM_TYPES.map(t => ({value: t, count: roomCounts.get(t) || 0})).filter(x => x.count)},
    // the map shows exactly the listings on this page, so the map and the list cannot disagree
    map: {bounds: bounds(hoods), pins: items.map(i => ({listing_id: i.listing_id, position: i.position,
      price_minor: stay ? i.total_minor : i.nightly_minor}))}};
}

function host(ix, l) {
  const h = ix.hosts.get(l.host_id);
  return {host_id: h.id, name: h.name, superhost: !!h.superhost, identity_verified: !!h.identity_verified,
    years_hosting: h.years_hosting, listings_count: h.listings_count, lives_in: h.lives_in,
    response_rate_pct: h.response_rate_pct, responds_within: h.responds_within};
}

function calendar(data, l, month, months, now) {
  const today = S.todayAt(data, l, now), held = S.heldNights(data, l.id), out = [];
  for (let k = 0; k < months; k++) {
    const ym = T.addMonths(month, k), days = [];
    for (let d = 1; d <= T.daysInMonth(ym); d++) {
      const ymd = `${ym}-${T.pad(d)}`;
      days.push({date: ymd, past: ymd < today, available: ymd >= today && S.nightFree(data, l, ymd, held),
        min_nights: S.minNightsFor(l, ymd)});
    }
    out.push({month: ym, days});
  }
  return out;
}

function listingView(data, args, now) {
  const l = S.listing(data, args.listing_id), ix = index(data), c = ix.cities.get(l.city_id), n = ix.hoods.get(l.neighbourhood_id);
  const policy = P.current(data, l.policy_id, now);
  const month = args.month || (args.checkin ? T.monthOf(args.checkin) : T.monthOf(S.todayAt(data, l, now)));
  return {listing: {listing_id: l.id, title: l.title, summary: l.summary, property_type: l.property_type, room_type: l.room_type,
    city: {city_id: c.id, name: c.name, country: c.country, currency: c.currency, zone: c.zone},
    neighbourhood: {id: n.id, name: n.name}, position: l.position, accommodates: l.accommodates, bedrooms: l.bedrooms,
    beds: l.beds, baths: bathsLabel(l), rating: l.rating, ratings: l.ratings, number_of_reviews: l.number_of_reviews,
    reviews_last_12_months: l.reviews_last_12_months, instant_book: !!l.instant_book, nightly_minor: l.nightly_minor,
    cleaning_minor: l.cleaning_minor, min_nights: l.min_nights, max_nights: l.max_nights, house_rules: l.house_rules,
    amenities: amenityGroups(l), amenity_count: l.amenities.length},
  host: host(ix, l), cancellation_policy: P.describe(policy), reviews: reviewsFor(data, l),
  calendar: calendar(data, l, month, 2, now)};
}

module.exports = {PER_PAGE, SORTS, ROOM_TYPES, AMENITY_FILTERS, hasAmenity, amenityGroups, index, summary, cities, cityView,
  search, listingView, calendar, bathsLabel};
