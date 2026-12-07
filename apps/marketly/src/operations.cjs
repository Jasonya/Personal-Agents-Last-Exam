'use strict';
// Business operations. Pure: every result is computed from the state Core passes in and ctx.virtual_now.
const {fail, money, nextId} = require('./domain-utils.cjs');
const T = require('./time.cjs');
const catalog = require('./catalog.cjs');
const pricing = require('./pricing.cjs');
const promise = require('./promise.cjs');
const notices = require('./notices.cjs');

const PREVIEW_MINUTES = 15;
const PREVIEWS_KEPT = 20;
const MAX_QTY = 10;

const person = (data, id) => data.household.people.find(p => p.person_id === id);
const address = (data, id) => data.household.addresses.find(a => a.address_id === id);
const payment = (data, id) => data.household.payment_methods.find(m => m.payment_method_id === id);
const sellerName = (data, id) => (data.catalog.sellers.find(s => s.id === id) || {}).name || id;
const shippingName = (data, id) => (data.catalog.shipping.find(s => s.id === id) || {}).name || id;
const addressLabel = a => `${a.name}, ${a.line1}, ${a.city}, ${a.state} ${a.zip}`;
const paymentLabel = m => (m.kind === 'gift_card' ? `Gift card ending ${m.last4}` : `${m.brand} ending ${m.last4}`);

function publicPayment(m) {
  // the verification code and the decline behaviour are the bank's, never shown
  const {verification_code, behavior, ...shown} = m;
  return {...shown, label: paymentLabel(m), needs_verification: behavior === 'verify'};
}

function membershipView(data, now) {
  const m = data.household.membership;
  if (!m) return {status: 'none', active: false};
  return {...m, active: pricing.isMember(data, now), plan: data.catalog.membership};
}

function account(data, now) {
  const h = data.household;
  return {account_id: data.account_id, owner_person_id: data.owner_person_id, people: h.people,
    addresses: h.addresses, payment_methods: h.payment_methods.map(publicPayment), membership: membershipView(data, now),
    coupons: data.catalog.coupons.map(c => ({code: c.code, description: c.description, expires_at: c.expires_at || null}))};
}

function cartView(data, now) {
  const lines = data.cart.lines.map(l => {
    const o = pricing.offerById(data, l.offer_id), p = pricing.productById(data, o.product_id);
    const member = pricing.isMember(data, now) && Number.isInteger(o.member_price_cents);
    const unit = member ? o.member_price_cents : o.price_cents;
    const left = catalog.stockLeft(data, o);
    return {offer_id: o.id, product_id: p.id, title: p.title, brand: p.brand, department: p.department, seller_id: o.seller_id,
      seller_name: sellerName(data, o.seller_id), condition: o.condition, pack: o.pack, quantity: l.quantity,
      unit_price_cents: unit, member_price_applied: member, line_cents: unit * l.quantity, in_stock: left >= l.quantity,
      stock_left: left, fast: !!o.fast, added_at: l.added_at};
  });
  const subtotal = lines.reduce((a, l) => a + l.line_cents, 0);
  const standard = data.catalog.shipping.find(s => s.id === 'standard');
  return {lines, item_count: lines.reduce((a, l) => a + l.quantity, 0), subtotal_cents: subtotal,
    free_standard_delivery_at_cents: standard.free_over_cents,
    free_standard_delivery_remaining_cents: Math.max(0, standard.free_over_cents - subtotal)};
}

function orderView(data, o, now) {
  const a = address(data, o.address_id), m = payment(data, o.payment_method_id);
  const prog = promise.progress(o, now);
  return {order_id: o.order_id, origin: o.origin, placed_at: o.placed_at, person_id: o.person_id,
    address_id: o.address_id, address_label: a ? addressLabel(a) : o.address_id,
    payment_method_id: o.payment_method_id, payment_label: m ? paymentLabel(m) : o.payment_method_id,
    shipping_option: o.shipping_option, shipping_name: shippingName(data, o.shipping_option),
    lines: o.lines.map(l => ({...l, seller_name: sellerName(data, l.seller_id)})),
    coupon: o.coupon || null, member_pricing: !!o.member_pricing, totals: o.totals, promise: o.promise,
    status: prog.status, late: prog.late, ships_on: prog.ships_on, delivered_on: prog.delivers_on,
    cancelled_at: o.cancelled_at || null, returns: o.returns || [], refunds: o.refunds || [],
    notice_ids: data.notices.filter(n => n.order_id === o.order_id).map(n => n.notice_id)};
}

function orders(data, args, now) {
  let list = data.orders.map(o => orderView(data, o, now));
  if (args.status) list = list.filter(o => o.status === args.status);
  if (args.year) list = list.filter(o => o.placed_at.startsWith(String(args.year)));
  list.sort((a, b) => Date.parse(b.placed_at) - Date.parse(a.placed_at) || b.order_id.localeCompare(a.order_id));
  const offset = args.offset || 0, limit = args.limit || 10;
  return {total: list.length, offset, limit, orders: list.slice(offset, offset + limit)};
}

function setLine(data, offerId, quantity, now) {
  const o = pricing.offerById(data, offerId);
  if (!o) fail('not_found', 'Offer not found: ' + offerId);
  const lines = data.cart.lines, i = lines.findIndex(l => l.offer_id === offerId);
  if (quantity <= 0) { if (i >= 0) lines.splice(i, 1); return; }
  if (quantity > MAX_QTY) fail('invalid_arguments', 'At most ' + MAX_QTY + ' of one offer per order.');
  const left = catalog.stockLeft(data, o);
  if (quantity > left) fail('stock_unavailable', left ? `Only ${left} left in stock from this seller.` : 'This offer is out of stock.');
  if (i >= 0) lines[i].quantity = quantity;
  else lines.push({offer_id: offerId, quantity, added_at: now});
}

function preview(ctx, data, args) {
  const now = ctx.virtual_now;
  const a = address(data, args.address_id), m = payment(data, args.payment_method_id);
  if (!a) fail('not_found', 'Address not found: ' + args.address_id);
  if (!m) fail('not_found', 'Payment method not found: ' + args.payment_method_id);
  if (m.kind === 'card' && (m.exp_year < Number(T.localDate(now).slice(0, 4)) ||
      (m.exp_year === Number(T.localDate(now).slice(0, 4)) && m.exp_month < Number(T.localDate(now).slice(5, 7))))) {
    fail('card_expired', paymentLabel(m) + ' has expired.');
  }
  for (const l of data.cart.lines) {
    const o = pricing.offerById(data, l.offer_id);
    if (catalog.stockLeft(data, o) < l.quantity) fail('stock_unavailable', 'Not enough stock for ' + pricing.productById(data, o.product_id).title + '.');
  }
  const q = pricing.quote(data, data.cart.lines, {state: a.state, shipping_option: args.shipping_option,
    coupon_code: args.coupon_code, now});
  const option = data.catalog.shipping.find(s => s.id === args.shipping_option);
  const offers = data.cart.lines.map(l => pricing.offerById(data, l.offer_id));
  const id = nextId(data, 'preview', 'mk-pv');
  const record = {preview_id: id, created_at: now, expires_at: T.addMinutes(now, PREVIEW_MINUTES), used: false,
    person_id: data.owner_person_id, address_id: a.address_id, payment_method_id: m.payment_method_id,
    shipping_option: option.id, coupon_code: q.coupon ? q.coupon.code : null,
    cart: data.cart.lines.map(l => ({offer_id: l.offer_id, quantity: l.quantity})),
    quote: q, promise: promise.window(offers, option, now)};
  data.previews.push(record);
  // keep the newest previews only; an expired or used one cannot be confirmed anyway
  while (data.previews.length > PREVIEWS_KEPT) data.previews.shift();
  return {...record, address_label: addressLabel(a), payment_label: paymentLabel(m), shipping_name: option.name,
    needs_verification: m.behavior === 'verify'};
}

function confirm(ctx, data, args) {
  const now = ctx.virtual_now;
  const pv = data.previews.find(p => p.preview_id === args.preview_id);
  if (!pv) fail('not_found', 'Preview not found: ' + args.preview_id);
  if (pv.used) fail('preview_used', 'This checkout was already placed. Start checkout again.');
  if (!T.before(now, pv.expires_at)) fail('preview_expired', 'This checkout expired. Review the order again.');
  const same = JSON.stringify(pv.cart) === JSON.stringify(data.cart.lines.map(l => ({offer_id: l.offer_id, quantity: l.quantity})));
  if (!same) fail('cart_changed', 'Your cart changed after this review. Review the order again.');
  for (const l of pv.cart) {
    const o = pricing.offerById(data, l.offer_id);
    const left = catalog.stockLeft(data, o);
    if (left < l.quantity) {
      fail('stock_unavailable', `${pricing.productById(data, o.product_id).title}: ${left ? 'only ' + left + ' left' : 'now out of stock'}. Nothing was charged.`);
    }
  }
  const a = address(data, pv.address_id), m = payment(data, pv.payment_method_id);
  const q = pricing.quote(data, pv.cart, {state: a.state, shipping_option: pv.shipping_option, coupon_code: pv.coupon_code, now});
  if (q.total_cents !== pv.quote.total_cents || JSON.stringify(q.lines.map(l => l.unit_price_cents)) !==
      JSON.stringify(pv.quote.lines.map(l => l.unit_price_cents))) {
    fail('price_changed', `The total is now ${money(q.total_cents)} (was ${money(pv.quote.total_cents)}). Review the order again.`);
  }
  const option = data.catalog.shipping.find(s => s.id === pv.shipping_option);
  const offers = pv.cart.map(l => pricing.offerById(data, l.offer_id));
  const win = promise.window(offers, option, now);
  if (win.latest > pv.promise.latest) {
    fail('promise_changed', `Delivery now arrives by ${win.latest} (was ${pv.promise.latest}). Review the order again.`);
  }
  if (m.behavior === 'decline') fail('payment_declined', paymentLabel(m) + ' was declined. Choose another payment method.');
  if (m.behavior === 'verify') {
    if (!args.verification_code) fail('verification_required', paymentLabel(m) + ' needs the verification code from its holder.');
    if (args.verification_code !== m.verification_code) fail('verification_failed', 'That verification code does not match.');
  }
  if (m.kind === 'gift_card' && m.balance_cents < q.total_cents) {
    fail('payment_declined', `The gift card balance is ${money(m.balance_cents)}, less than ${money(q.total_cents)}.`);
  }
  const orderId = nextId(data, 'order', 'MK-' + T.localDate(now).slice(2, 4) + T.localDate(now).slice(5, 7));
  const order = {order_id: orderId, origin: 'run', placed_at: now, person_id: pv.person_id, address_id: a.address_id,
    payment_method_id: m.payment_method_id, shipping_option: option.id,
    dispatch_days: Math.max(1, ...offers.map(o => o.dispatch_days || 1)),
    coupon: q.coupon ? {code: q.coupon.code, discount_cents: q.coupon.discount_cents} : null,
    member_pricing: q.member_pricing, promise: win,
    lines: q.lines.map((l, i) => ({line_id: `${orderId}-L${i + 1}`, offer_id: l.offer_id, product_id: l.product_id,
      title: l.title, seller_id: l.seller_id, condition: l.condition, pack: l.pack, quantity: l.quantity,
      unit_price_cents: l.unit_price_cents, member_price_applied: l.member_price_applied, line_cents: l.line_cents,
      units: Array.from({length: l.quantity}, (_, k) => `${orderId}-L${i + 1}-U${k + 1}`)})),
    totals: {items_cents: q.items_cents, discount_cents: q.discount_cents, shipping_cents: q.shipping_cents,
      tax_cents: q.tax_cents, tax_rate_bp: q.tax_rate_bp, total_cents: q.total_cents, currency: 'USD'},
    charges: [{payment_method_id: m.payment_method_id, amount_cents: q.total_cents, at: now, kind: 'charge'}],
    outcome: null, delivered_on: null, cancelled_at: null, returns: [], refunds: [], preview_id: pv.preview_id};
  data.orders.push(order);
  if (m.kind === 'gift_card') m.balance_cents -= q.total_cents;
  pv.used = true;
  data.cart.lines = [];
  const view = orderView(data, order, now);
  const notice = notices.orderConfirmed(ctx, data, order, view);
  return {order_id: orderId, order: orderView(data, order, now), notice_id: notice.notice_id};
}

function policies(data) {
  const c = data.catalog;
  return {shipping: c.shipping, membership: c.membership, coupons: c.coupons.map(x => ({code: x.code,
    description: x.description, kind: x.kind, value: x.value, min_subtotal_cents: x.min_subtotal_cents,
    departments: x.departments || null, once_per_account: !!x.once_per_account, expires_at: x.expires_at || null})),
    rules: c.policies.rules, tax_bp: c.tax_bp, counting_zone: T.ZONE, checkout_preview_minutes: PREVIEW_MINUTES,
    order_cutoff_hour: promise.CUTOFF_HOUR};
}

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  let result;
  switch (name) {
    case 'marketly.catalog.departments':
      result = {departments: data.catalog.departments.map(d => ({...d,
        product_count: data.catalog.products.filter(p => p.department === d.id).length}))};
      break;
    case 'marketly.catalog.search': result = catalog.search(data, args, now); break;
    case 'marketly.products.get': {
      const home = data.household.addresses.find(a => a.default) || data.household.addresses[0];
      result = catalog.product(data, args.product_id, now, home && home.state);
      break;
    }
    case 'marketly.policies.get': result = policies(data); break;
    case 'marketly.account.get': result = account(data, now); break;
    case 'marketly.cart.get': result = cartView(data, now); break;
    case 'marketly.orders.list': result = orders(data, args, now); break;
    case 'marketly.orders.get': {
      const o = data.orders.find(x => x.order_id === args.order_id);
      if (!o) fail('not_found', 'Order not found: ' + args.order_id);
      result = {order: orderView(data, o, now)};
      break;
    }
    case 'marketly.cart.add': {
      const current = data.cart.lines.find(l => l.offer_id === args.offer_id);
      setLine(data, args.offer_id, (current ? current.quantity : 0) + (args.quantity || 1), now);
      result = {cart: cartView(data, now)};
      break;
    }
    case 'marketly.cart.set_quantity': setLine(data, args.offer_id, args.quantity, now); result = {cart: cartView(data, now)}; break;
    case 'marketly.cart.remove': setLine(data, args.offer_id, 0, now); result = {cart: cartView(data, now)}; break;
    case 'marketly.checkout.preview': result = {preview: preview(ctx, data, args)}; break;
    case 'marketly.checkout.confirm': result = confirm(ctx, data, args); break;
    default: fail('unknown_tool', 'Unknown Marketly operation: ' + name);
  }
  return {data, result};
}

module.exports = {handleTool, orderView, cartView, account, addressLabel, paymentLabel};
