// OpenStay's pages. Every page is MCP reads through the Host's Agent bridge; every form is one MCP write with the
// version last read and a request id. No business data is kept in the browser.
import {el} from '/shared/client.js';

const S = {csrf: '', version: null, cities: [], cityViews: {}, account: null, pageCity: null};
const app = document.querySelector('#app');
const ERR = {nights_unavailable: 'Those nights are taken', min_nights_unmet: 'Too short', max_nights_exceeded: 'Too long',
  over_capacity: 'Too many guests', pets_not_allowed: 'No pets', invalid_dates: 'Check the dates', adults_required: 'An adult is needed',
  request_required: 'Request to book', price_changed: 'The price changed', preview_expired: 'This review expired',
  preview_used: 'Already booked', payment_declined: 'Payment declined', verification_required: 'Verification needed',
  verification_failed: 'Wrong code', permission_denied: 'Not allowed', stale_version: 'Something changed in another window', not_found: 'Not found'};

// ---------------------------------------------------------------- transport
async function request(url, method = 'GET', body) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': S.csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(body)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.version) S.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code: r.status});
  return r;
}
// One write per action. A lost reply is retried with the same request id; a stale version is reloaded and the action
// tried once more as a new request.
async function write(name, args) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const req = {...args, expected_version: S.version, request_id: 'gui-' + crypto.randomUUID()};
    try {
      try { return await call(name, req); }
      catch (e) { if (e.code) throw e; return await call(name, req); }
    } catch (e) {
      if (e.code === 'stale_version' && attempt === 0) { await call('openstay.account.get'); continue; }
      throw e;
    }
  }
}

// ---------------------------------------------------------------- formatting
const CUR = {USD: '$', GBP: '£', EUR: '€'};
const group3 = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const money = (m, c) => (m < 0 ? '-' : '') + CUR[c] + group3(String(Math.floor(Math.abs(m) / 100))) + '.' + String(Math.abs(m) % 100).padStart(2, '0');
const whole = (m, c) => CUR[c] + group3(String(Math.round(m / 100)));
const plural = (n, w, ws = w + 's') => n + ' ' + (n === 1 ? w : ws);
const day = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
const dayShort = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'});
const monthName = ym => new Date(ym + '-15T12:00:00Z').toLocaleDateString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'});
function span(a, b) {
  if (!a || !b) return '';
  return a.slice(0, 7) === b.slice(0, 7) ? `${dayShort(a)} – ${Number(b.slice(8))}, ${b.slice(0, 4)}` : `${dayShort(a)} – ${day(b)}`;
}
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nightsOf = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const when = (iso, zone = 'America/Los_Angeles') => new Date(iso).toLocaleString('en-US', {month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone});
const ROOM = {'Entire home/apt': 'Entire home', 'Private room': 'Private room', 'Shared room': 'Shared room', 'Hotel room': 'Hotel room'};
const GLYPH = {'Entire home/apt': '⌂', 'Private room': '◧', 'Shared room': '◫', 'Hotel room': '▦'};
const guestText = g => [plural((g.adults || 0) + (g.children || 0), 'guest'), g.infants ? plural(g.infants, 'infant') : null,
  g.pets ? plural(g.pets, 'pet') : null].filter(Boolean).join(', ');
const go = h => { location.hash = h; };
const q = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length))
  .map(([k, v]) => k + '=' + encodeURIComponent(Array.isArray(v) ? v.join(',') : v)).join('&');
function hue(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
// a drawn picture of a listing: a colour taken from its id, the room-type mark and a label; no photograph is used
function pic(id, roomType, label, shift = 0, cls = '') {
  const d = el('div', {class: 'os-pic ' + cls, 'aria-hidden': 'true'}, el('span', {class: 'g'}, GLYPH[roomType] || '⌂'), label ? el('span', {class: 'l'}, label) : null);
  const h = (hue(id) + shift) % 360;
  d.style.setProperty('background', `linear-gradient(135deg, hsl(${h} 42% 56%), hsl(${(h + 40) % 360} 46% 38%))`);
  return d;
}
const stars = r => (r ? '★ ' + r.toFixed(2) : 'New');

// the stay in the address: dates and the party
function stayFrom(p) {
  const n = k => Number(p.get(k) || 0);
  return {checkin: p.get('checkin') || '', checkout: p.get('checkout') || '',
    guests: {adults: Math.max(1, Number(p.get('adults') || 1)), children: n('children'), infants: n('infants'), pets: n('pets')}};
}
const stayQuery = s => ({checkin: s.checkin, checkout: s.checkout, adults: s.guests.adults, children: s.guests.children || undefined,
  infants: s.guests.infants || undefined, pets: s.guests.pets || undefined});
const stayArgs = s => (s.checkin && s.checkout ? {checkin: s.checkin, checkout: s.checkout} : {});

// ---------------------------------------------------------------- frame
const status = el('p', {class: 'os-status', role: 'status', 'aria-live': 'polite'});
function say(text, error) { status.textContent = text || ''; if (error) status.dataset.error = 'true'; else delete status.dataset.error; }
function fail(e) { say((ERR[e.code] ? ERR[e.code] + ': ' : '') + e.message, true); }
const after = [];

function header(p) {
  const s = stayFrom(p);
  const here = p.get('city') || S.pageCity || '';
  const city = el('select', {'aria-label': 'Where', name: 'city'}, ...S.cities.map(c => el('option', {value: c.city_id, selected: c.city_id === here}, c.name)));
  const checkin = el('input', {type: 'date', name: 'checkin', 'aria-label': 'Check in', value: s.checkin});
  const checkout = el('input', {type: 'date', name: 'checkout', 'aria-label': 'Check out', value: s.checkout});
  const adults = el('input', {type: 'number', name: 'adults', min: 1, max: 16, 'aria-label': 'Adults', value: s.guests.adults});
  const children = el('input', {type: 'number', name: 'children', min: 0, max: 16, 'aria-label': 'Children', value: s.guests.children});
  const form = el('form', {class: 'os-searchbar', role: 'search', onsubmit: ev => {
    ev.preventDefault();
    go('#/s?' + q({city: city.value, checkin: checkin.value, checkout: checkout.value, adults: adults.value, children: Number(children.value) || undefined}));
  }}, el('label', {}, el('span', {}, 'Where'), city), el('label', {}, el('span', {}, 'Check in'), checkin),
  el('label', {}, el('span', {}, 'Check out'), checkout), el('label', {class: 'n'}, el('span', {}, 'Adults'), adults),
  el('label', {class: 'n'}, el('span', {}, 'Children'), children), el('button', {type: 'submit', class: 'os-go', 'aria-label': 'Search'}, 'Search'));
  return el('header', {class: 'os-top'}, el('a', {class: 'os-logo', href: '#/'}, el('span', {class: 'mark', 'aria-hidden': 'true'}, '⌂'), 'OpenStay'),
    form, el('nav', {class: 'os-links', 'aria-label': 'Account'}, el('a', {href: '#/trips'}, 'Trips'), el('a', {href: '#/account'}, 'Account'), el('a', {href: '#/help'}, 'Help')));
}

// ---------------------------------------------------------------- pages
async function home() {
  const types = Object.keys(ROOM);
  return [el('section', {class: 'os-hero'}, el('h1', {}, 'Find a place that fits everyone'),
    el('p', {}, 'Three cities, real calendars, and the whole price before you book.')),
  el('h2', {class: 'os-h2'}, 'Popular destinations'),
  el('div', {class: 'os-cities'}, ...S.cities.map(c => el('a', {class: 'os-city', href: '#/s?' + q({city: c.city_id})},
    pic(c.city_id, 'Entire home/apt', c.name, 0, 'wide'), el('b', {}, c.name), el('span', {}, `${c.country} · ${plural(c.listing_count, 'stay')} · prices in ${c.currency}`)))),
  el('h2', {class: 'os-h2'}, 'Browse by type'),
  el('div', {class: 'os-types'}, ...types.map(t => el('a', {class: 'os-type', href: '#/s?' + q({city: S.cities[0].city_id, room: t})}, el('span', {class: 'g'}, GLYPH[t]), ROOM[t])))];
}

const AMENITIES = [['wifi', 'Wifi'], ['kitchen', 'Kitchen'], ['washer', 'Washer'], ['dryer', 'Dryer'], ['ac', 'Air conditioning'],
  ['heating', 'Heating'], ['workspace', 'Dedicated workspace'], ['tv', 'TV'], ['parking', 'Free parking'], ['self_checkin', 'Self check-in'],
  ['crib', 'Crib'], ['patio', 'Patio or balcony'], ['elevator', 'Elevator'], ['step_free', 'Step-free access'], ['pets', 'Pets allowed'], ['long_term', 'Long term stays allowed']];

async function search(p) {
  const cityId = p.get('city') || S.cities[0].city_id, s = stayFrom(p);
  const list = k => (p.get(k) ? p.get(k).split(',').filter(Boolean) : []);
  const unit = k => (p.get(k) ? Number(p.get(k)) * 100 : undefined);
  const args = {city_id: cityId, ...stayArgs(s), guests: s.guests, sort: p.get('sort') || 'recommended', page: Number(p.get('page') || 1)};
  if (list('hood').length) args.neighbourhood_ids = list('hood');
  if (list('room').length) args.room_types = list('room');
  if (list('amenity').length) args.amenities = list('amenity');
  if (p.get('price_min')) args.price_min_minor = unit('price_min');
  if (p.get('price_max')) args.price_max_minor = unit('price_max');
  if (p.get('bedrooms')) args.bedrooms_min = Number(p.get('bedrooms'));
  if (p.get('beds')) args.beds_min = Number(p.get('beds'));
  if (p.get('instant')) args.instant_only = true;
  if (p.get('superhost')) args.superhost_only = true;
  const [r, cv] = await Promise.all([call('openstay.listings.search', args), S.cityViews[cityId] ? S.cityViews[cityId] : call('openstay.cities.get', {city_id: cityId})]);
  S.cityViews[cityId] = cv;
  const cur = r.city.currency, here = Object.fromEntries(p);
  const link = patch => '#/s?' + q({...here, page: undefined, ...patch});
  const toggle = (k, v) => { const now = list(k); return now.includes(v) ? now.filter(x => x !== v) : [...now, v]; };
  const check = (k, v, label, count) => el('label', {class: 'os-check'}, el('input', {type: 'checkbox', checked: list(k).includes(v),
    onchange: () => go(link({[k]: toggle(k, v)}))}), el('span', {}, label), count !== undefined ? el('small', {}, String(count)) : null);
  const priceMin = el('input', {type: 'number', min: 0, 'aria-label': 'Minimum nightly price', placeholder: 'Min', value: p.get('price_min') || ''});
  const priceMax = el('input', {type: 'number', min: 0, 'aria-label': 'Maximum nightly price', placeholder: 'Max', value: p.get('price_max') || ''});
  const filters = el('aside', {class: 'os-filters', 'aria-label': 'Filters'},
    el('h3', {}, 'Type of place'), ...r.facets.room_types.map(t => check('room', t.value, ROOM[t.value], t.count)),
    el('h3', {}, 'Nightly price (' + cur + ')'),
    el('form', {class: 'os-price', onsubmit: ev => { ev.preventDefault(); go(link({price_min: priceMin.value, price_max: priceMax.value})); }},
      priceMin, el('span', {}, '–'), priceMax, el('button', {type: 'submit', class: 'os-btn ghost'}, 'Apply')),
    el('h3', {}, 'Rooms and beds'),
    el('label', {class: 'os-row'}, 'Bedrooms', el('select', {'aria-label': 'Bedrooms', onchange: ev => go(link({bedrooms: ev.target.value}))},
      ...['', 1, 2, 3, 4].map(n => el('option', {value: n, selected: String(n) === (p.get('bedrooms') || '')}, n ? n + '+' : 'Any')))),
    el('label', {class: 'os-row'}, 'Beds', el('select', {'aria-label': 'Beds', onchange: ev => go(link({beds: ev.target.value}))},
      ...['', 1, 2, 3, 4, 5].map(n => el('option', {value: n, selected: String(n) === (p.get('beds') || '')}, n ? n + '+' : 'Any')))),
    el('h3', {}, 'Booking options'), check('instant', '1', 'Instant Book'), check('superhost', '1', 'Superhost'),
    el('h3', {}, 'Amenities'), ...AMENITIES.map(([k, label]) => check('amenity', k, label)),
    el('h3', {}, 'Neighbourhoods'), ...r.facets.neighbourhoods.map(n => check('hood', n.id, n.name, n.count)));
  const sort = el('select', {'aria-label': 'Sort by', onchange: ev => go(link({sort: ev.target.value}))},
    ...[['recommended', 'Recommended'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating_desc', 'Top rated'], ['reviews_desc', 'Most reviewed']]
      .map(([v, t]) => el('option', {value: v, selected: r.sort === v}, t)));
  const cards = r.items.map(i => el('article', {class: 'os-card', 'data-listing-id': i.listing_id,
    onmouseenter: () => mark(i.listing_id, true), onmouseleave: () => mark(i.listing_id, false)},
    el('a', {href: '#/rooms/' + i.listing_id + '?' + q(stayQuery(s)), class: 'os-card-link'},
      pic(i.listing_id, i.room_type, null), el('div', {class: 'os-card-body'},
        el('div', {class: 'os-card-top'}, el('b', {}, `${ROOM[i.room_type]} in ${i.neighbourhood.name}`), el('span', {class: 'os-rating'}, stars(i.rating))),
        el('div', {class: 't'}, i.title),
        el('div', {class: 'os-muted'}, [i.beds ? plural(i.beds, 'bed') : null, i.bedrooms ? plural(i.bedrooms, 'bedroom') : null, i.baths].filter(Boolean).join(' · ')),
        el('div', {class: 'os-tags'}, i.superhost ? el('span', {class: 'os-tag'}, 'Superhost') : null, i.instant_book ? el('span', {class: 'os-tag'}, 'Instant Book') : null),
        el('div', {class: 'os-price-line'}, el('b', {}, whole(i.nightly_minor, cur)), ' night',
          i.total_minor !== undefined ? el('span', {class: 'os-muted'}, ` · ${money(i.total_minor, cur)} total`) : null)))));
  // the map: neighbourhood outlines drawn on a canvas, and one button per result on this page
  const canvas = el('canvas', {class: 'os-map-canvas', 'aria-hidden': 'true'});
  const pins = el('div', {class: 'os-pins'}, ...r.map.pins.map(pin => {
    const item = r.items.find(i => i.listing_id === pin.listing_id);
    return el('button', {type: 'button', class: 'os-pin', 'data-listing-id': pin.listing_id, 'aria-label': `${item.title}, ${whole(pin.price_minor, cur)}`,
      onclick: () => { const c = document.querySelector(`.os-card[data-listing-id="${pin.listing_id}"]`); c.scrollIntoView({block: 'center'}); mark(pin.listing_id, true); }},
    whole(pin.price_minor, cur));
  }));
  const map = el('section', {class: 'os-map', 'aria-label': 'Map'}, canvas, pins);
  after.push(() => drawMap(canvas, pins, cv, r.map, new Set(list('hood'))));
  const pager = el('nav', {class: 'os-pager', 'aria-label': 'Pages'}, ...Array.from({length: r.pages}, (_, k) => k + 1)
    .map(n => n === r.page ? el('span', {class: 'on', 'aria-current': 'page'}, String(n)) : el('a', {href: link({page: n})}, String(n))));
  const heading = `${plural(r.total, 'stay')} in ${r.city.name}` + (r.checkin ? ` · ${span(r.checkin, r.checkout)}` : '') + ` · ${guestText(r.guests)}`;
  return [el('div', {class: 'os-search'}, filters,
    el('section', {class: 'os-results', 'aria-label': 'Results'}, el('div', {class: 'os-bar'}, el('h1', {}, heading), el('label', {}, 'Sort ', sort)),
      r.total ? el('div', {class: 'os-grid'}, ...cards) : el('div', {class: 'os-empty'}, el('h2', {}, 'No exact matches'),
        el('a', {href: '#/s?' + q({city: cityId, ...stayQuery(s)})}, 'Clear filters')), r.pages > 1 ? pager : null), map)];
}
function mark(id, on) {
  for (const x of document.querySelectorAll(`[data-listing-id="${id}"]`)) x.classList.toggle('hot', on);
}
function drawMap(canvas, pins, cv, map, selected) {
  const W = canvas.clientWidth, H = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
  if (!W || !H) return;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const b = map.bounds, kx = Math.cos(((b.north + b.south) / 2) * Math.PI / 180);
  const sx = (b.east - b.west) * kx, sy = b.north - b.south, pad = 28, s = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
  const ox = (W - sx * s) / 2, oy = (H - sy * s) / 2;
  const xy = (lat, lng) => [ox + (lng - b.west) * kx * s, oy + (b.north - lat) * s];
  c.fillStyle = '#eef3f2'; c.fillRect(0, 0, W, H);
  c.font = '11px system-ui, sans-serif'; c.textAlign = 'center';
  for (const n of cv.neighbourhoods) {
    let cx = 0, cy = 0, k = 0;
    for (const poly of n.geometry.coordinates) {
      c.beginPath();
      poly[0].forEach(([lng, lat], i) => { const [x, y] = xy(lat, lng); if (i) c.lineTo(x, y); else c.moveTo(x, y); cx += x; cy += y; k++; });
      c.closePath();
      c.fillStyle = selected.has(n.id) ? '#cfe5e1' : '#f8f4ec'; c.fill();
      c.strokeStyle = '#7fb3aa'; c.lineWidth = 1; c.stroke();
    }
    c.fillStyle = '#4b6964'; c.fillText(n.name, cx / k, cy / k);
  }
  for (const pin of pins.children) {
    const p = map.pins.find(x => x.listing_id === pin.dataset.listingId), [x, y] = xy(p.position[0], p.position[1]);
    pin.style.left = x + 'px'; pin.style.top = y + 'px';
  }
}

async function listing(id, p) {
  const s = stayFrom(p);
  const v = await call('openstay.listings.get', {listing_id: id, ...stayArgs(s)});
  // other months come from the calendar tool when the visitor pages through them
  if (p.get('month')) v.calendar = (await call('openstay.calendar.get', {listing_id: id, month: p.get('month'), months: 2})).months;
  const L = v.listing, cur = L.city.currency;
  S.pageCity = L.city.city_id;
  const quote = s.checkin && s.checkout ? await call('openstay.stays.quote', {listing_id: id, checkin: s.checkin, checkout: s.checkout, guests: s.guests}) : null;
  const here = q({...stayQuery(s)});
  const pickDay = ymd => {
    // the first click picks check-in, the second check-out; a click before check-in starts again
    if (!s.checkin || s.checkout || ymd <= s.checkin) go(`#/rooms/${id}?` + q({...stayQuery({...s, checkin: ymd, checkout: ''}), month: p.get('month')}));
    else go(`#/rooms/${id}?` + q({...stayQuery({...s, checkout: ymd}), month: p.get('month')}));
  };
  const months = v.calendar.map(m => el('div', {class: 'os-month'}, el('h4', {}, monthName(m.month)),
    el('div', {class: 'os-days'}, ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => el('span', {class: 'dow'}, d)),
      ...Array.from({length: new Date(m.month + '-01T12:00:00Z').getUTCDay()}, () => el('span', {})),
      ...m.days.map(d => {
        const inStay = s.checkin && s.checkout && d.date >= s.checkin && d.date < s.checkout;
        const cls = ['os-day', d.available ? 'free' : 'taken', d.past ? 'past' : '', inStay ? 'in' : '', d.date === s.checkin ? 'start' : '', d.date === s.checkout ? 'end' : ''].join(' ');
        const canEnd = s.checkin && !s.checkout && d.date > s.checkin;
        return el('button', {type: 'button', class: cls, 'data-date': d.date, disabled: !(d.available || canEnd) || d.past,
          'aria-label': `${day(d.date)}, ${d.available ? 'available' : 'not available'}, minimum stay ${plural(d.min_nights, 'night')}`,
          onclick: () => pickDay(d.date)}, String(Number(d.date.slice(8))));
      }))));
  const firstMonth = v.calendar[0].month;
  const shift = k => { const [y, mo] = firstMonth.split('-').map(Number), t = y * 12 + mo - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
  const minNote = s.checkin ? v.calendar.flatMap(m => m.days).find(d => d.date === s.checkin) : null;
  const KEY = [/wifi/i, /^kitchen$/i, /washer/i, /dedicated workspace/i, /air conditioning|central air/i, /heating/i, /\btv\b/i, /free (street )?parking/i, /self check-in/i, /crib/i, /elevator/i, /patio|balcony/i];
  const rank = a => { const i = KEY.findIndex(re => re.test(a)); return i < 0 ? 99 : i; };
  const shown = el('div', {class: 'os-amen'}, ...L.amenities.flatMap(g => g.items).sort((a, b) => rank(a) - rank(b)).slice(0, 10).map(a => el('div', {}, '✓ ' + a)));
  const all = el('div', {class: 'os-amen-all', hidden: true}, ...L.amenities.map(g => el('div', {}, el('h4', {}, g.group), ...g.items.map(a => el('div', {}, '✓ ' + a)))));
  const adults = el('input', {type: 'number', min: 1, max: 16, value: s.guests.adults, 'aria-label': 'Adults on this stay'});
  const children = el('input', {type: 'number', min: 0, max: 16, value: s.guests.children, 'aria-label': 'Children on this stay'});
  const infants = el('input', {type: 'number', min: 0, max: 5, value: s.guests.infants, 'aria-label': 'Infants on this stay'});
  const pets = el('input', {type: 'number', min: 0, max: 5, value: s.guests.pets, 'aria-label': 'Pets on this stay'});
  const ci = el('input', {type: 'date', value: s.checkin, 'aria-label': 'Check-in date'}), co = el('input', {type: 'date', value: s.checkout, 'aria-label': 'Check-out date'});
  const update = () => go(`#/rooms/${id}?` + q(stayQuery({checkin: ci.value, checkout: co.value, guests: {adults: Number(adults.value) || 1,
    children: Number(children.value) || 0, infants: Number(infants.value) || 0, pets: Number(pets.value) || 0}})));
  for (const x of [ci, co, adults, children, infants, pets]) x.addEventListener('change', update);
  const box = el('aside', {class: 'os-book', 'aria-label': 'Book'},
    el('div', {class: 'os-book-price'}, el('b', {}, whole(L.nightly_minor, cur)), ' night'),
    el('div', {class: 'os-book-grid'}, el('label', {}, el('span', {}, 'Check-in'), ci), el('label', {}, el('span', {}, 'Check-out'), co),
      el('label', {}, el('span', {}, 'Adults'), adults), el('label', {}, el('span', {}, 'Children'), children),
      el('label', {}, el('span', {}, 'Infants'), infants), el('label', {}, el('span', {}, 'Pets'), pets)),
    quote && quote.problems.length ? el('ul', {class: 'os-problems', role: 'alert'}, ...quote.problems.map(x => el('li', {'data-code': x.code}, x.message))) : null,
    quote && quote.quote ? el('table', {class: 'os-lines'}, el('tbody', {}, ...quote.quote.lines.map(x => el('tr', {'data-code': x.code}, el('td', {}, x.label), el('td', {}, money(x.amount_minor, cur)))),
      el('tr', {class: 'total'}, el('td', {}, quote.quote.total_label), el('td', {}, money(quote.quote.total_minor, cur))))) : el('p', {class: 'os-muted'}, 'Add dates for prices'),
    L.instant_book ? el('button', {type: 'button', class: 'os-btn', id: 'reserve', disabled: !(quote && quote.bookable), onclick: async ev => {
      ev.target.disabled = true;
      try {
        const r = await write('openstay.bookings.preview', {listing_id: id, checkin: s.checkin, checkout: s.checkout, guests: s.guests});
        go(`#/book/${id}?` + q({...stayQuery(s), pv: r.preview.preview_id}));
      } catch (e) { fail(e); ev.target.disabled = false; }
    }}, 'Reserve') : el('button', {type: 'button', class: 'os-btn', disabled: true}, 'Request to book (not in this version)'),
    el('p', {class: 'os-muted os-center'}, L.instant_book ? 'Instant Book · You won\'t be charged yet' : 'This host reviews each request'));
  const h = v.host;
  return [el('h1', {class: 'os-title'}, L.title),
    el('p', {class: 'os-sub'}, el('span', {class: 'os-rating'}, stars(L.rating)), ` · ${plural(L.number_of_reviews, 'review')} · ${L.neighbourhood.name}, ${L.city.name}`),
    el('div', {class: 'os-gallery'}, pic(L.listing_id, L.room_type, null, 0, 'big'), ...[40, 80, 120, 160].map(k => pic(L.listing_id, L.room_type, null, k))),
    el('div', {class: 'os-listing'}, el('div', {},
      el('section', {class: 'os-sec'}, el('h2', {}, `${L.property_type} hosted by ${h.name}`),
        el('p', {}, [plural(L.accommodates, 'guest'), L.bedrooms ? plural(L.bedrooms, 'bedroom') : null, L.beds ? plural(L.beds, 'bed') : null, L.baths].filter(Boolean).join(' · '))),
      el('section', {class: 'os-sec os-host'}, el('div', {class: 'os-avatar'}, h.name[0]), el('div', {}, el('b', {}, h.name), h.superhost ? el('span', {class: 'os-tag'}, 'Superhost') : null,
        el('div', {class: 'os-muted'}, `${plural(h.years_hosting, 'year')} hosting · ${plural(h.listings_count, 'listing')} · responds ${h.responds_within} · ${h.response_rate_pct}% response rate`))),
      el('section', {class: 'os-sec'}, el('p', {}, L.summary)),
      el('section', {class: 'os-sec'}, el('h2', {}, 'What this place offers'), shown, el('button', {type: 'button', class: 'os-btn ghost', onclick: ev => { all.hidden = !all.hidden; ev.target.textContent = all.hidden ? `Show all ${L.amenity_count} amenities` : 'Show fewer'; }}, `Show all ${L.amenity_count} amenities`), all),
      el('section', {class: 'os-sec', id: 'calendar'}, el('h2', {}, s.checkin && s.checkout ? `${plural(nightsOf(s.checkin, s.checkout), 'night')} in ${L.neighbourhood.name}` : 'Select check-in date'),
        el('p', {class: 'os-muted'}, s.checkin ? span(s.checkin, s.checkout) + (minNote ? ` · minimum stay for this check-in: ${plural(minNote.min_nights, 'night')}` : '') : `Minimum stay ${plural(L.min_nights, 'night')}`),
        el('div', {class: 'os-cal-nav'}, el('a', {href: `#/rooms/${id}?` + q({...stayQuery(s), month: shift(-1)}), 'aria-label': 'Previous month'}, '‹'),
          el('a', {href: `#/rooms/${id}?` + q({...stayQuery(s), month: shift(1)}), 'aria-label': 'Next month'}, '›')),
        el('div', {class: 'os-cal'}, ...months)),
      el('section', {class: 'os-sec'}, el('h2', {}, 'House rules'), el('p', {}, `Check-in after ${L.house_rules.checkin_from} · Checkout before ${L.house_rules.checkout_by} · Quiet hours ${L.house_rules.quiet_hours.replace('-', '–')}`),
        el('p', {}, `${L.house_rules.pets ? 'Pets allowed' : 'No pets'} · No parties · No smoking · Up to ${plural(L.accommodates, 'guest')}`)),
      el('section', {class: 'os-sec'}, el('h2', {}, 'Cancellation policy'), el('p', {}, el('b', {}, `${v.cancellation_policy.name} (version ${v.cancellation_policy.version})`), ' ', v.cancellation_policy.summary),
        el('p', {class: 'os-muted'}, 'A booking keeps the version in force when it is made.')),
      el('section', {class: 'os-sec', id: 'reviews'}, el('h2', {}, `${stars(L.rating)} · ${plural(L.number_of_reviews, 'review')}`, ' ', el('span', {class: 'os-tag'}, 'Review text is synthetic')),
        el('div', {class: 'os-reviews'}, ...v.reviews.map(r => el('article', {class: 'os-review'}, el('div', {class: 'os-avatar small'}, r.reviewer[0]),
          el('div', {}, el('b', {}, r.reviewer), el('div', {class: 'os-muted'}, `${'★'.repeat(r.stars)} · ${new Date(r.date + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'})}`), el('p', {}, r.text))))))),
    box)];
}

async function book(id, p) {
  const s = stayFrom(p), pv = p.get('pv');
  const [v, quote, acct] = await Promise.all([call('openstay.listings.get', {listing_id: id, ...stayArgs(s)}),
    call('openstay.stays.quote', {listing_id: id, checkin: s.checkin, checkout: s.checkout, guests: s.guests}), call('openstay.account.get')]);
  S.account = acct;
  const L = v.listing, cur = L.city.currency, Q = quote.quote;
  S.pageCity = L.city.city_id;
  const methods = acct.payment_methods, chosen = methods.find(m => m.default) || methods[0];
  const code = el('input', {name: 'verification', inputmode: 'numeric', pattern: '\\d{6}', placeholder: '6-digit code', 'aria-label': 'Verification code'});
  const codeRow = el('label', {class: 'os-code', hidden: !chosen.needs_verification}, 'Code from the card holder ', code);
  const radios = el('div', {role: 'radiogroup', 'aria-label': 'Pay with'}, ...methods.map(m => el('label', {class: 'os-choice'},
    el('input', {type: 'radio', name: 'pm', value: m.payment_method_id, checked: m === chosen, onchange: () => { codeRow.hidden = !m.needs_verification; }}),
    el('span', {}, el('b', {}, m.label), el('small', {class: 'os-muted', style: null}, `${m.holder} · expires ${m.exp_month}/${m.exp_year}` + (m.needs_verification ? ' · the holder gets a code' : ''))))));
  const result = el('div', {class: 'os-result'});
  const again = () => el('button', {type: 'button', class: 'os-btn ghost', id: 'review-again', onclick: async () => {
    try { const r = await write('openstay.bookings.preview', {listing_id: id, checkin: s.checkin, checkout: s.checkout, guests: s.guests});
      go(`#/book/${id}?` + q({...stayQuery(s), pv: r.preview.preview_id})); } catch (e) { fail(e); }
  }}, 'Review the stay again');
  const pay = el('button', {type: 'button', class: 'os-btn', id: 'confirm-pay', onclick: async ev => {
    ev.target.disabled = true;
    const pm = document.querySelector('input[name=pm]:checked').value;
    try {
      const r = await write('openstay.bookings.confirm', {preview_id: pv, payment_method_id: pm, ...(code.value ? {verification_code: code.value} : {})});
      go('#/trips/' + r.booking_id + '?booked=1');
    } catch (e) {
      fail(e);
      if (['verification_required', 'verification_failed', 'payment_declined'].includes(e.code)) { ev.target.disabled = false; return; }
      result.replaceChildren(el('p', {class: 'os-err'}, (ERR[e.code] || 'Not booked') + ': ' + e.message), el('p', {class: 'os-muted'}, 'Nothing was charged.'), again());
    }
  }}, 'Confirm and pay');
  return [el('h1', {class: 'os-title'}, 'Confirm and pay'),
    el('div', {class: 'os-listing'}, el('div', {},
      el('section', {class: 'os-sec'}, el('h2', {}, 'Your trip'), el('p', {}, el('b', {}, 'Dates '), span(s.checkin, s.checkout), ' ', el('a', {href: `#/rooms/${id}?` + q(stayQuery(s))}, 'Edit')),
        el('p', {}, el('b', {}, 'Guests '), guestText(s.guests))),
      el('section', {class: 'os-sec'}, el('h2', {}, 'Pay with'), radios, codeRow),
      el('section', {class: 'os-sec'}, el('h2', {}, 'Cancellation policy'), el('p', {}, el('b', {}, `${quote.cancellation_policy.name} (version ${quote.cancellation_policy.version})`), ' ', quote.cancellation_policy.summary)),
      el('section', {class: 'os-sec'}, el('p', {class: 'os-muted'}, `By selecting Confirm and pay you agree to the house rules: check-in after ${L.house_rules.checkin_from}, checkout before ${L.house_rules.checkout_by}, local time in ${L.city.name}.`), pay, result)),
    el('aside', {class: 'os-book'}, el('div', {class: 'os-book-head'}, pic(id, L.room_type, null, 0, 'thumb'), el('div', {}, el('b', {}, L.title), el('div', {class: 'os-muted'}, `${ROOM[L.room_type]} · ${stars(L.rating)}`))),
      el('h3', {}, 'Price details'), Q ? el('table', {class: 'os-lines'}, el('tbody', {}, ...Q.lines.map(x => el('tr', {'data-code': x.code}, el('td', {}, x.label), el('td', {}, money(x.amount_minor, cur)))),
        el('tr', {class: 'total'}, el('td', {}, Q.total_label), el('td', {}, money(Q.total_minor, cur))))) : null,
      quote.problems.length ? el('ul', {class: 'os-problems', role: 'alert'}, ...quote.problems.map(x => el('li', {}, x.message))) : null))];
}

function tripCard(t) {
  return el('a', {class: 'os-trip', href: '#/trips/' + t.booking_id, 'data-booking-id': t.booking_id}, pic(t.listing.listing_id, t.listing.room_type, null, 0, 'thumb'),
    el('div', {}, el('b', {}, t.listing.city), el('div', {}, t.listing.title), el('div', {class: 'os-muted'}, `${span(t.checkin, t.checkout)} · ${guestText(t.guests)}`),
      el('span', {class: 'os-tag ' + t.stage}, {upcoming: 'Upcoming', in_progress: 'Checked in', completed: 'Completed', cancelled: 'Cancelled'}[t.stage])));
}
async function tripsPage() {
  const r = await call('openstay.trips.list', {limit: 50});
  const part = (title, stages) => { const xs = r.trips.filter(t => stages.includes(t.stage)); return xs.length ? [el('h2', {class: 'os-h2'}, title), el('div', {class: 'os-trips'}, ...xs.map(tripCard))] : []; };
  return [el('h1', {class: 'os-title'}, 'Trips'), ...part('Upcoming', ['in_progress', 'upcoming']), ...part('Where you\'ve been', ['completed']), ...part('Cancelled', ['cancelled'])];
}
async function tripPage(id, p) {
  const t = (await call('openstay.trips.get', {booking_id: id})).trip, Q = t.quote, cur = Q.currency;
  S.pageCity = t.listing.city_id;
  return [p.get('booked') ? el('section', {class: 'os-banner', role: 'alert'}, el('h2', {}, 'Your booking is confirmed'), el('p', {}, `Booking ${t.booking_id}. A confirmation will be sent to your email.`)) : null,
    el('h1', {class: 'os-title'}, t.listing.title), el('p', {class: 'os-sub'}, `${t.listing.neighbourhood}, ${t.listing.city} · hosted by ${t.listing.host} · `, el('span', {class: 'os-tag ' + t.stage}, t.stage.replace('_', ' ')),
      ' · ', el('a', {href: '#/rooms/' + t.listing.listing_id}, 'View listing')),
    el('div', {class: 'os-listing'}, el('div', {},
      el('section', {class: 'os-sec'}, el('h2', {}, 'Reservation'), el('table', {class: 'os-facts'}, el('tbody', {},
        el('tr', {}, el('th', {}, 'Booking'), el('td', {}, t.booking_id)), el('tr', {}, el('th', {}, 'Check-in'), el('td', {}, `${day(t.checkin)}, after ${t.checkin_from}`)),
        el('tr', {}, el('th', {}, 'Checkout'), el('td', {}, `${day(t.checkout)}, before ${t.checkout_by}`)), el('tr', {}, el('th', {}, 'Guests'), el('td', {}, guestText(t.guests))),
        el('tr', {}, el('th', {}, 'Booked'), el('td', {}, `${when(t.created_at)} Pacific by ${t.booked_by}`)), el('tr', {}, el('th', {}, 'Paid with'), el('td', {}, t.payment_label)),
        el('tr', {}, el('th', {}, 'Cancellation'), el('td', {}, `${t.policy.name}, version ${t.policy.version}: ${t.policy.summary}`))))),
      t.cancellation ? el('section', {class: 'os-sec'}, el('h2', {}, 'Cancelled'), el('p', {}, `By the ${t.cancellation.by} on ${when(t.cancellation.at)} Pacific. ${t.cancellation.rule}: ${money(t.cancellation.refund_minor, cur)}.`),
        ...t.refunds.map(r => el('p', {class: 'os-muted'}, `Refund of ${money(r.amount_minor, cur)} posted ${when(r.at)} Pacific`))) : null,
      t.guest_review ? el('section', {class: 'os-sec'}, el('p', {}, `You reviewed this stay: ${'★'.repeat(t.guest_review.stars)} on ${when(t.guest_review.written_at)} Pacific`)) : null),
    el('aside', {class: 'os-book'}, el('h3', {}, 'Price details'), el('table', {class: 'os-lines'}, el('tbody', {}, ...Q.lines.map(x => el('tr', {'data-code': x.code}, el('td', {}, x.label), el('td', {}, money(x.amount_minor, cur)))),
      el('tr', {class: 'total'}, el('td', {}, Q.total_label), el('td', {}, money(Q.total_minor, cur))))),
      el('p', {class: 'os-muted'}, `Charged ${t.charges.map(c => money(c.amount_minor, cur)).join(', ')}`)))];
}
async function accountPage() {
  const a = await call('openstay.account.get'); S.account = a;
  return [el('h1', {class: 'os-title'}, 'Account'), el('div', {class: 'os-cols'},
    el('section', {class: 'os-sec'}, el('h2', {}, 'Travellers'), ...a.people.map(x => el('p', {}, el('b', {}, x.name), ` · ${x.role} · ${x.age_group}`))),
    el('section', {class: 'os-sec'}, el('h2', {}, 'Payment methods'), ...a.payment_methods.map(m => el('p', {}, el('b', {}, m.label), ` · ${m.holder} · expires ${m.exp_month}/${m.exp_year}${m.default ? ' · default' : ''}`))))];
}
async function help() {
  const r = await call('openstay.policies.get');
  return [el('h1', {class: 'os-title'}, 'How OpenStay works'), el('section', {class: 'os-sec'}, el('h2', {}, 'Rules'), el('ul', {}, ...r.rules.map(x => el('li', {}, x)))),
    el('section', {class: 'os-sec'}, el('h2', {}, 'Taxes by city'), el('ul', {}, ...r.taxes.map(t => el('li', {}, `${t.name} (${t.currency}): ${t.label}`)))),
    el('section', {class: 'os-sec'}, el('h2', {}, 'Cancellation policies'), ...r.cancellation_policies.map(p => el('div', {class: 'os-policy'}, el('b', {}, `${p.name}, version ${p.version} (from ${day(p.effective_from)})`),
      el('p', {}, p.summary), ...p.earlier_versions.map(e => el('p', {class: 'os-muted'}, `Version ${e.version} (from ${day(e.effective_from)}): ${e.summary}`)))))];
}

// ---------------------------------------------------------------- routing
// Only the newest draw is shown: a slow page read that finishes after a later navigation is dropped.
let drawing = 0;
async function draw(clearStatus = true) {
  const seq = ++drawing, hash = location.hash;
  const [route, query] = (hash.slice(1) || '/').split('?'), p = new URLSearchParams(query || '');
  const parts = route.split('/').filter(Boolean);
  if (clearStatus) say('');
  app.setAttribute('aria-busy', 'true');
  after.length = 0;
  S.pageCity = null;
  let body;
  try {
    if (!parts.length) body = await home();
    else if (parts[0] === 's') body = await search(p);
    else if (parts[0] === 'rooms') body = await listing(parts[1], p);
    else if (parts[0] === 'book') body = await book(parts[1], p);
    else if (parts[0] === 'trips' && parts[1]) body = await tripPage(parts[1], p);
    else if (parts[0] === 'trips') body = await tripsPage();
    else if (parts[0] === 'account') body = await accountPage();
    else if (parts[0] === 'help') body = await help();
    else body = [el('p', {}, 'Page not found. '), el('a', {href: '#/'}, 'OpenStay home')];
  } catch (e) { fail(e); body = [el('p', {}, 'This page could not be loaded.')]; }
  if (seq !== drawing) return;
  app.replaceChildren(header(p), el('main', {class: 'os-main' + (parts[0] === 's' ? ' wide' : '')}, status, ...[].concat(body).filter(Boolean)),
    el('footer', {class: 'os-foot'}, 'OpenStay is a synthetic rental site for research. Nothing is booked or paid. Listing data from Inside Airbnb (CC BY 4.0); names, titles and review text are generated.'));
  for (const fn of after) fn();
  document.title = (document.querySelector('h1')?.textContent || 'OpenStay') + ' · OpenStay';
  app.dataset.route = hash;
  app.setAttribute('aria-busy', 'false');
}

(async () => {
  document.body.dataset.app = 'openstay';
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/'); ({csrf: S.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: S.csrf} = await request('/session'));
    S.cities = (await call('openstay.cities.list')).cities;
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); draw(); });
    // coming back to the tab re-reads the page, except while paying, where it would throw away the choices being made
    window.addEventListener('focus', () => { if (!location.hash.startsWith('#/book')) draw(false); });
    window.addEventListener('resize', () => { if (location.hash.startsWith('#/s')) draw(false); });
    await draw();
  } catch (e) { app.replaceChildren(el('p', {class: 'os-err'}, e.message)); }
})();
