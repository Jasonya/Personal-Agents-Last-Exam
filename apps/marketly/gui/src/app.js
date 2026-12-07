// Marketly's pages. Every page is MCP reads through the Host's Agent bridge; every form is one MCP write with the
// version last read and a request id. No business data is kept in the browser.
import {el} from '/shared/client.js';

const S = {csrf: '', version: null, cart: null, account: null, departments: [], policies: null};
const app = document.querySelector('#app');
const GLYPH = {electronics: '⚡', 'home-kitchen': '☕', 'tools-home-improvement': '🔧', automotive: '🚗',
  'sports-outdoors': '⚽', 'toys-games': '🧸', 'office-products': '📎', 'pet-supplies': '🐾'};
const STATUS = {placed: 'Ordered', preparing: 'Preparing for shipment', shipped: 'Shipped', out_for_delivery: 'Out for delivery',
  delivered: 'Delivered', lost: 'Lost in transit', cancelled: 'Cancelled'};
const ERR = {stock_unavailable: 'Not enough stock', price_changed: 'The price changed', promise_changed: 'The delivery date changed',
  cart_changed: 'Your cart changed', preview_expired: 'This review expired', preview_used: 'This order was already placed',
  payment_declined: 'Payment declined', verification_required: 'Verification needed', verification_failed: 'Wrong code',
  coupon_not_applicable: 'Coupon not applied', shipping_unavailable: 'Delivery option unavailable', permission_denied: 'Not allowed',
  stale_version: 'Something changed in another window'};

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
      if (e.code === 'stale_version' && attempt === 0) { await call('marketly.cart.get'); continue; }
      throw e;
    }
  }
}

// ---------------------------------------------------------------- formatting
const money = c => '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const price = c => el('span', {class: 'mk-price'}, el('span', {class: 'c'}, '$'),
  String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), el('sup', {}, String(c % 100).padStart(2, '0')));
const stars = r => { const full = Math.round(r * 2) / 2; return '★'.repeat(Math.floor(full)) + (full % 1 ? '⯪' : '') + '☆'.repeat(5 - Math.ceil(full)); };
const count = n => n.toLocaleString('en-US');
const day = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC'});
const shortDay = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});
const when = iso => new Date(iso).toLocaleString('en-US', {month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles'});
const windowText = p => p.earliest === p.latest ? day(p.latest) : day(p.earliest) + ' – ' + day(p.latest);
const unit = o => (o.member_price_applies || o.member_price_applied) && Number.isInteger(o.member_price_cents) ? o.member_price_cents : (o.unit_price_cents ?? o.price_cents);
function hue(id) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
// a drawn picture: the department's mark on a colour taken from the product id, with the brand's initial
function pic(p, size) {
  const d = el('div', {class: 'mk-pic ' + (size || ''), 'aria-hidden': 'true', 'data-hue': hue(p.product_id || p.id)}, GLYPH[p.department] || '■',
    el('span', {class: 'b'}, (p.brand || '?').slice(0, 14)));
  d.style.setProperty('background', `hsl(${hue(p.product_id || p.id)} 45% 42%)`);
  return d;
}
const go = h => { location.hash = h; };
const q = obj => Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
const condition = c => ({new: 'New', renewed: 'Renewed', used_like_new: 'Used – Like New'})[c] || c;

// ---------------------------------------------------------------- frame
const status = el('p', {class: 'mk-status', role: 'status', 'aria-live': 'polite'});
function say(text, error) { status.textContent = text || ''; if (error) status.dataset.error = 'true'; else delete status.dataset.error; }
function fail(e) { say((ERR[e.code] ? ERR[e.code] + ': ' : '') + e.message, true); }
async function header() {
  const home = S.account?.addresses.find(a => a.default) || S.account?.addresses[0];
  const dept = el('select', {'aria-label': 'Search in department'}, el('option', {value: ''}, 'All'),
    ...S.departments.map(d => el('option', {value: d.id}, d.name)));
  const input = el('input', {type: 'search', name: 'q', placeholder: 'Search Marketly', 'aria-label': 'Search Marketly'});
  const p = new URLSearchParams((location.hash.split('?')[1]) || '');
  if (location.hash.startsWith('#/search')) { input.value = p.get('query') || ''; dept.value = p.get('department') || ''; }
  const form = el('form', {class: 'mk-search', role: 'search', onsubmit: ev => { ev.preventDefault(); go('#/search?' + q({query: input.value.trim(), department: dept.value})); }},
    dept, input, el('button', {type: 'submit', 'aria-label': 'Go'}, '🔍'));
  return [el('header', {class: 'mk-top'},
    el('a', {class: 'mk-logo', href: '#/'}, 'marketly'),
    el('div', {class: 'mk-deliver'}, 'Deliver to ' + (home ? home.name.split(' ')[0] : ''), el('b', {}, home ? `${home.city} ${home.zip}` : '')),
    form,
    el('a', {class: 'mk-acct', href: '#/account'}, 'Hello, ' + (S.account?.people[0]?.name.split(' ')[0] || 'shopper'), el('b', {}, 'Account & Household')),
    el('a', {class: 'mk-acct', href: '#/orders'}, 'Returns', el('b', {}, '& Orders')),
    el('a', {class: 'mk-cart', href: '#/cart', 'aria-label': 'Cart, ' + (S.cart?.item_count || 0) + ' items'}, el('span', {class: 'n'}, String(S.cart?.item_count || 0)), '🛒 Cart')),
  el('nav', {class: 'mk-nav', 'aria-label': 'Departments'}, el('a', {href: '#/search?sort=reviews'}, 'Best Sellers'),
    ...S.departments.map(d => el('a', {href: '#/search?' + q({department: d.id})}, d.name)), el('a', {href: '#/policies'}, 'Delivery & Membership'))];
}

// ---------------------------------------------------------------- pages
async function home() {
  const rows = await Promise.all(S.departments.map(d => call('marketly.catalog.search', {department: d.id, sort: 'reviews'})));
  return [el('div', {class: 'mk-tiles'}, ...S.departments.map((d, i) => {
    const top = rows[i].items.slice(0, 4);
    return el('section', {class: 'mk-tile'}, el('h3', {}, d.name),
      el('div', {class: 'mk-row'}, ...top.map(p => el('a', {href: '#/product/' + p.product_id, class: 'mk-card', title: p.title}, pic(p), el('span', {class: 't'}, p.title)))),
      el('p', {}, el('a', {href: '#/search?' + q({department: d.id})}, 'Shop ' + d.name + ' (' + d.product_count + ')')));
  }))];
}

function addButton(offer, label = 'Add to cart', qtyInput) {
  return el('button', {type: 'button', class: 'mk-btn', 'data-offer-id': offer.offer_id, disabled: !offer.in_stock,
    onclick: async ev => {
      ev.target.disabled = true;
      try {
        const r = await write('marketly.cart.add', {offer_id: offer.offer_id, quantity: Number(qtyInput?.value || 1)});
        S.cart = r.cart; say('Added to cart. Cart subtotal ' + money(r.cart.subtotal_cents) + ' (' + r.cart.item_count + ' items).');
        await draw(false);
      } catch (e) { fail(e); ev.target.disabled = false; }
    }}, offer.in_stock ? label : 'Out of stock');
}

async function search(p) {
  const args = {};
  for (const k of ['query', 'department', 'brand', 'category']) if (p.get(k)) args[k] = p.get(k);
  for (const k of ['price_min_cents', 'price_max_cents', 'page']) if (p.get(k)) args[k] = Number(p.get(k));
  if (p.get('rating_min')) args.rating_min = Number(p.get('rating_min'));
  if (p.get('fast_only')) args.fast_only = true;
  if (p.get('in_stock_only')) args.in_stock_only = true;
  if (p.get('sort')) args.sort = p.get('sort');
  const r = await call('marketly.catalog.search', args);
  const link = (patch, text, on) => el('a', {href: '#/search?' + q({...Object.fromEntries(p), page: undefined, ...patch}), class: on ? 'on' : ''}, ...[].concat(text));
  const deptName = id => (S.departments.find(d => d.id === id) || {}).name || id;
  const rail = el('aside', {class: 'mk-rail', 'aria-label': 'Filters'},
    el('h4', {}, 'Department'), link({department: undefined}, 'Any department', !args.department),
    ...r.facets.departments.map(f => link({department: f.value}, [deptName(f.value) + ' ', el('small', {}, '(' + f.count + ')')], args.department === f.value)),
    el('h4', {}, 'Customer reviews'), ...[4, 3].map(n => link({rating_min: args.rating_min === n ? undefined : n}, stars(n) + ' & up', args.rating_min === n)),
    el('h4', {}, 'Brands'), ...r.facets.brands.map(f => link({brand: args.brand === f.value ? undefined : f.value}, [f.value + ' ', el('small', {}, '(' + f.count + ')')], args.brand === f.value)),
    el('h4', {}, 'Price'), ...[[undefined, 2500, 'Under $25'], [2500, 5000, '$25 to $50'], [5000, 10000, '$50 to $100'], [10000, undefined, '$100 & above']]
      .map(([lo, hi, t]) => link({price_min_cents: lo, price_max_cents: hi}, t, args.price_min_cents === lo && args.price_max_cents === hi)),
    el('h4', {}, 'Delivery'), link({fast_only: args.fast_only ? undefined : 1}, 'Next-day eligible', !!args.fast_only),
    link({in_stock_only: args.in_stock_only ? undefined : 1}, 'In stock only', !!args.in_stock_only));
  const sort = el('select', {'aria-label': 'Sort by', onchange: ev => go('#/search?' + q({...Object.fromEntries(p), page: undefined, sort: ev.target.value}))},
    ...[['relevance', 'Featured'], ['price_asc', 'Price: Low to High'], ['price_desc', 'Price: High to Low'], ['rating', 'Avg. Customer Review'], ['reviews', 'Most reviewed']]
      .map(([v, t]) => el('option', {value: v, selected: r.sort === v}, t)));
  const lo = (r.page - 1) * r.per_page + 1, hi = Math.min(r.total, r.page * r.per_page);
  const bar = el('div', {class: 'mk-bar'}, el('h1', {class: 'mk-small', style: null}, r.total ? `${lo}-${hi} of ${count(r.total)} results` : 'No results',
    r.query ? [' for ', el('span', {class: 'q'}, '"' + r.query + '"')] : args.department ? ' in ' + deptName(args.department) : ''), el('label', {}, 'Sort by: ', sort));
  const rows = r.items.map(item => {
    const o = item.best_offer;
    return el('article', {class: 'mk-result', 'data-product-id': item.product_id},
      el('a', {href: '#/product/' + item.product_id, tabindex: '-1', 'aria-hidden': 'true'}, pic(item)),
      el('div', {}, el('a', {class: 't', href: '#/product/' + item.product_id}, item.title),
        el('div', {class: 'meta'}, el('span', {class: 'mk-stars', 'aria-label': item.rating + ' out of 5 stars'}, stars(item.rating)), ' ', item.rating.toFixed(1),
          el('a', {class: 'mk-count', href: '#/product/' + item.product_id + '#reviews'}, '(' + count(item.rating_count) + ')')),
        el('div', {class: 'mk-small mk-muted'}, 'by ' + item.brand + ' · ' + item.category.slice(-1)[0]),
        el('div', {class: 'meta'}, price(unit(o)), o.list_price_cents ? el('span', {class: 'mk-was'}, 'List: ' + money(o.list_price_cents)) : null,
          o.member_price_applies ? el('span', {class: 'mk-member'}, ' Member price') : null),
        el('div', {class: 'mk-small'}, o.fast ? 'Next-day eligible · ' : '', condition(o.condition) + ' from ' + o.seller_name,
          item.offers_count > 1 ? [' · ', el('a', {href: '#/product/' + item.product_id + '#offers'}, item.offers_count + ' offers')] : ''),
        el('div', {class: 'meta'}, addButton(o))));
  });
  const pager = el('nav', {class: 'mk-pager', 'aria-label': 'Pages'}, ...Array.from({length: Math.min(r.pages, 7)}, (_, i) => i + 1)
    .map(n => n === r.page ? el('span', {class: 'on', 'aria-current': 'page'}, String(n)) : link({page: n}, String(n))),
    r.pages > 7 ? el('span', {}, '… ' + r.pages + ' pages') : null);
  return [el('div', {class: 'mk-search-page'}, rail, el('section', {'aria-label': 'Results'}, bar, el('div', {class: 'mk-results'}, ...rows), r.pages > 1 ? pager : null))];
}

async function product(id) {
  const r = await call('marketly.products.get', {product_id: id}), p = r.product;
  const best = r.offers.find(o => o.offer_id === r.featured_offer_id) || r.offers[0];
  const qty = el('select', {'aria-label': 'Quantity'}, ...Array.from({length: 10}, (_, i) => el('option', {value: i + 1}, 'Qty: ' + (i + 1))));
  const offerRows = r.offers.map(o => el('tr', {'data-offer-id': o.offer_id},
    el('td', {}, price(unit(o)), o.member_price_applies ? el('div', {class: 'mk-member'}, 'Member price (regular ' + money(o.price_cents) + ')') : null,
      o.list_price_cents ? el('div', {class: 'mk-was'}, 'List: ' + money(o.list_price_cents)) : null),
    el('td', {}, condition(o.condition), o.pack > 1 ? el('div', {class: 'mk-small'}, 'Pack of ' + o.pack) : null),
    el('td', {}, o.seller_name, el('div', {class: 'mk-small mk-muted'}, (o.fulfilled_by_marketly ? 'Ships from Marketly' : 'Ships from seller') + ' · ' + o.seller_rating + '★')),
    el('td', {}, 'Standard: ' + windowText(o.standard_promise), el('div', {class: 'mk-small mk-muted'}, (o.fast ? 'Next-day eligible · ' : '') + 'dispatches in ' + o.dispatch_days + ' day' + (o.dispatch_days > 1 ? 's' : ''))),
    el('td', {}, o.in_stock ? (o.stock_left <= 5 ? el('span', {class: 'mk-err'}, 'Only ' + o.stock_left + ' left') : 'In stock') : 'Out of stock'),
    el('td', {}, addButton(o))));
  const hist = el('div', {}, ...[5, 4, 3, 2, 1].map((s, i) => el('div', {class: 'mk-hist'}, el('span', {}, s + ' star'),
    el('span', {class: 'bar', role: 'img', 'aria-label': p.histogram[i] + ' percent'}, Object.assign(el('span', {}), {}).cloneNode()), el('span', {}, p.histogram[i] + '%'))));
  [...hist.querySelectorAll('.bar')].forEach((b, i) => { const s = el('span'); s.style.width = p.histogram[i] + '%'; b.replaceChildren(s); });
  return [el('div', {class: 'mk-product'},
    el('div', {}, pic(p, 'big')),
    el('div', {}, el('a', {href: '#/search?' + q({brand: p.brand})}, 'Visit the ' + p.brand + ' store'), el('h1', {}, p.title),
      el('div', {}, el('span', {class: 'mk-stars'}, stars(p.rating)), ' ' + p.rating.toFixed(1) + ' ', el('a', {href: '#reviews'}, count(p.rating_count) + ' ratings')),
      el('hr'), el('div', {}, price(unit(best)), best.list_price_cents ? el('span', {class: 'mk-was'}, 'List: ' + money(best.list_price_cents)) : null),
      el('table', {class: 'mk-facts'}, el('tbody', {}, el('tr', {}, el('th', {}, 'Brand'), el('td', {}, p.brand)),
        ...Object.entries(p.facts).map(([k, v]) => el('tr', {}, el('th', {}, k), el('td', {}, v))),
        el('tr', {}, el('th', {}, 'Category'), el('td', {}, p.category.join(' › '))))),
      el('p', {class: 'mk-muted'}, p.description)),
    el('aside', {class: 'mk-buy', 'aria-label': 'Buy'}, price(unit(best)),
      el('p', {}, 'FREE standard delivery on orders of $35 or more. Arrives ', el('b', {}, windowText(best.standard_promise)), '.'),
      el('p', {class: best.in_stock ? 'mk-ok' : 'mk-err'}, best.in_stock ? 'In Stock' : 'Out of stock'),
      el('p', {class: 'mk-small'}, 'Sold by ' + best.seller_name + ' · ' + condition(best.condition)),
      qty, el('p', {}, addButton(best, 'Add to cart', qty)),
      el('p', {}, el('button', {type: 'button', class: 'mk-btn alt', disabled: !best.in_stock, onclick: async () => {
        try { const c = await write('marketly.cart.add', {offer_id: best.offer_id, quantity: Number(qty.value)}); S.cart = c.cart; go('#/checkout'); } catch (e) { fail(e); }
      }}, 'Buy Now')))),
    el('section', {class: 'mk-panel', id: 'offers', style: null}, el('h2', {class: 'mk-h2'}, 'All offers (' + r.offers.length + ')'),
      el('table', {class: 'mk-offers'}, el('thead', {}, el('tr', {}, ...['Price', 'Condition', 'Seller', 'Delivery', 'Stock', ''].map(t => el('th', {}, t)))), el('tbody', {}, ...offerRows))),
    el('section', {class: 'mk-reviews', id: 'reviews'}, el('div', {}, el('h2', {class: 'mk-h2'}, 'Customer reviews'),
      el('div', {}, el('span', {class: 'mk-stars'}, stars(p.rating)), ' ' + p.rating.toFixed(1) + ' out of 5'), el('p', {class: 'mk-muted'}, count(p.rating_count) + ' global ratings'), hist),
      el('div', {}, el('h3', {}, 'Top reviews ', el('span', {class: 'mk-tag'}, 'Review text is synthetic')), ...p.reviews.map(v => el('article', {class: 'mk-review'},
        el('strong', {}, v.author), el('h5', {}, el('span', {class: 'mk-stars'}, stars(v.stars)), ' ' + v.title),
        el('div', {class: 'mk-small mk-muted'}, 'Reviewed on ' + shortDay(v.date)), el('p', {}, v.body),
        el('div', {class: 'mk-small mk-muted'}, v.helpful_votes ? v.helpful_votes + ' people found this helpful' : '')))))];
}

async function cart() {
  const c = await call('marketly.cart.get'); S.cart = c;
  const lines = c.lines.map(l => {
    const qty = el('select', {'aria-label': 'Quantity for ' + l.title, onchange: async ev => {
      // a refused change is drawn again from the cart as committed, so the box never shows a quantity that was not taken
      try { S.cart = (await write('marketly.cart.set_quantity', {offer_id: l.offer_id, quantity: Number(ev.target.value)})).cart; await draw(); } catch (e) { fail(e); await draw(false); }
    }}, ...Array.from({length: 11}, (_, i) => el('option', {value: i, selected: i === l.quantity}, i === 0 ? '0 (Delete)' : 'Qty: ' + i)));
    return el('div', {class: 'mk-line', 'data-offer-id': l.offer_id}, pic({product_id: l.product_id, department: l.department, brand: l.brand}),
      el('div', {}, el('a', {href: '#/product/' + l.product_id, class: 't'}, l.title), el('div', {class: l.in_stock ? 'mk-ok mk-small' : 'mk-err'}, l.in_stock ? 'In Stock' : 'Only ' + l.stock_left + ' left'),
        el('div', {class: 'mk-small'}, condition(l.condition) + ' · Sold by ' + l.seller_name + (l.member_price_applied ? ' · Member price' : '')),
        el('div', {}, qty, ' ', el('button', {type: 'button', class: 'mk-btn plain', onclick: async () => {
          try { S.cart = (await write('marketly.cart.remove', {offer_id: l.offer_id})).cart; await draw(); } catch (e) { fail(e); await draw(false); }
        }}, 'Delete'))),
      el('div', {}, price(l.unit_price_cents), l.quantity > 1 ? el('div', {class: 'mk-small mk-muted'}, money(l.line_cents) + ' total') : null));
  });
  const pct = Math.min(100, Math.round(100 * c.subtotal_cents / c.free_standard_delivery_at_cents));
  const bar = el('div', {class: 'mk-progress'}, el('span'));
  bar.firstChild.style.width = pct + '%';
  return [el('div', {class: 'mk-cart-page'},
    el('section', {class: 'mk-panel'}, el('h1', {class: 'mk-h1'}, 'Shopping Cart'), ...(lines.length ? lines : [el('p', {}, 'Your Marketly cart is empty.')]),
      el('p', {style: null}, 'Subtotal (' + c.item_count + ' items): ', el('b', {}, money(c.subtotal_cents)))),
    el('aside', {class: 'mk-side'}, c.free_standard_delivery_remaining_cents ? el('p', {class: 'mk-small'}, 'Add ' + money(c.free_standard_delivery_remaining_cents) + ' of items for FREE standard delivery.') : el('p', {class: 'mk-ok mk-small'}, 'Your order qualifies for FREE standard delivery.'), bar,
      el('p', {}, 'Subtotal (' + c.item_count + ' items): ', el('b', {}, money(c.subtotal_cents))),
      el('button', {type: 'button', class: 'mk-btn', disabled: !c.lines.length, onclick: () => go('#/checkout')}, 'Proceed to checkout')))];
}

async function checkout() {
  const [acct, c, pol] = await Promise.all([call('marketly.account.get'), call('marketly.cart.get'), call('marketly.policies.get')]);
  S.account = acct; S.cart = c;
  if (!c.lines.length) return [el('section', {class: 'mk-panel'}, el('h1', {class: 'mk-h1'}, 'Checkout'), el('p', {}, 'Your cart is empty. '), el('a', {href: '#/'}, 'Continue shopping'))];
  const pick = (name, items, label, chosen) => el('section', {class: 'mk-step', role: 'radiogroup', 'aria-label': label}, el('h3', {}, label), ...items.map(([value, text, extra]) => {
    const input = el('input', {type: 'radio', name, value, checked: value === chosen});
    return el('label', {class: 'mk-choice'}, input, el('span', {}, el('b', {}, text), extra ? el('div', {class: 'mk-small mk-muted'}, extra) : null));
  }));
  const addr = acct.addresses.find(a => a.default) || acct.addresses[0], card = acct.payment_methods.find(m => m.default) || acct.payment_methods[0];
  const form = el('form', {'aria-label': 'Checkout'},
    pick('address', acct.addresses.map(a => [a.address_id, a.name + ' – ' + a.label, `${a.line1}, ${a.city}, ${a.state} ${a.zip}`]), '1 Delivery address', addr.address_id),
    pick('payment', acct.payment_methods.map(m => [m.payment_method_id, m.label, m.kind === 'gift_card' ? 'Balance ' + money(m.balance_cents) : 'Expires ' + m.exp_month + '/' + m.exp_year + ' · ' + m.holder + (m.needs_verification ? ' · the holder gets a code to confirm' : '')]), '2 Payment method', card.payment_method_id),
    pick('shipping', pol.shipping.map(s => [s.id, s.name + ' – ' + money(s.price_cents), [s.days_min === s.days_max ? s.days_min + ' business day' + (s.days_min > 1 ? 's' : '') : s.days_min + '-' + s.days_max + ' business days',
      s.free_over_cents ? 'free on items of ' + money(s.free_over_cents) + ' or more' : null, s.members_free ? 'free for members' : Number.isInteger(s.member_price_cents) ? 'members ' + money(s.member_price_cents) : null,
      s.requires_fast ? 'every item must be next-day eligible' : null].filter(Boolean).join(' · ')]), '3 Delivery option', 'standard'),
    el('section', {class: 'mk-step'}, el('h3', {}, '4 Coupon (optional)'), el('input', {name: 'coupon', class: 'mk-code', placeholder: 'Enter code', 'aria-label': 'Coupon code', autocomplete: 'off'}),
      el('p', {class: 'mk-small mk-muted'}, 'Member prices and coupons do not combine: with a coupon every item is at its regular price.')));
  const summary = el('aside', {class: 'mk-side', 'aria-label': 'Order summary'});
  const review = async () => {
    const f = new FormData(form);
    try {
      const pv = (await write('marketly.checkout.preview', {address_id: f.get('address'), payment_method_id: f.get('payment'), shipping_option: f.get('shipping'),
        ...(f.get('coupon') ? {coupon_code: f.get('coupon').trim()} : {})})).preview;
      say('Prices held until ' + new Date(pv.expires_at).toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles'}) + ' Pacific.');
      const qv = pv.quote;
      // the item list follows the review, so it always shows the prices the total was made from
      items.replaceChildren(el('h3', {}, 'Items (' + qv.lines.reduce((a, l) => a + l.quantity, 0) + ')'),
        ...qv.lines.map(l => el('div', {class: 'mk-small'}, l.quantity + ' × ' + l.title + ' — ' + money(l.line_cents))));
      const code = pv.needs_verification ? el('input', {name: 'verification', inputmode: 'numeric', pattern: '\\d{6}', placeholder: '6-digit code', 'aria-label': 'Verification code'}) : null;
      summary.replaceChildren(...[el('button', {type: 'button', class: 'mk-btn', id: 'place-order', onclick: async ev => {
        ev.target.disabled = true;
        try { const r = await write('marketly.checkout.confirm', {preview_id: pv.preview_id, ...(code && code.value ? {verification_code: code.value} : {})}); S.cart = null; go('#/orders/' + r.order_id + '?placed=1'); }
        catch (e) {
          fail(e);
          // a wrong or missing code can be fixed here; anything else needs a new review at the current prices
          if (['verification_required', 'verification_failed'].includes(e.code)) { ev.target.disabled = false; return; }
          summary.replaceChildren(el('p', {class: 'mk-err'}, (ERR[e.code] || 'Not placed') + ': ' + e.message),
            el('p', {class: 'mk-small'}, 'Nothing was charged.'), reviewBtn());
        }
      }}, 'Place your order'), code ? el('p', {}, el('label', {}, 'Code from ' + pv.payment_label.split(' ending')[0] + ' holder ', code)) : null,
      el('h3', {}, 'Order Summary'), el('table', {class: 'mk-sum'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Items (' + qv.lines.reduce((a, l) => a + l.quantity, 0) + '):'), el('td', {}, money(qv.items_cents))),
        qv.coupon ? el('tr', {}, el('td', {}, 'Coupon (' + qv.coupon.code + '):'), el('td', {}, '-' + money(qv.discount_cents))) : null,
        el('tr', {}, el('td', {}, 'Delivery:'), el('td', {}, qv.shipping_cents ? money(qv.shipping_cents) : 'FREE')),
        el('tr', {}, el('td', {}, 'Estimated tax:'), el('td', {}, money(qv.tax_cents))),
        el('tr', {class: 'total'}, el('td', {}, 'Order total:'), el('td', {}, money(qv.total_cents))))),
      el('p', {}, 'Arriving ', el('b', {}, windowText(pv.promise))), el('p', {class: 'mk-small mk-muted'}, 'Deliver to ' + pv.address_label + '. Pay with ' + pv.payment_label + '.'),
      qv.member_pricing ? el('p', {class: 'mk-member'}, 'Member prices applied.') : null].filter(Boolean));
    } catch (e) { fail(e); summary.replaceChildren(el('p', {class: 'mk-err'}, (ERR[e.code] || 'Could not review') + ': ' + e.message), reviewBtn()); }
  };
  const reviewBtn = () => el('button', {type: 'button', class: 'mk-btn', id: 'review-order', onclick: review}, 'Review your order');
  summary.append(reviewBtn(), el('p', {class: 'mk-small mk-muted'}, 'Nothing is charged until you place the order.'));
  const items = el('section', {class: 'mk-step'}, el('h3', {}, 'Items (' + c.item_count + ')'), ...c.lines.map(l => el('div', {class: 'mk-small'}, l.quantity + ' × ' + l.title + ' — ' + money(l.line_cents))));
  return [el('h1', {class: 'mk-h1'}, 'Secure checkout'), el('div', {class: 'mk-checkout'}, el('div', {}, form, items), summary)];
}

function orderCard(o) {
  return el('article', {class: 'mk-order', 'data-order-id': o.order_id},
    el('header', {}, el('div', {}, 'ORDER PLACED', el('b', {}, when(o.placed_at))), el('div', {}, 'TOTAL', el('b', {}, money(o.totals.total_cents))),
      el('div', {}, 'SHIP TO', el('b', {}, o.address_label.split(',')[0])), el('div', {style: null}, 'ORDER # ' + o.order_id, el('b', {}, el('a', {href: '#/orders/' + o.order_id}, 'View order details')))),
    el('div', {class: 'body'}, el('h3', {}, STATUS[o.status] + (o.status === 'delivered' && o.delivered_on ? ' ' + shortDay(o.delivered_on) : ''), ' ',
      o.late ? el('span', {class: 'mk-badge late'}, 'Late') : null),
      o.status !== 'delivered' && o.status !== 'cancelled' && o.status !== 'lost' ? el('p', {class: 'mk-small'}, 'Arriving ' + windowText(o.promise)) : null,
      ...o.lines.map(l => el('div', {}, el('a', {href: '#/product/' + l.product_id}, l.title), el('span', {class: 'mk-small mk-muted'}, ' · qty ' + l.quantity)))));
}

async function orders(p) {
  const offset = Number(p.get('offset') || 0), args = {offset, limit: 10};
  if (p.get('year')) args.year = Number(p.get('year'));
  const r = await call('marketly.orders.list', args);
  const years = el('select', {'aria-label': 'Orders placed in', onchange: ev => go('#/orders?' + q({year: ev.target.value}))},
    el('option', {value: ''}, 'All orders'), ...[2027, 2026, 2025].map(y => el('option', {value: y, selected: args.year === y}, String(y))));
  return [el('h1', {class: 'mk-h1'}, 'Your Orders'), el('p', {}, el('b', {}, r.total + ' orders'), ' placed in ', years),
    ...r.orders.map(orderCard),
    el('nav', {class: 'mk-pager'}, offset > 0 ? el('a', {href: '#/orders?' + q({year: args.year, offset: Math.max(0, offset - 10)})}, '‹ Previous') : null,
      offset + 10 < r.total ? el('a', {href: '#/orders?' + q({year: args.year, offset: offset + 10})}, 'Next ›') : null)];
}

async function order(id, p) {
  const o = (await call('marketly.orders.get', {order_id: id})).order, t = o.totals;
  return [p.get('placed') ? el('section', {class: 'mk-panel', role: 'alert'}, el('h2', {class: 'mk-ok'}, 'Order placed, thank you.'), el('p', {}, 'Confirmation will be sent to your email.')) : null,
    el('h1', {class: 'mk-h1'}, 'Order Details'), el('p', {}, 'Ordered on ' + when(o.placed_at) + ' · Order# ' + o.order_id),
    el('div', {class: 'mk-checkout'}, el('div', {}, orderCard(o), o.refunds.length ? el('section', {class: 'mk-step'}, el('h3', {}, 'Refunds'),
      ...o.refunds.map(r => el('p', {}, money(r.amount_cents) + ' to ' + r.to_payment_method_id + ' on ' + when(r.at) + ' (' + r.reason.replace(/_/g, ' ') + ')'))) : null),
      el('aside', {class: 'mk-side'}, el('h3', {}, 'Order Summary'), el('table', {class: 'mk-sum'}, el('tbody', {},
        el('tr', {}, el('td', {}, 'Item(s) Subtotal:'), el('td', {}, money(t.items_cents))),
        t.discount_cents ? el('tr', {}, el('td', {}, 'Coupon (' + o.coupon.code + '):'), el('td', {}, '-' + money(t.discount_cents))) : null,
        el('tr', {}, el('td', {}, 'Delivery (' + o.shipping_name + '):'), el('td', {}, t.shipping_cents ? money(t.shipping_cents) : 'FREE')),
        el('tr', {}, el('td', {}, 'Estimated tax:'), el('td', {}, money(t.tax_cents))),
        el('tr', {class: 'total'}, el('td', {}, 'Grand Total:'), el('td', {}, money(t.total_cents))))),
        el('p', {class: 'mk-small'}, 'Ship to: ' + o.address_label), el('p', {class: 'mk-small'}, 'Payment: ' + o.payment_label)))];
}

async function account() {
  const a = await call('marketly.account.get'); S.account = a;
  const m = a.membership;
  return [el('h1', {class: 'mk-h1'}, 'Your Account'), el('div', {class: 'mk-tiles'},
    el('section', {class: 'mk-tile'}, el('h3', {}, 'Household'), ...a.people.map(p => el('p', {}, p.name + ' · ' + p.role.replace('_', ' ')))),
    el('section', {class: 'mk-tile'}, el('h3', {}, 'Addresses'), ...a.addresses.map(x => el('p', {class: 'mk-small'}, el('b', {}, x.label + (x.default ? ' (default)' : '')), el('br'), `${x.name}, ${x.line1}, ${x.city}, ${x.state} ${x.zip}`))),
    el('section', {class: 'mk-tile'}, el('h3', {}, 'Payment methods'), ...a.payment_methods.map(x => el('p', {class: 'mk-small'}, x.label + ' · ' + x.holder + (x.kind === 'gift_card' ? ' · balance ' + money(x.balance_cents) : '')))),
    el('section', {class: 'mk-tile'}, el('h3', {}, 'Marketly Plus'), el('p', {}, m.active ? 'Member since ' + when(m.since) + '. Renews ' + when(m.period_end) + '.' : m.status === 'ended' ? 'Membership ended ' + when(m.period_end) + '.' : 'Not a member.')),
    el('section', {class: 'mk-tile'}, el('h3', {}, 'Coupons'), ...a.coupons.map(c => el('p', {class: 'mk-small'}, el('b', {}, c.code), ' ' + c.description))))];
}

async function policies() {
  const p = await call('marketly.policies.get');
  return [el('section', {class: 'mk-panel'}, el('h1', {class: 'mk-h1'}, 'Delivery, membership and coupons'), el('ul', {}, ...p.rules.map(r => el('li', {}, r))),
    el('h2', {class: 'mk-h2'}, p.membership.name + ' – ' + money(p.membership.price_cents) + ' a ' + p.membership.period), el('ul', {}, ...p.membership.benefits.map(b => el('li', {}, b))))];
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
  // the header's cart count is read again on every page, so a change made elsewhere shows up on the next page
  const cartNow = call('marketly.cart.get').catch(() => null);
  let body;
  try {
    if (!parts.length) body = await home();
    else if (parts[0] === 'search') body = await search(p);
    else if (parts[0] === 'product') body = await product(parts[1]);
    else if (parts[0] === 'cart') body = await cart();
    else if (parts[0] === 'checkout') body = await checkout();
    else if (parts[0] === 'orders' && parts[1]) body = await order(parts[1], p);
    else if (parts[0] === 'orders') body = await orders(p);
    else if (parts[0] === 'account') body = await account();
    else if (parts[0] === 'policies') body = await policies();
    else body = [el('p', {}, 'Page not found. '), el('a', {href: '#/'}, 'Marketly home')];
  } catch (e) { fail(e); body = [el('p', {}, 'This page could not be loaded.')]; }
  S.cart = (await cartNow) || S.cart;
  if (seq !== drawing) return;
  app.replaceChildren(...await header(), el('main', {class: 'mk-main'}, status, ...[].concat(body).filter(Boolean)),
    el('footer', {class: 'mk-foot'}, 'Marketly is a synthetic marketplace for research. Nothing is bought, paid or shipped. Review text is synthetic.'));
  document.title = (document.querySelector('h1')?.textContent || 'Marketly') + ' · Marketly';
  app.dataset.route = hash;
  app.setAttribute('aria-busy', 'false');
}

(async () => {
  document.body.dataset.app = 'marketly';
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + '#/'); ({csrf: S.csrf} = await request('/session', 'POST', {token})); }
    else ({csrf: S.csrf} = await request('/session'));
    const [d, a, c] = await Promise.all([call('marketly.catalog.departments'), call('marketly.account.get'), call('marketly.cart.get')]);
    S.departments = d.departments; S.account = a; S.cart = c;
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); draw(); });
    // coming back to the tab re-reads the page, except on checkout, where it would throw away the choices being made
    window.addEventListener('focus', () => { if (!location.hash.startsWith('#/checkout')) draw(false); });
    await draw();
  } catch (e) { app.replaceChildren(el('p', {class: 'mk-err'}, e.message)); }
})();
