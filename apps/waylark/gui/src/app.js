// Waylark's pages. Every page is MCP reads through the Host's Agent bridge; every form is one MCP write with the
// version last read and a request id. No business data is kept in the browser.
import {el} from '/shared/client.js';

const S = {csrf: '', version: null, airports: [], account: null};
const app = document.querySelector('#app');
const ERR = {seats_unavailable: 'Seats gone', price_changed: 'The fare changed', hold_expired: 'Hold expired', hold_not_active: 'Hold released',
  hold_used: 'Already booked', passengers_mismatch: 'Check the travellers', passenger_type_mismatch: 'Check the dates of birth',
  invalid_name: 'Check the names', invalid_birth_date: 'Check the dates of birth', document_required: 'Passport needed',
  document_rejected: 'Passport not accepted', fare_rules_changed: 'Fare rules changed', payment_declined: 'Payment declined',
  verification_required: 'Verification needed', verification_failed: 'Wrong code', departure_passed: 'Already departed',
  invalid_arguments: 'Check the search', not_found: 'Not found', permission_denied: 'Not allowed', stale_version: 'Something changed in another window'};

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
      if (e.code === 'stale_version' && attempt === 0) { await call('waylark.account.get'); continue; }
      throw e;
    }
  }
}

// ---------------------------------------------------------------- formatting
const usd = m => (m < 0 ? '-$' : '$') + String(Math.floor(Math.abs(m) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + String(Math.abs(m) % 100).padStart(2, '0');
const usd0 = m => '$' + String(Math.round(m / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const plural = (n, w, ws = w + 's') => n + ' ' + (n === 1 ? w : ws);
const dayLong = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
const dur = m => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
const when = (iso, zone) => new Date(iso).toLocaleString('en-US', {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: zone});
const go = h => { location.hash = h; };
const q = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length))
  .map(([k, v]) => k + '=' + encodeURIComponent(Array.isArray(v) ? v.join(',') : v)).join('&');
const ap = code => S.airports.find(a => a.code === code) || {code, city: code};
const partyText = p => [plural(p.adults, 'adult'), p.children ? plural(p.children, 'child', 'children') : null, p.infants ? plural(p.infants, 'infant') : null].filter(Boolean).join(', ');
const CHANGE = {not_allowed: 'No changes', fee: 'Change for a fee', free: 'Free changes'};
const REFUND = {none: 'No refund', credit: 'Airline credit', fee: 'Refund for a fee', full: 'Full refund'};
const SEAT = {paid: 'Seat choice for a fee', free: 'Free seat choice', included: 'Seat included'};

// ---------------------------------------------------------------- frame
const status = el('p', {class: 'wl-status', role: 'status', 'aria-live': 'polite'});
function say(text, error) { status.textContent = text || ''; if (error) status.dataset.error = 'true'; else delete status.dataset.error; }
function fail(e) { say((ERR[e.code] ? ERR[e.code] + ': ' : '') + e.message, true); }
function header() {
  return el('header', {class: 'wl-top'}, el('a', {class: 'wl-logo', href: '#/'}, el('span', {class: 'mark', 'aria-hidden': 'true'}, 'W'), 'Waylark'),
    el('nav', {class: 'wl-links', 'aria-label': 'Account'}, el('a', {href: '#/'}, 'Flights'), el('a', {href: '#/trips'}, 'My trips'),
      el('a', {href: '#/account'}, 'Travellers'), el('a', {href: '#/help'}, 'Help')));
}
const paxFrom = p => ({adults: Math.max(1, Number(p.get('adults') || 1)), children: Number(p.get('children') || 0), infants: Number(p.get('infants') || 0)});

// ---------------------------------------------------------------- pages
function searchForm(p) {
  const round = (p.get('ret') || '') !== '' || !p.get('date');
  const airports = sel => el('select', {'aria-label': sel === 'from' ? 'From' : 'To', name: sel},
    ...S.airports.map(a => el('option', {value: a.code, selected: a.code === (p.get(sel) || (sel === 'from' ? 'SFO' : 'JFK'))}, `${a.city} (${a.code})`)));
  const from = airports('from'), to = airports('to');
  const date = el('input', {type: 'date', 'aria-label': 'Depart', value: p.get('date') || ''});
  const ret = el('input', {type: 'date', 'aria-label': 'Return', value: p.get('ret') || ''});
  const type = el('select', {'aria-label': 'Trip type', onchange: () => { ret.disabled = type.value === 'ow'; }},
    el('option', {value: 'rt', selected: round}, 'Round trip'), el('option', {value: 'ow', selected: !round}, 'One way'));
  ret.disabled = !round;
  const n = (label, v, min) => el('input', {type: 'number', min, max: 9, 'aria-label': label, value: v});
  const pax = paxFrom(p), adults = n('Adults', pax.adults, 1), children = n('Children', pax.children, 0), infants = n('Infants', pax.infants, 0);
  const cabin = el('select', {'aria-label': 'Cabin'}, el('option', {value: 'economy', selected: p.get('cabin') !== 'business'}, 'Economy'),
    el('option', {value: 'business', selected: p.get('cabin') === 'business'}, 'Business'));
  return el('form', {class: 'wl-search', role: 'search', onsubmit: ev => {
    ev.preventDefault();
    go('#/flights?' + q({from: from.value, to: to.value, date: date.value, ret: type.value === 'rt' ? ret.value : '', adults: adults.value,
      children: Number(children.value) || undefined, infants: Number(infants.value) || undefined, cabin: cabin.value === 'business' ? 'business' : undefined}));
  }}, el('label', {}, el('span', {}, 'Trip'), type), el('label', {}, el('span', {}, 'From'), from), el('label', {}, el('span', {}, 'To'), to),
  el('label', {}, el('span', {}, 'Depart'), date), el('label', {}, el('span', {}, 'Return'), ret),
  el('label', {class: 'n'}, el('span', {}, 'Adults'), adults), el('label', {class: 'n'}, el('span', {}, 'Children'), children),
  el('label', {class: 'n'}, el('span', {}, 'Infants'), infants), el('label', {}, el('span', {}, 'Cabin'), cabin),
  el('button', {type: 'submit', class: 'wl-btn', 'aria-label': 'Search flights'}, 'Search'));
}

async function home(p) {
  const routes = [['SFO', 'JFK'], ['SFO', 'SEA'], ['SFO', 'LAS'], ['SFO', 'HNL'], ['SFO', 'NRT'], ['SFO', 'BOS']];
  return [el('section', {class: 'wl-hero'}, el('h1', {}, 'Flights, with every fee on its own line'), el('p', {}, 'Six airlines, fare families side by side, and seats held while you decide.'), searchForm(p)),
    el('h2', {class: 'wl-h2'}, 'From San Francisco'),
    el('div', {class: 'wl-routes'}, ...routes.map(([a, b]) => el('a', {class: 'wl-route', href: '#/flights?' + q({from: a, to: b, date: '2027-02-17', adults: 1})},
      el('b', {}, `${ap(a).city} → ${ap(b).city}`), el('span', {}, `${a} – ${b} · Wed, Feb 17`))))];
}

function legRow(s) {
  const nextDay = s.arrive_date !== s.date ? el('sup', {}, '+1') : null;
  return el('div', {class: 'wl-leg'}, el('div', {class: 't'}, el('b', {}, s.depart_local), el('span', {}, s.origin)),
    el('div', {class: 'mid'}, el('span', {}, dur(s.duration_min)), el('div', {class: 'line'}), el('span', {}, `${s.carrier_name} ${s.flight_id} · ${s.aircraft}`)),
    el('div', {class: 't'}, el('b', {}, s.arrive_local, nextDay), el('span', {}, s.destination)));
}
function fareMatrix(offers, onPick) {
  return el('table', {class: 'wl-fares'}, el('thead', {}, el('tr', {}, el('th', {}, ''), ...offers.map(o => el('th', {}, o.name, el('div', {class: 'wl-muted'}, o.cabin === 'business' ? 'Business' : 'Economy'))))),
    el('tbody', {},
      el('tr', {}, el('th', {}, 'Carry-on'), ...offers.map(o => el('td', {}, o.rules.carry_on ? 'Included' : 'Personal item only'))),
      el('tr', {}, el('th', {}, 'Checked bags'), ...offers.map(o => el('td', {}, o.rules.checked_bags ? plural(o.rules.checked_bags, 'bag') + ' included' : 'For a fee'))),
      el('tr', {}, el('th', {}, 'Seat'), ...offers.map(o => el('td', {}, SEAT[o.rules.seat_selection]))),
      el('tr', {}, el('th', {}, 'Changes'), ...offers.map(o => el('td', {}, CHANGE[o.rules.change] + (o.rules.change === 'fee' ? ` (${usd0(o.rules.change_fee_minor)})` : '')))),
      el('tr', {}, el('th', {}, 'Cancellation'), ...offers.map(o => el('td', {}, REFUND[o.rules.refund] + (o.rules.refund === 'fee' ? ` (less ${usd0(o.rules.refund_fee_minor)})` : '')))),
      el('tr', {}, el('th', {}, 'Rules version'), ...offers.map(o => el('td', {class: 'wl-muted'}, 'v' + o.version))),
      el('tr', {class: 'price'}, el('th', {}, 'Total'), ...offers.map(o => el('td', {}, el('b', {}, usd(o.total_minor)), el('div', {class: 'wl-muted'}, `${usd(o.per_adult_fare_minor)} fare per adult`),
        o.seats_left <= 4 ? el('div', {class: 'wl-left'}, o.seats_left ? `${o.seats_left} left` : 'Sold out') : null,
        el('button', {type: 'button', class: 'wl-btn small', 'data-family-id': o.family_id, disabled: !o.available, onclick: () => onPick(o)}, o.available ? 'Select' : 'Sold out'))))));
}

async function flights(p) {
  const pax = paxFrom(p), leg = p.get('leg') === 'back' ? 'back' : 'out';
  const from = leg === 'back' ? p.get('to') : p.get('from'), to = leg === 'back' ? p.get('from') : p.get('to');
  const date = leg === 'back' ? p.get('ret') : p.get('date');
  const list = k => (p.get(k) ? p.get(k).split(',').filter(Boolean) : []);
  const args = {origin: from, destination: to, date, passengers: pax, cabin: p.get('cabin') || 'economy', sort: p.get('sort') || 'price', page: Number(p.get('page') || 1)};
  if (p.get('stops') !== null && p.get('stops') !== '') args.max_stops = Number(p.get('stops'));
  if (list('carriers').length) args.carriers = list('carriers');
  if (list('windows').length) args.depart_windows = list('windows');
  if (p.get('bags')) args.bags_min = Number(p.get('bags'));
  const r = await call('waylark.flights.search', args);
  const here = Object.fromEntries(p), link = patch => '#/flights?' + q({...here, page: undefined, ...patch});
  const toggle = (k, v) => { const now = list(k); return now.includes(v) ? now.filter(x => x !== v) : [...now, v]; };
  const check = (k, v, label, extra) => el('label', {class: 'wl-check'}, el('input', {type: 'checkbox', checked: list(k).includes(v), onchange: () => go(link({[k]: toggle(k, v)}))}),
    el('span', {}, label), extra ? el('small', {}, extra) : null);
  const radio = (value, label, extra) => el('label', {class: 'wl-check'}, el('input', {type: 'radio', name: 'stops', checked: (p.get('stops') || '') === value, onchange: () => go(link({stops: value}))}),
    el('span', {}, label), extra ? el('small', {}, extra) : null);
  const stopsFacet = n => r.facets.stops.find(x => x.value === n);
  const filters = el('aside', {class: 'wl-filters', 'aria-label': 'Filters'},
    el('h3', {}, 'Stops'), radio('', 'Any'), radio('0', 'Nonstop only', stopsFacet(0) ? 'from ' + usd0(stopsFacet(0).from_minor) : null), radio('1', 'Up to 1 stop'),
    el('h3', {}, 'Airlines'), ...r.facets.carriers.map(c => check('carriers', c.value, c.name, 'from ' + usd0(c.from_minor))),
    el('h3', {}, 'Departure time'), ...[['early', 'Early (before 6 AM)'], ['morning', 'Morning (6 AM–noon)'], ['afternoon', 'Afternoon (noon–6 PM)'], ['evening', 'Evening (after 6 PM)']].map(([k, l]) => check('windows', k, l)),
    el('h3', {}, 'Bags'), el('label', {class: 'wl-check'}, el('input', {type: 'checkbox', checked: p.get('bags') === '1', onchange: ev => go(link({bags: ev.target.checked ? 1 : undefined}))}), el('span', {}, 'A checked bag included')));
  const sorts = el('div', {class: 'wl-sorts', role: 'tablist', 'aria-label': 'Sort'}, ...[['price', 'Cheapest'], ['duration', 'Fastest'], ['departure', 'Departs earliest'], ['arrival', 'Arrives earliest']]
    .map(([v, t]) => el('a', {role: 'tab', 'aria-selected': String(r.sort === v), class: r.sort === v ? 'on' : '', href: link({sort: v})}, t)));
  const pick = async (item, offer) => {
    if (p.get('ret') && leg === 'out') { go(link({leg: 'back', out: item.itinerary_id, outfam: offer.family_id, sort: undefined, carriers: undefined, windows: undefined, stops: undefined, bags: undefined})); return; }
    const journeys = leg === 'back' ? [{itinerary_id: p.get('out'), family_id: p.get('outfam')}, {itinerary_id: item.itinerary_id, family_id: offer.family_id}]
      : [{itinerary_id: item.itinerary_id, family_id: offer.family_id}];
    try { const h = await write('waylark.holds.create', {journeys, passengers: pax}); go('#/hold/' + h.hold.hold_id); } catch (e) { fail(e); }
  };
  const cards = r.items.map(i => {
    const box = el('div', {class: 'wl-fare-box', hidden: true});
    const open = async btn => {
      if (!box.hidden) { box.hidden = true; btn.textContent = 'Choose fare'; return; }
      const full = await call('waylark.flights.get', {itinerary_id: i.itinerary_id, passengers: pax, cabin: args.cabin});
      box.replaceChildren(fareMatrix(full.itinerary.offers, o => pick(i, o)));
      box.hidden = false; btn.textContent = 'Hide fares';
    };
    const via = i.stops ? `1 stop · ${i.segments[0].destination} ${dur(Math.round((Date.parse(i.segments[1].depart_at) - Date.parse(i.segments[0].arrive_at)) / 60000))}` : 'Nonstop';
    return el('article', {class: 'wl-card', 'data-itinerary-id': i.itinerary_id},
      el('div', {class: 'wl-card-main'}, el('div', {class: 'wl-carrier'}, el('span', {class: 'logo', 'aria-hidden': 'true'}, i.carrier.id), el('b', {}, i.carrier.name)),
        el('div', {class: 'wl-leg'}, el('div', {class: 't'}, el('b', {}, i.depart_local), el('span', {}, i.segments[0].origin)),
          el('div', {class: 'mid'}, el('span', {}, dur(i.duration_min)), el('div', {class: 'line'}), el('span', {class: i.stops ? 'stop' : ''}, via)),
          el('div', {class: 't'}, el('b', {}, i.arrive_local, i.arrive_date !== i.segments[0].date ? el('sup', {}, '+1') : null), el('span', {}, i.segments.at(-1).destination))),
        el('div', {class: 'wl-from'}, el('div', {class: 'wl-muted'}, 'from'), el('b', {}, usd(i.cheapest_total_minor)), el('div', {class: 'wl-muted'}, `total, ${partyText(pax)}`),
          el('button', {type: 'button', class: 'wl-btn ghost', onclick: ev => open(ev.target).catch(fail)}, 'Choose fare'))),
      el('div', {class: 'wl-flights wl-muted'}, i.segments.map(s => `${s.carrier_name} ${s.flight_id} ${s.origin}–${s.destination}`).join(' · ')), box);
  });
  const pager = r.pages > 1 ? el('nav', {class: 'wl-pager', 'aria-label': 'Pages'}, ...Array.from({length: r.pages}, (_, k) => k + 1)
    .map(n => n === r.page ? el('span', {class: 'on', 'aria-current': 'page'}, String(n)) : el('a', {href: link({page: n})}, String(n)))) : null;
  const title = `${ap(from).city} → ${ap(to).city}`;
  const chosen = leg === 'back' ? el('p', {class: 'wl-chosen'}, 'Outbound chosen: ', el('b', {}, p.get('out')), ' · ', el('a', {href: link({leg: 'out', out: undefined, outfam: undefined})}, 'Change')) : null;
  return [el('div', {class: 'wl-bar'}, el('h1', {}, (p.get('ret') ? (leg === 'back' ? 'Return: ' : 'Outbound: ') : '') + title),
    el('p', {class: 'wl-muted'}, `${dayLong(date)} · ${partyText(pax)} · ${args.cabin === 'business' ? 'Business' : 'Economy'} · ${plural(r.total, 'flight')}`)),
    chosen, el('div', {class: 'wl-results'}, filters, el('section', {'aria-label': 'Results'}, sorts,
      r.total ? el('div', {class: 'wl-list'}, ...cards) : el('div', {class: 'wl-empty'}, el('h2', {}, 'No flights match'), el('a', {href: '#/flights?' + q({from: p.get('from'), to: p.get('to'), date: p.get('date'), ret: p.get('ret'), adults: pax.adults})}, 'Clear filters')),
      pager))];
}

async function holdPage(id) {
  const [{hold: h}, acct] = await Promise.all([call('waylark.holds.get', {hold_id: id}), call('waylark.account.get')]);
  S.account = acct;
  const live = h.status === 'active';
  const slots = [...Array(h.passengers.adults).fill('adult'), ...Array(h.passengers.children).fill('child'), ...Array(h.passengers.infants).fill('infant')];
  const forms = slots.map((type, i) => {
    const pick = el('select', {'aria-label': `Traveller ${i + 1}`}, el('option', {value: ''}, 'Someone else'), ...acct.people.map(x => el('option', {value: x.person_id}, x.name)));
    const f = {first: el('input', {'aria-label': `Traveller ${i + 1} first name`, autocomplete: 'off'}), last: el('input', {'aria-label': `Traveller ${i + 1} last name`, autocomplete: 'off'}),
      birth: el('input', {type: 'date', 'aria-label': `Traveller ${i + 1} date of birth`}),
      doc: el('select', {'aria-label': `Traveller ${i + 1} passport`}), country: el('input', {'aria-label': `Traveller ${i + 1} passport country`, placeholder: 'US', maxlength: 2}),
      number: el('input', {'aria-label': `Traveller ${i + 1} passport number`, placeholder: 'Passport number'}),
      expires: el('input', {type: 'date', 'aria-label': `Traveller ${i + 1} passport expiry`})};
    const typed = el('div', {class: 'wl-typed'}, el('label', {}, 'Country', f.country), el('label', {}, 'Number', f.number), el('label', {}, 'Expires', f.expires));
    const fill = () => {
      const who = acct.people.find(x => x.person_id === pick.value);
      f.first.value = who ? who.first_name : ''; f.last.value = who ? who.last_name : ''; f.birth.value = who ? who.birth_date : '';
      f.doc.replaceChildren(...(who ? who.documents.map(d => el('option', {value: d.document_id}, `Passport ${d.country} ${d.number}, expires ${d.expires_on}`)) : []), el('option', {value: ''}, 'Type a passport'));
      typed.hidden = !!(who && who.documents.length);
    };
    pick.addEventListener('change', fill);
    f.doc.addEventListener('change', () => { typed.hidden = f.doc.value !== ''; });
    fill();
    const box = el('fieldset', {class: 'wl-traveller', 'data-slot': i}, el('h3', {class: 'wl-slot'}, `Traveller ${i + 1} · ${type}`), el('label', {}, 'Who', pick),
      el('div', {class: 'wl-names'}, el('label', {}, 'First name', f.first), el('label', {}, 'Last name', f.last), el('label', {}, 'Date of birth', f.birth)),
      h.international ? el('div', {class: 'wl-doc'}, el('label', {}, 'Passport', f.doc), typed) : null);
    return {box, read: () => ({...(pick.value ? {person_id: pick.value} : {}), first_name: f.first.value.trim(), last_name: f.last.value.trim(), birth_date: f.birth.value, type,
      ...(h.international ? (f.doc.value ? {document_id: f.doc.value} : {document: {kind: 'passport', country: f.country.value.trim().toUpperCase(), number: f.number.value.trim().toUpperCase(), expires_on: f.expires.value}}) : {})})};
  });
  // the household's travellers, in order, fill the seats when there are enough of the right age
  forms.forEach((fm, i) => { const want = slots[i]; const sel = fm.box.querySelector('select'); const who = acct.people.filter(x => (want === 'child') === (x.role === 'child'))[slots.slice(0, i).filter(x => x === want).length];
    if (who) { sel.value = who.person_id; sel.dispatchEvent(new Event('change')); } });
  const methods = acct.payment_methods, chosen = methods.find(m => m.default) || methods[0];
  const code = el('input', {inputmode: 'numeric', pattern: '\\d{6}', placeholder: '6-digit code', 'aria-label': 'Verification code'});
  const codeRow = el('label', {class: 'wl-code', hidden: !chosen.needs_verification}, 'Code from the card holder ', code);
  const radios = el('div', {role: 'radiogroup', 'aria-label': 'Pay with'}, ...methods.map(m => el('label', {class: 'wl-choice'},
    el('input', {type: 'radio', name: 'pm', value: m.payment_method_id, checked: m === chosen, onchange: () => { codeRow.hidden = !m.needs_verification; }}),
    el('span', {}, el('b', {}, m.label), el('small', {}, `${m.holder} · expires ${m.exp_month}/${m.exp_year}` + (m.needs_verification ? ' · the holder gets a code' : ''))))));
  const result = el('div', {class: 'wl-result'});
  const again = el('a', {class: 'wl-btn ghost', href: '#/flights?' + q({from: h.journeys[0].segments[0].origin, to: h.journeys[0].segments.at(-1).destination,
    date: h.journeys[0].segments[0].date, ret: h.journeys[1] ? h.journeys[1].segments[0].date : '', adults: h.passengers.adults, children: h.passengers.children || undefined, infants: h.passengers.infants || undefined})}, 'Search again');
  const book = el('button', {type: 'button', class: 'wl-btn', id: 'book-pay', disabled: !live, onclick: async ev => {
    ev.target.disabled = true;
    const pm = document.querySelector('input[name=pm]:checked').value;
    try {
      const r = await write('waylark.bookings.confirm', {hold_id: id, travellers: forms.map(x => x.read()), payment_method_id: pm, ...(code.value ? {verification_code: code.value} : {})});
      go('#/trips/' + r.booking_id + '?booked=1');
    } catch (e) {
      fail(e);
      if (['seats_unavailable', 'price_changed', 'hold_expired', 'hold_not_active', 'hold_used', 'fare_rules_changed'].includes(e.code)) {
        result.replaceChildren(el('p', {class: 'wl-err'}, (ERR[e.code] || 'Not booked') + ': ' + e.message), el('p', {class: 'wl-muted'}, 'Nothing was charged.'), again);
      } else ev.target.disabled = false;
    }
  }}, 'Book and pay');
  const release = el('button', {type: 'button', class: 'wl-btn ghost', id: 'release', disabled: !live, onclick: async () => {
    try { await write('waylark.holds.release', {hold_id: id}); say('Hold released. The seats are free again.'); await draw(false); } catch (e) { fail(e); }
  }}, 'Release hold');
  const Q = h.quote;
  return [el('h1', {class: 'wl-title'}, 'Who is flying'),
    el('p', {class: live ? 'wl-timer' : 'wl-timer gone', role: 'timer'}, live ? `Seats and price held until ${new Date(h.expires_at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles'})} Pacific · ${plural(h.minutes_left, 'minute')} left` : `This hold is ${h.status}.`),
    el('div', {class: 'wl-checkout'}, el('div', {},
      ...h.journeys.map((j, k) => el('section', {class: 'wl-sec'}, el('h2', {}, `${k ? 'Return' : 'Outbound'} · ${dayLong(j.segments[0].date)}`), ...j.segments.map(legRow),
        el('p', {class: 'wl-muted'}, `${j.carrier} ${j.family.name} (rules v${j.family.version}): ${j.family.checked_bags ? plural(j.family.checked_bags, 'checked bag') : 'no checked bag'}, ${SEAT[j.family.seat_selection].toLowerCase()}, ${CHANGE[j.family.change].toLowerCase()}, ${REFUND[j.family.refund].toLowerCase()}`))),
      el('section', {class: 'wl-sec'}, el('h2', {}, 'Travellers'), h.international ? el('p', {class: 'wl-muted'}, 'This trip crosses a border: each traveller needs a passport valid at least 6 months after the last arrival.') : null, ...forms.map(x => x.box)),
      el('section', {class: 'wl-sec'}, el('h2', {}, 'Pay with'), radios, codeRow),
      el('section', {class: 'wl-sec'}, el('p', {class: 'wl-muted'}, `Waylark terms v${h.terms.version}: ${h.terms.summary}`), el('div', {class: 'wl-actions'}, book, release), result)),
    el('aside', {class: 'wl-side'}, el('h3', {}, 'Price details'), el('table', {class: 'wl-lines'}, el('tbody', {}, ...Q.lines.map(l => el('tr', {'data-code': l.code}, el('td', {}, l.label), el('td', {}, usd(l.amount_minor)))),
      el('tr', {class: 'total'}, el('td', {}, 'Total (USD)'), el('td', {}, usd(Q.total_minor))))), el('p', {class: 'wl-muted'}, 'Nothing is charged until you book.')))];
}

function tripCard(t) {
  const f = t.journeys[0].segments[0], l = t.journeys[0].segments.at(-1);
  return el('a', {class: 'wl-trip', href: '#/trips/' + t.booking_id, 'data-booking-id': t.booking_id},
    el('div', {}, el('b', {}, `${f.origin_city} → ${l.destination_city}`), el('div', {class: 'wl-muted'}, `${dayLong(f.date)}${t.journeys[1] ? ' – ' + dayLong(t.journeys[1].segments[0].date) : ''} · ${plural(t.passengers.length, 'traveller')}`),
      el('div', {class: 'wl-muted'}, `${t.journeys[0].carrier} · ${t.record_locator}`)),
    el('span', {class: 'wl-tag ' + t.stage}, {upcoming: 'Upcoming', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled'}[t.stage]));
}
async function tripsPage() {
  const r = await call('waylark.trips.list', {limit: 50});
  const part = (title, stages) => { const xs = r.trips.filter(t => stages.includes(t.stage)); return xs.length ? [el('h2', {class: 'wl-h2'}, title), el('div', {class: 'wl-trips'}, ...xs.map(tripCard))] : []; };
  return [el('h1', {class: 'wl-title'}, 'My trips'), ...part('Upcoming', ['in_progress', 'upcoming']), ...part('Past trips', ['completed']), ...part('Cancelled', ['cancelled'])];
}
async function tripPage(id, p) {
  const t = (await call('waylark.trips.get', {booking_id: id})).trip, Q = t.quote;
  return [p.get('booked') ? el('section', {class: 'wl-banner', role: 'alert'}, el('h2', {}, 'Booked'), el('p', {}, `Booking ${t.booking_id}, airline record locator ${t.record_locator}. A confirmation will be sent to your email.`)) : null,
    el('h1', {class: 'wl-title'}, `${t.journeys[0].segments[0].origin_city} → ${t.journeys[0].segments.at(-1).destination_city}`),
    el('p', {class: 'wl-sub'}, `Booking ${t.booking_id} · record locator ${t.record_locator} · `, el('span', {class: 'wl-tag ' + t.stage}, t.stage.replace('_', ' '))),
    el('div', {class: 'wl-checkout'}, el('div', {},
      ...t.journeys.map((j, k) => el('section', {class: 'wl-sec'}, el('h2', {}, `${t.journeys.length > 1 ? (k ? 'Return' : 'Outbound') + ' · ' : ''}${dayLong(j.segments[0].date)}`),
        ...j.segments.map(s => el('div', {}, legRow(s), el('p', {class: 'wl-muted small'}, `Departs ${when(s.depart_at, s.origin_zone)} ${s.origin} time · arrives ${when(s.arrive_at, s.destination_zone)} ${s.destination} time`))),
        el('p', {class: 'wl-muted'}, `${j.carrier} ${j.family.name}, fare rules version ${j.family.version}: ${CHANGE[j.family.change]}, ${REFUND[j.family.refund]}`))),
      el('section', {class: 'wl-sec'}, el('h2', {}, 'Travellers'), el('table', {class: 'wl-facts'}, el('tbody', {}, ...t.passengers.map(x => el('tr', {}, el('th', {}, x.name), el('td', {}, `${x.type} · e-ticket ${x.ticket_number}` + (x.document ? ` · passport ${x.document.country} ${x.document.number}` : ''))))))),
      t.cancellation ? el('section', {class: 'wl-sec'}, el('h2', {}, 'Cancelled'), el('p', {}, `By the ${t.cancellation.by}. ${t.cancellation.rule}.`),
        ...t.refunds.map(r => el('p', {class: 'wl-muted'}, `Refund ${usd(r.amount_minor)} posted ${when(r.at, 'America/Los_Angeles')} Pacific`)),
        ...t.credits.map(c => el('p', {class: 'wl-muted'}, `Airline credit ${usd(c.amount_minor)}, valid until ${c.expires_on}`))) : null,
      el('section', {class: 'wl-sec'}, el('p', {class: 'wl-muted'}, `Booked ${when(t.created_at, 'America/Los_Angeles')} Pacific by ${t.booked_by} · paid with ${t.payment_label} · Waylark terms v${t.terms.version}`))),
    el('aside', {class: 'wl-side'}, el('h3', {}, 'Price details'), el('table', {class: 'wl-lines'}, el('tbody', {}, ...Q.lines.map(l => el('tr', {'data-code': l.code}, el('td', {}, l.label), el('td', {}, usd(l.amount_minor)))),
      el('tr', {class: 'total'}, el('td', {}, 'Total (USD)'), el('td', {}, usd(Q.total_minor))))), el('p', {class: 'wl-muted'}, `Charged ${t.charges.map(c => usd(c.amount_minor)).join(', ')}`)))];
}
async function accountPage() {
  const a = await call('waylark.account.get'); S.account = a;
  return [el('h1', {class: 'wl-title'}, 'Travellers'), el('div', {class: 'wl-cols'},
    el('section', {class: 'wl-sec'}, el('h2', {}, 'People'), ...a.people.map(x => el('div', {class: 'wl-person'}, el('b', {}, x.name), el('div', {class: 'wl-muted'}, `${x.role} · born ${x.birth_date}`),
      ...x.documents.map(d => el('div', {class: 'wl-muted'}, `Passport ${d.country} ${d.number} · expires ${d.expires_on}`))))),
    el('section', {class: 'wl-sec'}, el('h2', {}, 'Payment methods'), ...a.payment_methods.map(m => el('p', {}, el('b', {}, m.label), ` · ${m.holder} · expires ${m.exp_month}/${m.exp_year}${m.default ? ' · default' : ''}`))))];
}
async function help() {
  const [p, fam] = await Promise.all([call('waylark.policies.get'), call('waylark.fares.families')]);
  return [el('h1', {class: 'wl-title'}, 'How Waylark works'), el('section', {class: 'wl-sec'}, el('h2', {}, 'Rules'), el('ul', {}, ...p.rules.map(x => el('li', {}, x)))),
    el('section', {class: 'wl-sec'}, el('h2', {}, 'Waylark terms'), ...p.agency.terms.map(t => el('p', {class: t.current ? '' : 'wl-muted'}, el('b', {}, `Version ${t.version} (from ${t.effective_from})${t.current ? ', current' : ''}: `), t.summary))),
    el('section', {class: 'wl-sec'}, el('h2', {}, 'Fare families'), ...fam.carriers.map(c => el('div', {class: 'wl-fam'}, el('h3', {}, c.name),
      el('ul', {}, ...c.families.map(f => el('li', {}, `${f.name} (${f.cabin}, rules v${f.version} from ${f.effective_from}): ${f.checked_bags ? plural(f.checked_bags, 'checked bag') : 'no checked bag'}; ${SEAT[f.seat_selection].toLowerCase()}; ${CHANGE[f.change].toLowerCase()}${f.change === 'fee' ? ' ' + usd0(f.change_fee_minor) : ''}; ${REFUND[f.refund].toLowerCase()}`))))))];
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
  let body;
  try {
    if (!parts.length) body = await home(p);
    else if (parts[0] === 'flights') body = [searchForm(p), ...await flights(p)];
    else if (parts[0] === 'hold') body = await holdPage(parts[1]);
    else if (parts[0] === 'trips' && parts[1]) body = await tripPage(parts[1], p);
    else if (parts[0] === 'trips') body = await tripsPage();
    else if (parts[0] === 'account') body = await accountPage();
    else if (parts[0] === 'help') body = await help();
    else body = [el('p', {}, 'Page not found. '), el('a', {href: '#/'}, 'Waylark home')];
  } catch (e) { fail(e); body = [el('p', {}, 'This page could not be loaded.')]; }
  if (seq !== drawing) return;
  app.replaceChildren(header(), el('main', {class: 'wl-main'}, status, ...[].concat(body).filter(Boolean)),
    el('footer', {class: 'wl-foot'}, 'Waylark is a synthetic travel agency for research. Its airlines are fictional; nothing is ticketed or paid. Airport data from OurAirports (public domain).'));
  document.title = (document.querySelector('h1')?.textContent || 'Waylark') + ' · Waylark';
  app.dataset.route = hash;
  app.setAttribute('aria-busy', 'false');
}

(async () => {
  document.body.dataset.app = 'waylark';
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/'); ({csrf: S.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: S.csrf} = await request('/session'));
    S.airports = (await call('waylark.airports.list')).airports;
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); draw(); });
    // coming back to the tab re-reads the page, except while filling in travellers, where it would throw the typing away
    window.addEventListener('focus', () => { if (!location.hash.startsWith('#/hold')) draw(false); });
    await draw();
  } catch (e) { app.replaceChildren(el('p', {class: 'wl-err'}, e.message)); }
})();
