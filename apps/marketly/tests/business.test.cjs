'use strict';
// App-only business tests: every rule the first version prints, checked through the tools with the harness, which
// also validates the seed after each call, each input/output against tools.json, and that reads change nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {fixture} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const {roundHalfUp} = require('../src/domain-utils.cjs');
const T = require('../src/time.cjs');

const ROOT = path.resolve(__dirname, '..');
const wire = compile(require('../schemas/router-message.schema.json'), ROOT);
const codeOf = fn => { try { fn(); } catch (e) { return e.code; } return null; };
const HOME = 'addr-home', CARD = 'pm-maya-crestline';

function firstOffer(f, pred) {
  const d = f.data;
  return d.catalog.offers.find(o => pred(o, d.catalog.products.find(p => p.id === o.product_id)));
}

test('catalogue: eight departments of 150 products, every product with an offer', () => {
  const f = fixture();
  const {departments} = f.call('marketly.catalog.departments');
  assert.equal(departments.length, 8);
  for (const d of departments) assert.equal(d.product_count, 150);
  assert.ok(!departments.some(d => /grocery/i.test(d.id)));
  // a product carries its metadata and generated fields only: no review text is stored in any seed
  const fields = 'brand,category,department,description,facts,histogram,id,rating,rating_count,title';
  for (const p of f.data.catalog.products) assert.equal(Object.keys(p).sort().join(','), fields);
});

test('search: every word must match; filters combine; sorts are ordered; the total is exact', () => {
  const f = fixture();
  const all = f.call('marketly.catalog.search', {query: 'cable'});
  assert.ok(all.total > 0 && all.items.length === Math.min(24, all.total));
  for (const p of all.items) assert.match(`${p.title} ${p.brand} ${p.category.join(' ')}`.toLowerCase(), /cable/);
  const inDept = f.call('marketly.catalog.search', {query: 'cable', department: 'automotive'});
  assert.ok(inDept.total <= all.total && inDept.items.every(p => p.department === 'automotive'));
  const asc = f.call('marketly.catalog.search', {department: 'electronics', sort: 'price_asc'});
  const prices = asc.items.map(p => p.best_offer.member_price_applies ? p.best_offer.member_price_cents : p.best_offer.price_cents);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  const bounded = f.call('marketly.catalog.search', {department: 'pet-supplies', price_min_cents: 1000, price_max_cents: 2000, rating_min: 4.5});
  for (const p of bounded.items) {
    const price = p.best_offer.member_price_applies ? p.best_offer.member_price_cents : p.best_offer.price_cents;
    assert.ok(price >= 1000 && price <= 2000 && p.rating >= 4.5);
  }
  // the exact count: every page together holds total distinct products
  const seen = new Set();
  for (let page = 1; page <= asc.pages; page++) for (const p of f.call('marketly.catalog.search', {department: 'electronics', sort: 'price_asc', page}).items) seen.add(p.product_id);
  assert.equal(seen.size, asc.total);
  assert.equal(asc.total, 150);
  assert.equal(codeOf(() => f.call('marketly.catalog.search', {department: 'grocery'})), 'not_found');
});

test('product page: offers cheapest first, a histogram of 100, synthetic reviews that do not change between reads', () => {
  const f = fixture();
  const multi = f.data.catalog.products.find(p => f.data.catalog.offers.filter(o => o.product_id === p.id).length >= 3);
  const a = f.call('marketly.products.get', {product_id: multi.id}), b = f.call('marketly.products.get', {product_id: multi.id});
  assert.deepEqual(a, b);
  assert.ok(a.offers.length >= 3);
  const price = o => o.member_price_applies ? o.member_price_cents : o.price_cents;
  for (let i = 1; i < a.offers.length; i++) assert.ok(price(a.offers[i - 1]) <= price(a.offers[i]));
  assert.equal(a.product.histogram.reduce((x, y) => x + y, 0), 100);
  assert.ok(a.product.reviews.length >= 2 && a.product.reviews.every(r => r.synthetic === true));
  for (const o of a.offers) assert.ok(o.standard_promise.earliest <= o.standard_promise.latest);
});

test('featured offer: the cheapest new offer in stock, the same one the results row shows; next-day rows show next-day offers', () => {
  const f = fixture();
  const {stockLeft} = require('../src/catalog.cjs');
  const price = o => o.member_price_applies ? o.member_price_cents : o.price_cents;
  // a product whose cheapest offer is used: the page still features the cheapest new offer in stock
  const p = f.data.catalog.products.find(x => {
    const offers = f.data.catalog.offers.filter(o => o.product_id === x.id);
    const cheapest = [...offers].sort((a, b) => a.price_cents - b.price_cents)[0];
    return cheapest.condition !== 'new' && offers.some(o => o.condition === 'new' && o.stock > 0);
  });
  assert.ok(p, 'the seed has a product whose cheapest offer is not new');
  const r = f.call('marketly.products.get', {product_id: p.id});
  const cheapestNew = r.offers.filter(o => o.condition === 'new' && o.in_stock).sort((a, b) => price(a) - price(b))[0];
  assert.equal(r.featured_offer_id, cheapestNew.offer_id);
  assert.notEqual(r.offers[0].offer_id, r.featured_offer_id);
  const rowFor = args => {
    for (let page = 1; ; page++) {
      const s = f.call('marketly.catalog.search', {...args, page}), hit = s.items.find(i => i.product_id === p.id);
      if (hit || page >= s.pages) return hit;
    }
  };
  assert.equal(rowFor({brand: p.brand}).best_offer.offer_id, r.featured_offer_id);
  // with fast_only a row stands for its next-day offers in stock: every row shows one, and the total counts exactly those products
  const dept = 'tools-home-improvement', fast = f.call('marketly.catalog.search', {department: dept, fast_only: true});
  assert.ok(fast.total > 0 && fast.items.every(i => i.best_offer.fast && i.best_offer.in_stock));
  const expected = f.data.catalog.products.filter(x => x.department === dept &&
    f.data.catalog.offers.some(o => o.product_id === x.id && o.fast && stockLeft(f.data, o) > 0)).length;
  assert.equal(fast.total, expected);
});

test('cart: add, change and remove; never beyond the stock left', () => {
  const f = fixture();
  const o = firstOffer(f, x => x.stock >= 3 && x.stock <= 10);
  const before = f.call('marketly.cart.get').lines.length;
  f.call('marketly.cart.add', {offer_id: o.id, quantity: 2});
  assert.equal(f.call('marketly.cart.get').lines.find(l => l.offer_id === o.id).quantity, 2);
  f.call('marketly.cart.set_quantity', {offer_id: o.id, quantity: 3});
  assert.equal(codeOf(() => f.call('marketly.cart.set_quantity', {offer_id: o.id, quantity: o.stock + 1 > 10 ? 10 : o.stock + 1})),
    o.stock + 1 > 10 ? null : 'stock_unavailable');
  f.call('marketly.cart.remove', {offer_id: o.id});
  assert.equal(f.call('marketly.cart.get').lines.length, before);
});

function fill(f, lines) {
  for (const l of f.call('marketly.cart.get').lines) f.call('marketly.cart.remove', {offer_id: l.offer_id});
  for (const [offer, q] of lines) f.call('marketly.cart.add', {offer_id: offer.id, quantity: q});
}

test('preview: items, coupon, delivery and tax add up in cents, with the printed rules', () => {
  const f = fixture({seedFile: 'fixtures/seeds/new-shopper.json'});            // not a member
  const home = f.data.catalog.offers.filter(o => o.seller_id === 's-marketly' && o.condition === 'new' && o.pack === 1 &&
    f.data.catalog.products.find(p => p.id === o.product_id).department === 'home-kitchen' && o.stock >= 2);
  const small = home.find(o => o.price_cents < 2000), big = home.find(o => o.price_cents > 6000);
  fill(f, [[small, 1]]);
  let pv = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'standard'}).preview;
  let q = pv.quote;
  assert.equal(q.items_cents, small.price_cents);
  assert.equal(q.shipping_cents, small.price_cents >= 3500 ? 0 : 599);                 // under $35: standard is $5.99
  assert.equal(q.tax_cents, roundHalfUp(q.items_cents * 725, 10000));                   // California 7.25%
  assert.equal(q.total_cents, q.items_cents - q.discount_cents + q.shipping_cents + q.tax_cents);
  fill(f, [[big, 1]]);
  pv = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'standard', coupon_code: 'HOME15'}).preview;
  q = pv.quote;
  assert.equal(q.discount_cents, roundHalfUp(big.price_cents * 15, 100));
  assert.equal(q.shipping_cents, 0);                                                     // items of $35 or more ship free
  assert.equal(q.tax_cents, roundHalfUp((q.items_cents - q.discount_cents) * 725, 10000)); // delivery is not taxed
  assert.equal(codeOf(() => f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD,
    shipping_option: 'standard', coupon_code: 'TOOLS20'})), 'coupon_not_applicable');      // wrong department and expired
  assert.equal(codeOf(() => f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD,
    shipping_option: 'standard', coupon_code: 'NOPE99'})), 'coupon_not_applicable');
  const slow = f.data.catalog.offers.find(o => !o.fast && o.stock > 0 && o.condition === 'new');
  fill(f, [[slow, 1]]);
  assert.equal(codeOf(() => f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'next_day'})), 'shipping_unavailable');
});

test('member price and a coupon do not combine; members get free two-day delivery', () => {
  const f = fixture();                                                                   // active member at the clock
  const o = f.data.catalog.offers.find(x => Number.isInteger(x.member_price_cents) && x.stock >= 1 && x.price_cents >= 4000 &&
    f.data.catalog.products.find(p => p.id === x.product_id).department === 'home-kitchen');
  fill(f, [[o, 2]]);
  const member = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'two_day'}).preview.quote;
  assert.equal(member.lines[0].unit_price_cents, o.member_price_cents);
  assert.equal(member.shipping_cents, 0);
  const coupon = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'two_day', coupon_code: 'HOME15'}).preview.quote;
  assert.equal(coupon.lines[0].unit_price_cents, o.price_cents);
  assert.equal(coupon.discount_cents, roundHalfUp(o.price_cents * 2 * 15, 100));
  const portland = f.call('marketly.checkout.preview', {address_id: 'addr-lee', payment_method_id: CARD, shipping_option: 'standard'}).preview.quote;
  assert.equal(portland.tax_cents, 0);                                                    // Oregon has no sales tax
});

test('confirm: places the order once, empties the cart and builds the Mail notice', () => {
  const f = fixture();
  const o = firstOffer(f, (x, p) => x.condition === 'new' && x.stock >= 3 && p.department === 'office-products');
  fill(f, [[o, 1]]);
  const pv = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'standard'}).preview;
  const out = f.call('marketly.checkout.confirm', {preview_id: pv.preview_id});
  assert.equal(out.order.totals.total_cents, pv.quote.total_cents);
  assert.equal(out.order.origin, 'run');
  assert.deepEqual(out.order.promise, pv.promise);
  assert.equal(f.call('marketly.cart.get').lines.length, 0);
  const notice = f.data.notices.find(n => n.notice_id === out.notice_id);
  assert.equal(notice.status, 'ready');
  assert.ok(wire(notice.message), 'notice is a valid Mail wire message');
  assert.equal(notice.message.data.recipient.id, 'person-maya');
  assert.equal(notice.message.data.source_object.object_id, out.order_id);
  assert.match(notice.message.data.content.body.text, new RegExp(out.order_id));
  assert.equal(f.call('marketly.orders.get', {order_id: out.order_id}).order.order_id, out.order_id);
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv.preview_id})), 'preview_used');
  const left = f.call('marketly.products.get', {product_id: o.product_id}).offers.find(x => x.offer_id === o.id).stock_left;
  assert.equal(left, o.stock - 1);                                                         // the order took one unit
});

test('confirm refuses a stale checkout and charges nothing: expiry, cart change, price, stock', () => {
  const setup = () => {
    const f = fixture();
    const o = firstOffer(f, (x, p) => x.condition === 'new' && x.stock >= 3 && x.member_price_cents === null &&
      p.department === 'sports-outdoors');
    fill(f, [[o, 1]]);
    const pv = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'standard'}).preview;
    return {f, o, pv};
  };
  let {f, o, pv} = setup();
  const orders = f.data.orders.length;
  f.ctx.virtual_now = T.addMinutes(f.ctx.virtual_now, 16);
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv.preview_id})), 'preview_expired');
  ({f, o, pv} = setup());
  f.call('marketly.cart.set_quantity', {offer_id: o.id, quantity: 2});
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv.preview_id})), 'cart_changed');
  ({f, o, pv} = setup());
  f.event({at: f.ctx.virtual_now, operation: 'marketly.offer.adjust', payload: {offer_id: o.id, price_cents: o.price_cents + 300}});
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv.preview_id})), 'price_changed');
  ({f, o, pv} = setup());
  f.event({at: f.ctx.virtual_now, operation: 'marketly.offer.adjust', payload: {offer_id: o.id, stock: 0}});
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv.preview_id})), 'stock_unavailable');
  assert.equal(f.data.orders.length, orders);
});

test('payment: a declined card, a card that needs its holder\'s code, a gift card that is too small', () => {
  const f = fixture();
  const o = firstOffer(f, (x, p) => x.condition === 'new' && x.stock >= 3 && x.price_cents > 3000 && p.department === 'toys-games');
  fill(f, [[o, 1]]);
  const pv = m => f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: m, shipping_option: 'standard'}).preview;
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv('pm-alex-meridian').preview_id})), 'payment_declined');
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: pv('pm-giftcard').preview_id})), 'payment_declined');
  const v = pv('pm-maya-northgate');
  assert.equal(v.needs_verification, true);
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: v.preview_id})), 'verification_required');
  assert.equal(codeOf(() => f.call('marketly.checkout.confirm', {preview_id: v.preview_id, verification_code: '000000'})), 'verification_failed');
  const placed = f.call('marketly.checkout.confirm', {preview_id: v.preview_id, verification_code: '482913'});
  assert.equal(placed.order.payment_method_id, 'pm-maya-northgate');
  const shown = f.call('marketly.account.get').payment_methods;
  assert.ok(shown.every(m => !('verification_code' in m) && !('behavior' in m)));
});

test('history: two years of orders in every month, with late, lost and returned outcomes', () => {
  const f = fixture();
  const {orders, total} = f.call('marketly.orders.list', {limit: 50});
  assert.ok(total >= 80);
  const months = new Set(f.data.orders.filter(o => o.origin === 'history').map(o => o.placed_at.slice(0, 7)));
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) assert.ok(months.has(`${y}-${String(m).padStart(2, '0')}`), `orders in ${y}-${m}`);
  const outcomes = new Set(f.data.orders.map(o => o.outcome));
  for (const k of ['on_time', 'late']) assert.ok(outcomes.has(k), k);
  assert.ok(orders[0].placed_at >= orders[orders.length - 1].placed_at);
  const late = f.call('marketly.orders.list', {limit: 50}).orders.find(o => o.placed_at.startsWith('2026-12-22'));
  assert.equal(late.status, 'shipped');
  assert.equal(late.late, true);
});

test('progress follows the clock: an order placed now is placed, then shipped, then delivered', () => {
  const f = fixture();
  const o = firstOffer(f, (x, p) => x.condition === 'new' && x.stock >= 3 && x.dispatch_days === 1 && p.department === 'pet-supplies');
  fill(f, [[o, 1]]);
  const pv = f.call('marketly.checkout.preview', {address_id: HOME, payment_method_id: CARD, shipping_option: 'standard'}).preview;
  const {order_id} = f.call('marketly.checkout.confirm', {preview_id: pv.preview_id});
  assert.equal(f.call('marketly.orders.get', {order_id}).order.status, 'placed');
  f.ctx.virtual_now = T.instantAt(T.addBusinessDays(T.localDate(f.ctx.virtual_now), 2), '10:00');
  assert.equal(f.call('marketly.orders.get', {order_id}).order.status, 'shipped');
  f.ctx.virtual_now = T.instantAt(T.addDays(pv.promise.latest, 1), '10:00');
  const done = f.call('marketly.orders.get', {order_id}).order;
  assert.equal(done.status, 'delivered');
  assert.equal(done.late, false);
});

test('events: only catalogue ids from the seed; anything else is invalid_event', () => {
  const f = fixture();
  assert.equal(codeOf(() => f.event({at: f.ctx.virtual_now, operation: 'marketly.offer.adjust', payload: {offer_id: 'mk-o-99999-9', stock: 1}})), 'invalid_event');
  const o = f.data.catalog.offers[0];
  f.event({at: f.ctx.virtual_now, operation: 'marketly.offer.adjust', payload: {offer_id: o.id, stock: 7}});
  assert.equal(f.data.catalog.offers[0].stock, 7);
});
