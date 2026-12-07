'use strict';
// Search, browse and product views over the catalogue in the seed. Read-only: nothing here writes state.
const {fail} = require('./domain-utils.cjs');
const {isMember} = require('./pricing.cjs');
const promise = require('./promise.cjs');
const {reviewsFor} = require('./reviews.cjs');

const PER_PAGE = 24;
const SORTS = ['relevance', 'price_asc', 'price_desc', 'rating', 'reviews'];
const tokens = text => String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];

function index(data) {
  // a light per-call index: products by id and offers by product
  const offers = new Map();
  for (const o of data.catalog.offers) {
    if (!offers.has(o.product_id)) offers.set(o.product_id, []);
    offers.get(o.product_id).push(o);
  }
  return {offers, sellers: new Map(data.catalog.sellers.map(s => [s.id, s]))};
}

function stockLeft(data, offer) {
  // stock in the catalogue less the units this run's orders took; adjust events write the catalogue value
  const taken = data.orders.filter(o => o.origin === 'run' && !o.cancelled_at)
    .flatMap(o => o.lines).filter(l => l.offer_id === offer.id).reduce((a, l) => a + l.quantity, 0);
  return Math.max(0, offer.stock - taken);
}

// The offer a results row shows: the cheapest in-stock new one, else the cheapest in stock, else the cheapest.
function bestOffer(data, offers, member) {
  const price = o => (member && Number.isInteger(o.member_price_cents) ? o.member_price_cents : o.price_cents);
  const ranked = [...offers].sort((a, b) => price(a) - price(b) || a.id.localeCompare(b.id));
  return ranked.find(o => o.condition === 'new' && stockLeft(data, o) > 0) ||
    ranked.find(o => stockLeft(data, o) > 0) || ranked[0];
}

function offerView(data, ix, o, member) {
  const s = ix.sellers.get(o.seller_id);
  const left = stockLeft(data, o);
  return {offer_id: o.id, product_id: o.product_id, seller_id: o.seller_id, seller_name: s.name,
    fulfilled_by_marketly: !!s.fulfilled_by_marketly, seller_rating: s.rating, condition: o.condition, pack: o.pack,
    price_cents: o.price_cents, list_price_cents: o.list_price_cents ?? null, member_price_cents: o.member_price_cents ?? null,
    member_price_applies: member && Number.isInteger(o.member_price_cents), in_stock: left > 0, stock_left: left,
    dispatch_days: o.dispatch_days, fast: !!o.fast};
}

// `pool` narrows the offers a row may show (next-day only when that filter is on); the count is of every offer
function summary(data, ix, p, member, pool) {
  const offers = ix.offers.get(p.id) || [];
  const best = bestOffer(data, pool || offers, member);
  return {product_id: p.id, title: p.title, brand: p.brand, department: p.department, category: p.category,
    rating: p.rating, rating_count: p.rating_count, offers_count: offers.length, best_offer: offerView(data, ix, best, member)};
}

function search(data, args, now) {
  const member = isMember(data, now);
  const ix = index(data);
  const q = tokens(args.query);
  const sort = args.sort || 'relevance';
  if (!SORTS.includes(sort)) fail('invalid_arguments', 'Sort must be one of ' + SORTS.join(', ') + '.');
  if (args.department && !data.catalog.departments.some(d => d.id === args.department)) {
    fail('not_found', 'Unknown department: ' + args.department);
  }
  const rows = [];
  for (const p of data.catalog.products) {
    if (args.department && p.department !== args.department) continue;
    if (args.category && !p.category.includes(args.category)) continue;
    if (args.brand && p.brand.toLowerCase() !== String(args.brand).toLowerCase()) continue;
    if (Number.isFinite(args.rating_min) && p.rating < args.rating_min) continue;
    let score = 0;
    if (q.length) {
      const title = new Set(tokens(p.title)), brand = new Set(tokens(p.brand)), cat = new Set(p.category.flatMap(tokens));
      let all = true;
      for (const t of q) {
        const hit = (title.has(t) ? 3 : 0) + (brand.has(t) ? 2 : 0) + (cat.has(t) ? 1 : 0);
        if (!hit) { all = false; break; }
        score += hit;
      }
      if (!all) continue;
    }
    // with the next-day filter a row stands for its next-day offers in stock, and shows the best of those
    const pool = args.fast_only ? (ix.offers.get(p.id) || []).filter(o => o.fast && stockLeft(data, o) > 0) : null;
    if (pool && !pool.length) continue;
    const s = summary(data, ix, p, member, pool);
    const price = s.best_offer.member_price_applies ? s.best_offer.member_price_cents : s.best_offer.price_cents;
    if (Number.isInteger(args.price_min_cents) && price < args.price_min_cents) continue;
    if (Number.isInteger(args.price_max_cents) && price > args.price_max_cents) continue;
    if (args.in_stock_only && !s.best_offer.in_stock) continue;
    rows.push({s, score, price});
  }
  const by = {
    relevance: (a, b) => b.score - a.score || b.s.rating_count - a.s.rating_count || a.s.product_id.localeCompare(b.s.product_id),
    price_asc: (a, b) => a.price - b.price || a.s.product_id.localeCompare(b.s.product_id),
    price_desc: (a, b) => b.price - a.price || a.s.product_id.localeCompare(b.s.product_id),
    rating: (a, b) => b.s.rating - a.s.rating || b.s.rating_count - a.s.rating_count || a.s.product_id.localeCompare(b.s.product_id),
    reviews: (a, b) => b.s.rating_count - a.s.rating_count || a.s.product_id.localeCompare(b.s.product_id)
  }[sort];
  rows.sort(by);
  const page = Math.max(1, args.page || 1);
  const items = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(r => r.s);
  // what the rail can narrow to: the departments and brands of everything that matched, with counts
  const count = key => {
    const m = new Map();
    for (const r of rows) m.set(key(r.s), (m.get(key(r.s)) || 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).map(([value, n]) => ({value, count: n}));
  };
  return {query: args.query || '', sort, page, per_page: PER_PAGE, total: rows.length,
    pages: Math.max(1, Math.ceil(rows.length / PER_PAGE)), items,
    facets: {departments: count(s => s.department), brands: count(s => s.brand).slice(0, 12)}};
}

function product(data, productId, now, addressState) {
  const p = data.catalog.products.find(x => x.id === productId);
  if (!p) fail('not_found', 'Product not found: ' + productId);
  const member = isMember(data, now);
  const ix = index(data);
  const standard = data.catalog.shipping.find(s => s.id === 'standard');
  const offers = (ix.offers.get(p.id) || []).map(o => ({...offerView(data, ix, o, member),
    standard_promise: promise.window([o], standard, now)}));
  offers.sort((a, b) => (a.member_price_applies ? a.member_price_cents : a.price_cents) -
    (b.member_price_applies ? b.member_price_cents : b.price_cents) || a.offer_id.localeCompare(b.offer_id));
  // the featured offer is the one a results row shows for this product without filters
  const featured = bestOffer(data, ix.offers.get(p.id) || [], member);
  return {product: {product_id: p.id, title: p.title, brand: p.brand, department: p.department, category: p.category,
    description: p.description, facts: p.facts, rating: p.rating, rating_count: p.rating_count, histogram: p.histogram,
    reviews: reviewsFor(p)}, offers, featured_offer_id: featured ? featured.id : null, member, deliver_to_state: addressState || null};
}

module.exports = {search, product, stockLeft, bestOffer, PER_PAGE, SORTS};
