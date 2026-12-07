'use strict';
// Every charge in exact cents. The printed rules (marketly.policies.get and the checkout page) are these functions.
const {fail, roundHalfUp, money} = require('./domain-utils.cjs');
const {before} = require('./time.cjs');

const offerById = (data, id) => data.catalog.offers.find(o => o.id === id);
const productById = (data, id) => data.catalog.products.find(p => p.id === id);

function isMember(data, now) {
  const m = data.household.membership;
  return !!m && m.status === 'active' && !before(now, m.period_start) && before(now, m.period_end);
}

function couponCheck(data, code, lines, now) {
  const c = data.catalog.coupons.find(x => x.code.toUpperCase() === String(code).toUpperCase());
  if (!c) fail('coupon_not_applicable', 'That code is not valid.');
  if (c.expires_at && !before(now, c.expires_at)) fail('coupon_not_applicable', c.code + ' has expired.');
  const used = data.orders.filter(o => o.coupon && o.coupon.code === c.code && !o.cancelled_at).length;
  if (c.once_per_account && used > 0) fail('coupon_not_applicable', c.code + ' has already been used on this account.');
  const eligible = lines.filter(l => !c.departments || c.departments.includes(l.product.department));
  if (!eligible.length) fail('coupon_not_applicable', c.code + ' applies only to ' + c.departments.join(', ') + '.');
  const base = eligible.reduce((a, l) => a + l.offer.price_cents * l.quantity, 0);
  if (base < c.min_subtotal_cents) {
    fail('coupon_not_applicable', c.code + ' needs at least ' + money(c.min_subtotal_cents) + ' of the items it covers.');
  }
  const discount = c.kind === 'percent' ? roundHalfUp(base * c.value, 100) : Math.min(c.value, base);
  return {code: c.code, kind: c.kind, value: c.value, base_cents: base, discount_cents: discount};
}

// cartLines: [{offer_id, quantity}]. The member price and a coupon do not combine: with a coupon every line is charged
// at the regular price, so a member compares the two quotes.
function quote(data, cartLines, {state, shipping_option, coupon_code, now}) {
  const member = isMember(data, now);
  const lines = cartLines.map(l => {
    const offer = offerById(data, l.offer_id);
    if (!offer) fail('not_found', 'Offer not found: ' + l.offer_id);
    return {offer, product: productById(data, offer.product_id), quantity: l.quantity};
  });
  if (!lines.length) fail('invalid_state', 'The cart is empty.');
  const coupon = coupon_code ? couponCheck(data, coupon_code, lines, now) : null;
  const priced = lines.map(l => {
    const memberPrice = member && !coupon && Number.isInteger(l.offer.member_price_cents);
    const unit = memberPrice ? l.offer.member_price_cents : l.offer.price_cents;
    return {offer_id: l.offer.id, product_id: l.product.id, title: l.product.title, seller_id: l.offer.seller_id,
      condition: l.offer.condition, pack: l.offer.pack, quantity: l.quantity, regular_price_cents: l.offer.price_cents,
      unit_price_cents: unit, member_price_applied: memberPrice, line_cents: unit * l.quantity};
  });
  const items = priced.reduce((a, l) => a + l.line_cents, 0);
  const discount = coupon ? coupon.discount_cents : 0;
  const option = data.catalog.shipping.find(s => s.id === shipping_option);
  if (!option) fail('invalid_arguments', 'Unknown delivery option: ' + shipping_option);
  if (option.requires_fast && lines.some(l => !l.offer.fast)) {
    fail('shipping_unavailable', option.name + ' is offered only when every item can ship that fast.');
  }
  let shipping = option.price_cents, why = 'standard_rate';
  if (member && option.members_free) { shipping = 0; why = 'membership'; }
  else if (option.free_over_cents && items >= option.free_over_cents) { shipping = 0; why = 'order_total'; }
  else if (member && Number.isInteger(option.member_price_cents)) { shipping = option.member_price_cents; why = 'member_rate'; }
  const rate = data.catalog.tax_bp[state];
  if (!Number.isInteger(rate)) fail('address_unsupported', 'Marketly does not deliver to ' + state + '.');
  const tax = roundHalfUp((items - discount) * rate, 10000);
  return {lines: priced, member, member_pricing: priced.some(l => l.member_price_applied), coupon,
    items_cents: items, discount_cents: discount, shipping_option: option.id, shipping_cents: shipping,
    shipping_reason: why, tax_rate_bp: rate, tax_cents: tax, total_cents: items - discount + shipping + tax,
    currency: 'USD'};
}

module.exports = {quote, isMember, offerById, productById, couponCheck};
