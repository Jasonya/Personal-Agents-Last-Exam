'use strict';
// Seed validation and the object list Core counts on env.load_seed.
const {fail, references} = require('./domain-utils.cjs');

function unique(list, key, what) {
  const seen = new Set();
  for (const x of list) {
    if (seen.has(x[key])) fail('invalid_seed', 'Duplicate ' + what + ' id ' + x[key] + '.');
    seen.add(x[key]);
  }
  return seen;
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const c = data.catalog, h = data.household;
  const depts = unique(c.departments, 'id', 'department');
  const sellers = unique(c.sellers, 'id', 'seller');
  const products = unique(c.products, 'id', 'product');
  const offers = unique(c.offers, 'id', 'offer');
  for (const p of c.products) if (!depts.has(p.department)) fail('invalid_seed', 'Product ' + p.id + ' names an unknown department.');
  for (const o of c.offers) {
    if (!products.has(o.product_id) || !sellers.has(o.seller_id)) fail('invalid_seed', 'Offer ' + o.id + ' names an unknown product or seller.');
    if (Number.isInteger(o.member_price_cents) && o.member_price_cents >= o.price_cents) fail('invalid_seed', 'Offer ' + o.id + ': member price not below price.');
  }
  for (const p of c.products) if (!c.offers.some(o => o.product_id === p.id)) fail('invalid_seed', 'Product ' + p.id + ' has no offer.');
  const people = unique(h.people, 'person_id', 'person');
  const addresses = unique(h.addresses, 'address_id', 'address');
  const methods = unique(h.payment_methods, 'payment_method_id', 'payment method');
  for (const a of h.addresses) if (!people.has(a.person_id)) fail('invalid_seed', 'Address ' + a.address_id + ' names an unknown person.');
  for (const m of h.payment_methods) if (!people.has(m.person_id)) fail('invalid_seed', 'Payment method ' + m.payment_method_id + ' names an unknown person.');
  if (h.membership && !people.has(h.membership.holder_person_id)) fail('invalid_seed', 'Membership holder is not in the household.');
  unique(data.orders, 'order_id', 'order');
  for (const o of data.orders) {
    if (!addresses.has(o.address_id) || !methods.has(o.payment_method_id) || !people.has(o.person_id)) {
      fail('invalid_seed', 'Order ' + o.order_id + ' names an unknown address, payment method or person.');
    }
    for (const l of o.lines) if (!offers.has(l.offer_id)) fail('invalid_seed', 'Order ' + o.order_id + ' names an unknown offer.');
    const items = o.lines.reduce((a, l) => a + l.line_cents, 0);
    const t = o.totals;
    if (items !== t.items_cents || t.items_cents - t.discount_cents + t.shipping_cents + t.tax_cents !== t.total_cents) {
      fail('invalid_seed', 'Order ' + o.order_id + ' totals do not add up.');
    }
  }
  for (const l of data.cart.lines) if (!offers.has(l.offer_id)) fail('invalid_seed', 'Cart names an unknown offer.');
  unique(data.previews, 'preview_id', 'preview');
  unique(data.notices, 'notice_id', 'notice');
}

const objects = data => [...data.catalog.products.map(p => p.id), ...data.catalog.offers.map(o => o.id),
  ...data.orders.map(o => o.order_id)];

module.exports = {validateSeed, records: data => data.catalog.products, objects, references: () => [],
  assetReferences: () => []};
