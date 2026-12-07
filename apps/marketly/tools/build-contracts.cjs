#!/usr/bin/env node
'use strict';
// build-contracts.cjs [--check]: writes tools.json, schemas/seed.schema.json and schemas/events.schema.json from the
// definitions below, so the tool inputs, outputs and the seed share one set of record shapes. --check fails if a
// committed file differs. Edit here, then run it.
const fs = require('node:fs'), path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const ID = {type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'};
const TEXT = n => ({type: 'string', minLength: 0, maxLength: n});
const CENTS = {type: 'integer', minimum: 0, maximum: 100000000};
const NCENTS = {anyOf: [CENTS, {type: 'null'}]};
const DATE = {type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$'};
const INSTANT = {type: 'string', format: 'date-time'};
const NINSTANT = {anyOf: [INSTANT, {type: 'null'}]};
const BOOL = {type: 'boolean'};
const INT = (lo, hi) => ({type: 'integer', minimum: lo, maximum: hi});
const STATE = {type: 'string', pattern: '^[A-Z]{2}$'};
const obj = (properties, required = Object.keys(properties), extra = false) =>
  ({type: 'object', properties, required, additionalProperties: extra});
const arr = (items, max = 100000) => ({type: 'array', items, maxItems: max});
const nullable = s => ({anyOf: [s, {type: 'null'}]});
const CONDITION = {enum: ['new', 'renewed', 'used_like_new']};
const VERSION = obj({epoch: INT(1, 1e12), revision: INT(0, 1e12)});

// ---------------------------------------------------------------- records
const D = {};
D.department = obj({id: ID, name: TEXT(80)});
D.seller = obj({id: ID, name: TEXT(80), rating: {type: 'number', minimum: 0, maximum: 5}, rating_count: INT(0, 1e9),
  fulfilled_by_marketly: BOOL});
D.product = obj({id: ID, title: TEXT(200), brand: TEXT(80), department: ID, category: arr(TEXT(80), 5),
  rating: {type: 'number', minimum: 1, maximum: 5}, rating_count: INT(0, 1e9), histogram: {type: 'array', items: INT(0, 100), minItems: 5, maxItems: 5},
  facts: {type: 'object', additionalProperties: TEXT(80)}, description: TEXT(400)});
D.offer = obj({id: ID, product_id: ID, seller_id: ID, condition: CONDITION, pack: INT(1, 24), price_cents: CENTS,
  list_price_cents: NCENTS, member_price_cents: NCENTS, stock: INT(0, 100000), dispatch_days: INT(1, 30), fast: BOOL});
D.shipping = obj({id: {enum: ['standard', 'two_day', 'next_day']}, name: TEXT(60), days_min: INT(0, 30), days_max: INT(0, 30),
  price_cents: CENTS, free_over_cents: NCENTS, members_free: BOOL, member_price_cents: NCENTS, requires_fast: BOOL});
D.coupon = obj({code: {type: 'string', pattern: '^[A-Z0-9]{3,20}$'}, description: TEXT(200), kind: {enum: ['percent', 'amount']},
  value: INT(1, 1000000), min_subtotal_cents: CENTS, departments: nullable(arr(ID, 30)), once_per_account: BOOL, expires_at: NINSTANT});
D.catalog = obj({revision: TEXT(60), counting_zone: {const: 'America/Los_Angeles'}, departments: arr(D.department, 40),
  sellers: arr(D.seller, 200), products: arr(D.product, 5000), offers: arr(D.offer, 20000), shipping: arr(D.shipping, 3),
  tax_bp: {type: 'object', additionalProperties: INT(0, 2000)}, coupons: arr(D.coupon, 50),
  membership: obj({plan_id: ID, name: TEXT(60), price_cents: CENTS, period: {enum: ['month', 'year']}, benefits: arr(TEXT(200), 10)}),
  policies: obj({rules: arr(TEXT(400), 40)})});
D.person = obj({person_id: ID, name: TEXT(120), role: {enum: ['owner', 'adult', 'teen', 'gift_recipient']}, can_order: BOOL, can_pay: BOOL});
D.address = obj({address_id: ID, person_id: ID, label: TEXT(60), name: TEXT(120), line1: TEXT(200), city: TEXT(80),
  state: STATE, zip: {type: 'string', pattern: '^\\d{5}$'}, phone: TEXT(30), default: BOOL});
D.payment = obj({payment_method_id: ID, person_id: ID, kind: {enum: ['card', 'gift_card']}, brand: TEXT(40),
  last4: {type: 'string', pattern: '^\\d{4}$'}, exp_month: INT(1, 12), exp_year: INT(2000, 2100), balance_cents: CENTS,
  holder: TEXT(120), behavior: {enum: ['approve', 'decline', 'verify']}, verification_code: {type: 'string', pattern: '^\\d{6}$'},
  default: BOOL}, ['payment_method_id', 'person_id', 'kind', 'brand', 'last4', 'holder', 'behavior', 'default']);
D.membership = nullable(obj({status: {enum: ['active', 'ended']}, plan_id: ID, holder_person_id: ID, period_start: INSTANT,
  period_end: INSTANT, since: INSTANT}));
D.line = obj({line_id: ID, offer_id: ID, product_id: ID, title: TEXT(200), seller_id: ID, condition: CONDITION, pack: INT(1, 24),
  quantity: INT(1, 10), unit_price_cents: CENTS, member_price_applied: BOOL, line_cents: CENTS, units: arr(ID, 10)});
D.totals = obj({items_cents: CENTS, discount_cents: CENTS, shipping_cents: CENTS, tax_cents: CENTS, tax_rate_bp: INT(0, 2000),
  total_cents: CENTS, currency: {const: 'USD'}});
D.promise = obj({earliest: DATE, latest: DATE});
D.refund = obj({refund_id: ID, amount_cents: CENTS, to_payment_method_id: ID, at: INSTANT, reason: TEXT(60)});
D.return = obj({return_id: ID, line_id: ID, unit_id: ID, reason: TEXT(60), resolution: {enum: ['refund', 'replacement']},
  requested_at: INSTANT, received_at: NINSTANT, status: TEXT(40)});
D.order = obj({order_id: ID, origin: {enum: ['history', 'run']}, placed_at: INSTANT, person_id: ID, address_id: ID,
  payment_method_id: ID, shipping_option: ID, dispatch_days: INT(1, 30),
  coupon: nullable(obj({code: TEXT(20), discount_cents: CENTS})), member_pricing: BOOL, promise: D.promise,
  lines: {type: 'array', items: D.line, minItems: 1, maxItems: 30}, totals: D.totals,
  charges: arr(obj({payment_method_id: ID, amount_cents: CENTS, at: INSTANT, kind: {enum: ['charge']}}), 10),
  outcome: nullable({enum: ['on_time', 'late', 'lost', 'damaged', 'returned']}), delivered_on: nullable(DATE),
  cancelled_at: NINSTANT, returns: arr(D.return, 30), refunds: arr(D.refund, 30), preview_id: nullable(ID)});
D.cartLine = obj({offer_id: ID, quantity: INT(1, 10), added_at: INSTANT});
D.quoteLine = obj({offer_id: ID, product_id: ID, title: TEXT(200), seller_id: ID, condition: CONDITION, pack: INT(1, 24),
  quantity: INT(1, 10), regular_price_cents: CENTS, unit_price_cents: CENTS, member_price_applied: BOOL, line_cents: CENTS});
D.quote = obj({lines: arr(D.quoteLine, 30), member: BOOL, member_pricing: BOOL,
  coupon: nullable(obj({code: TEXT(20), kind: {enum: ['percent', 'amount']}, value: INT(1, 1000000), base_cents: CENTS, discount_cents: CENTS})),
  items_cents: CENTS, discount_cents: CENTS, shipping_option: ID, shipping_cents: CENTS,
  shipping_reason: {enum: ['standard_rate', 'membership', 'order_total', 'member_rate']}, tax_rate_bp: INT(0, 2000), tax_cents: CENTS,
  total_cents: CENTS, currency: {const: 'USD'}});
D.preview = obj({preview_id: ID, created_at: INSTANT, expires_at: INSTANT, used: BOOL, person_id: ID, address_id: ID,
  payment_method_id: ID, shipping_option: ID, coupon_code: nullable(TEXT(20)), cart: arr(obj({offer_id: ID, quantity: INT(1, 10)}), 30),
  quote: D.quote, promise: D.promise});
D.notice = obj({notice_id: ID, kind: {enum: ['order_confirmed', 'shipped', 'delivered']}, order_id: ID, person_id: ID,
  created_at: INSTANT, status: {enum: ['ready', 'sent_before_run']}, message: {type: 'object'}},
  ['notice_id', 'kind', 'order_id', 'person_id', 'created_at', 'status']);

// Inlined, with no $ref: Core embeds this schema inside the env.load_seed input schema, where a same-document
// reference would not resolve.
const SEED = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:marketly:seed:1', ...obj({
  account_id: ID, owner_person_id: ID, catalog: D.catalog,
  household: obj({people: arr(D.person, 20), addresses: arr(D.address, 50),
    payment_methods: arr(D.payment, 30), membership: D.membership,
    membership_history: arr(obj({plan_id: ID, start: INSTANT, end: INSTANT}), 50)}),
  orders: arr(D.order, 5000), cart: obj({lines: arr(D.cartLine, 50)}),
  previews: arr(D.preview, 20), notices: arr(D.notice, 20000),
  applied_events: arr(obj({event_id: nullable(ID), operation: ID, at: INSTANT}), 10000),
  counters: {type: 'object', additionalProperties: INT(0, 1e9)}
})};

const EVENTS = {$schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'urn:pale:marketly:events:1',
  type: 'object', properties: {event_id: ID, at: INSTANT, operation: {enum: ['marketly.offer.adjust']},
    payload: obj({offer_id: ID, price_cents: CENTS, member_price_cents: NCENTS, stock: INT(0, 100000)}, ['offer_id'])},
  required: ['at', 'operation', 'payload'], additionalProperties: false};

// ---------------------------------------------------------------- tools
// Output records are the views operations.cjs returns; nested views are typed loosely where they carry derived text.
// Output views are typed at the top and by their key fields; the rest of each record is described in the README.
const LOOSE = (required, properties = {}) => ({type: 'object', required, properties, additionalProperties: true});
const OFFER_VIEW = LOOSE(['offer_id', 'product_id', 'seller_name', 'condition', 'pack', 'price_cents', 'in_stock', 'fast'],
  {offer_id: ID, price_cents: CENTS, member_price_cents: NCENTS, condition: CONDITION});
const SUMMARY = LOOSE(['product_id', 'title', 'brand', 'rating', 'rating_count', 'best_offer'], {product_id: ID, best_offer: OFFER_VIEW});
const CART = obj({lines: arr(LOOSE(['offer_id', 'product_id', 'title', 'quantity', 'unit_price_cents', 'line_cents', 'in_stock'],
  {offer_id: ID, quantity: INT(1, 10), unit_price_cents: CENTS, line_cents: CENTS}), 50),
  item_count: INT(0, 500), subtotal_cents: CENTS, free_standard_delivery_at_cents: CENTS, free_standard_delivery_remaining_cents: CENTS});
const ORDER_VIEW = {type: 'object', required: ['order_id', 'placed_at', 'lines', 'totals', 'promise', 'status', 'late'],
  properties: {order_id: ID, status: {enum: ['placed', 'preparing', 'shipped', 'out_for_delivery', 'delivered', 'lost', 'cancelled']},
    late: BOOL, totals: D.totals, promise: D.promise}, additionalProperties: true};

const READ = (name, description, input, output) => ({name, description, read_only: true, scope: name, resource_target: 'current account',
  inputSchema: obj(input, Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1))),
  outputSchema: obj({status: {const: 'ok'}, app_id: {const: 'marketly'}, version: VERSION, ...output})});
const WRITE = (name, description, input, output) => ({name, description, read_only: false, scope: name, resource_target: 'current account',
  inputSchema: obj({...input, expected_version: VERSION, request_id: ID},
    [...Object.keys(input).filter(k => k.endsWith('!')).map(k => k.slice(0, -1)), 'expected_version', 'request_id']),
  outputSchema: obj({status: {const: 'committed'}, app_id: {const: 'marketly'}, version: VERSION, ...output})});
const strip = t => {             // keys marked "name!" are required; remove the marks
  t.inputSchema.properties = Object.fromEntries(Object.entries(t.inputSchema.properties).map(([k, v]) => [k.replace(/!$/, ''), v]));
  return t;
};

const TOOLS = [
  READ('marketly.catalog.departments', 'List the departments with how many products each holds.', {},
    {departments: arr(obj({id: ID, name: TEXT(80), product_count: INT(0, 100000)}), 40)}),
  READ('marketly.catalog.search', 'Search and browse products. Words match the title, brand and category; filters combine. Each row shows its best offer: the cheapest new one in stock, else the cheapest in stock (with fast_only, among next-day offers in stock). 24 results a page; total is exact.',
    {query: TEXT(120), department: ID, category: TEXT(80), brand: TEXT(80), price_min_cents: CENTS, price_max_cents: CENTS,
      rating_min: {type: 'number', minimum: 1, maximum: 5}, fast_only: BOOL, in_stock_only: BOOL,
      sort: {enum: ['relevance', 'price_asc', 'price_desc', 'rating', 'reviews']}, page: INT(1, 1000)},
    {query: TEXT(120), sort: TEXT(20), page: INT(1, 1000), per_page: INT(1, 100), total: INT(0, 100000), pages: INT(1, 100000),
      items: arr(SUMMARY, 100), facets: obj({departments: arr(obj({value: TEXT(80), count: INT(0, 100000)}), 40),
        brands: arr(obj({value: TEXT(80), count: INT(0, 100000)}), 12)})}),
  READ('marketly.products.get', 'A product with every offer on it, cheapest first (seller, condition, pack, price, member price, stock, dispatch, standard delivery window), the featured offer (the one a results row shows), its rating histogram and reviews. Review text is synthetic and marked so.',
    {'product_id!': ID}, {product: {type: 'object', additionalProperties: true}, offers: arr(OFFER_VIEW, 50), featured_offer_id: nullable(ID),
      member: BOOL, deliver_to_state: nullable(STATE)}),
  READ('marketly.policies.get', 'The printed rules: delivery options and their prices, membership, coupons and stacking, tax by state, checkout timing.', {},
    {shipping: arr(D.shipping, 3), membership: {type: 'object', additionalProperties: true}, coupons: arr({type: 'object', additionalProperties: true}, 50),
      rules: arr(TEXT(400), 40), tax_bp: {type: 'object', additionalProperties: INT(0, 2000)}, counting_zone: TEXT(40),
      checkout_preview_minutes: INT(1, 120), order_cutoff_hour: INT(0, 23)}),
  READ('marketly.account.get', 'The household: people, addresses, payment methods (no card numbers or codes), membership and the coupons on offer.', {},
    {account_id: ID, owner_person_id: ID, people: arr(D.person, 20), addresses: arr(D.address, 50),
      payment_methods: arr({type: 'object', additionalProperties: true}, 30), membership: {type: 'object', additionalProperties: true},
      coupons: arr(obj({code: TEXT(20), description: TEXT(200), expires_at: NINSTANT}), 50)}),
  READ('marketly.cart.get', 'The cart with current prices and stock, and how far it is from free standard delivery.', {}, CART.properties),
  READ('marketly.orders.list', 'Orders, newest first, with their progress at the current time. Filter by status or year.',
    {status: {enum: ['placed', 'preparing', 'shipped', 'out_for_delivery', 'delivered', 'lost', 'cancelled']}, year: INT(2000, 2100),
      offset: INT(0, 100000), limit: INT(1, 50)},
    {total: INT(0, 100000), offset: INT(0, 100000), limit: INT(1, 50), orders: arr(ORDER_VIEW, 50)}),
  READ('marketly.orders.get', 'One order: lines, units, charges, promise, progress, returns and refunds, and its notices.',
    {'order_id!': ID}, {order: ORDER_VIEW}),
  WRITE('marketly.cart.add', 'Add an offer to the cart (adds to the quantity already there). Refused beyond the stock left.',
    {'offer_id!': ID, quantity: INT(1, 10)}, {cart: CART}),
  WRITE('marketly.cart.set_quantity', 'Set an offer\'s quantity in the cart; 0 removes it.', {'offer_id!': ID, 'quantity!': INT(0, 10)}, {cart: CART}),
  WRITE('marketly.cart.remove', 'Remove an offer from the cart.', {'offer_id!': ID}, {cart: CART}),
  WRITE('marketly.checkout.preview', 'Review the cart for an address, payment method and delivery option, with an optional coupon: every charge in cents and the delivery window. Holds for 15 minutes; nothing is charged.',
    {'address_id!': ID, 'payment_method_id!': ID, 'shipping_option!': {enum: ['standard', 'two_day', 'next_day']},
      coupon_code: {type: 'string', pattern: '^[A-Za-z0-9]{3,20}$'}},
    {preview: {type: 'object', additionalProperties: true}}),
  WRITE('marketly.checkout.confirm', 'Place the order a preview describes. Rechecks stock, price and the delivery date; any change refuses the order and charges nothing. A card that needs verification takes the code its holder gives.',
    {'preview_id!': ID, verification_code: {type: 'string', pattern: '^\\d{6}$'}},
    {order_id: ID, order: ORDER_VIEW, notice_id: ID})
].map(strip);

function main() {
  const check = process.argv.includes('--check');
  const files = {'tools.json': TOOLS, 'schemas/seed.schema.json': SEED, 'schemas/events.schema.json': EVENTS};
  let bad = 0;
  for (const [rel, value] of Object.entries(files)) {
    const text = JSON.stringify(value, null, 2) + '\n', file = path.join(ROOT, rel);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { bad++; console.error('DIFFERS: ' + rel); } }
    else fs.writeFileSync(file, text);
    console.log(rel, Buffer.byteLength(text), 'bytes');
  }
  if (bad) process.exitCode = 1;
}
main();
