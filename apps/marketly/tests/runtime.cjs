#!/usr/bin/env node
'use strict';
// The App under the public runtime, through real MCP: permissions, versions and retries, a refused checkout that
// leaves nothing behind, exact reset, and every delivered seed loaded through env.load_seed. The coverage report is
// counted from what Core reports after each load (evidence/coverage.json, evidence/coverage.md).
// Run from the repository root: node apps/marketly/tests/runtime.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..'), pkg = path.resolve(__dirname, '..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(root, 'apps/marketly.registry.json');
const SEEDS = ['fixtures/minimal.json', 'fixtures/seeds/new-shopper.json', 'fixtures/seeds/lapsed-member.json'];
const sha = x => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
const checks = [];
const check = (name, ok, detail) => { assert.ok(ok, name + (detail ? ': ' + JSON.stringify(detail).slice(0, 300) : '')); checks.push(name); };

// Environment coverage counts the window 2025-01-01 to 2026-12-31 only. Dates outside it are reported apart: those
// before the seed clock are history after the window; those after it are scheduled (an open order's delivery date
// takes effect when the clock reaches it) and are not history at all.
const WINDOW = ['2025-01-01', '2026-12-31'];
function coverage(rel, data, bytes, fileSha, clock) {
  const today = clock.slice(0, 10), months = {}, outside = [];
  const add = (date, source, id) => {
    if (!date) return;
    const d = date.slice(0, 10);
    if (d < WINDOW[0] || d > WINDOW[1]) { outside.push({date: d, source, id, scheduled: d > today}); return; }
    const m = d.slice(0, 7);
    months[m] = months[m] || {placed: new Set(), delivered: new Set(), refunds: new Set(), notices: new Set()};
    months[m][source].add(d);
  };
  for (const o of data.orders) {
    add(o.placed_at, 'placed', o.order_id);
    if (o.delivered_on) add(o.delivered_on, 'delivered', o.order_id);
    for (const r of o.refunds) add(r.at, 'refunds', o.order_id);
  }
  for (const n of data.notices) add(n.created_at, 'notices', n.notice_id);
  const rows = Object.keys(months).sort().map(m => {
    const x = months[m], all = new Set([...x.placed, ...x.delivered, ...x.refunds, ...x.notices]);
    return {month: m, placed: x.placed.size, delivered: x.delivered.size, refunds: x.refunds.size, notices: x.notices.size, distinct_dates: all.size};
  });
  const inWindow = [...new Set(Object.values(months).flatMap(x => [...x.placed, ...x.delivered, ...x.refunds, ...x.notices]))].sort();
  const expected = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) expected.push(`${y}-${String(m).padStart(2, '0')}`);
  const outcomes = {};
  for (const o of data.orders) outcomes[o.outcome || 'open'] = (outcomes[o.outcome || 'open'] || 0) + 1;
  return {seed: rel, bytes, sha256: fileSha, counting_zone: data.catalog.counting_zone, window: WINDOW, seed_clock: clock,
    products: data.catalog.products.length, offers: data.catalog.offers.length, sellers: data.catalog.sellers.length,
    orders: data.orders.length, people: data.household.people.length, outcomes, months: rows,
    months_without_records: data.orders.length ? expected.filter(m => !months[m]) : expected,
    distinct_dates_total: inWindow.length, first: inWindow[0] || null, last: inWindow.at(-1) || null,
    outside_window: outside.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    real_fields: 'product title, brand, category path, rating, rating count, price, up to four specification facts (Amazon Reviews 2023 item metadata)',
    synthetic_fields: 'product descriptions, offers, sellers, histograms (solved from the real average), review text (derived when read), policies, household, orders, notices'};
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-marketly-runtime-')), clients = [];
  const open = async (...a) => { const c = new Client(...a); clients.push(c); await c.initialize(); return c; };
  const report = {schema: 'marketly.runtime-evidence.v1', node: process.version, checks, seeds: []};
  try {
    const infra = await open('marketly', 'infra', 'mk-runtime', dir, 'marketly-infra', {registry, initialProfile: 'sandbox'});
    const agent = await open('marketly', 'agent', 'mk-runtime', dir, 'marketly-agent', {registry});
    const tools = (await agent.request('tools/list')).result.tools.map(t => t.name).sort();
    check('Agent sees the 13 business tools and no env.* operation', tools.length === 13 && tools.every(n => n.startsWith('marketly.')), tools);
    for (const op of ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.advance_time']) {
      check('Agent is refused ' + op, (await agent.call(op, {})).status === 'permission_denied');
    }
    const base = await infra.call('env.snapshot');
    check('A new run starts from fixtures/minimal.json', sha(base.snapshot.data) === sha(JSON.parse(fs.readFileSync(path.join(pkg, SEEDS[0]), 'utf8'))));
    const read = await agent.call('marketly.catalog.search', {query: 'cable'});
    check('Search answers through MCP', read.status === 'ok' && read.total > 0);
    check('A read leaves the business data unchanged', sha((await infra.call('env.snapshot')).snapshot.data) === sha(base.snapshot.data));
    const offer = (await agent.call('marketly.products.get', {product_id: read.items[0].product_id})).offers.find(o => o.in_stock);
    const stale = await agent.call('marketly.cart.add', {offer_id: offer.offer_id, quantity: 1, expected_version: {epoch: base.version.epoch, revision: base.version.revision + 5}, request_id: 'stale-1'});
    check('A write with a version that is not current is refused as stale_version', stale.status === 'stale_version', stale);
    const v0 = (await agent.call('marketly.cart.get')).version;
    const added = await agent.call('marketly.cart.add', {offer_id: offer.offer_id, quantity: 1, expected_version: v0, request_id: 'add-1'});
    check('Cart add commits with the current version', added.status === 'committed');
    const again = await agent.call('marketly.cart.add', {offer_id: offer.offer_id, quantity: 1, expected_version: v0, request_id: 'add-1'});
    check('The same request_id returns the stored receipt and adds nothing more', again.duplicate === true &&
      again.cart.lines.find(l => l.offer_id === offer.offer_id).quantity === added.cart.lines.find(l => l.offer_id === offer.offer_id).quantity);
    const clash = await agent.call('marketly.cart.add', {offer_id: offer.offer_id, quantity: 2, expected_version: v0, request_id: 'add-1'});
    check('The same request_id with different arguments is refused', clash.status !== 'committed' && !clash.duplicate, clash);
    // a checkout refused at confirm leaves no order, charge or notice
    const pv = await agent.call('marketly.checkout.preview', {address_id: 'addr-home', payment_method_id: 'pm-maya-crestline',
      shipping_option: 'standard', expected_version: added.version, request_id: 'review-1'});
    check('Preview commits and charges nothing', pv.status === 'committed' && pv.preview.quote.total_cents > 0);
    const snap1 = await infra.call('env.snapshot');
    const ev = await infra.call('env.apply_event', {expected_version: snap1.version, event: {event_id: 'stock-out-1',
      at: snap1.snapshot.virtual_now || '2027-01-05T09:00:00-08:00', operation: 'marketly.offer.adjust', payload: {offer_id: offer.offer_id, stock: 0}}});
    check('Infra applies a stock change', ev.status === 'committed', ev);
    const before = (await infra.call('env.snapshot')).snapshot.data;
    const refused = await agent.call('marketly.checkout.confirm', {preview_id: pv.preview.preview_id, expected_version: ev.version, request_id: 'place-1'});
    check('Confirm after the stock ran out is refused as stock_unavailable', refused.status === 'stock_unavailable', refused);
    const after = (await infra.call('env.snapshot')).snapshot.data;
    check('The refused confirm left orders, notices and the cart as they were', sha(after) === sha(before));
    const reset = await infra.call('env.reset', {expected_version: (await infra.call('env.snapshot')).version});
    check('Reset is ready', reset.status === 'ready');
    check('Reset restores the loaded baseline exactly (sha256 over the data)', sha((await infra.call('env.snapshot')).snapshot.data) === sha(base.snapshot.data));
    // every delivered seed through env.load_seed; the report is counted from what Core then holds
    const binding = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/binding.json'), 'utf8'));
    const clock = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/clock.json'), 'utf8')).initial_time;
    for (const rel of SEEDS) {
      const text = fs.readFileSync(path.join(pkg, rel), 'utf8'), data = JSON.parse(text);
      const snap = await infra.call('env.snapshot');
      const args = {expected_version: snap.version, request_id: 'load-' + path.basename(rel, '.json'), data, binding,
        policies: snap.snapshot.policies, bundle: snap.snapshot.resources.bundle};
      const line = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: args}}));
      check(rel + ' fits the 2 MiB request cap (' + line + ' bytes)', line < 2 * 1024 * 1024);
      const loaded = await infra.call('env.load_seed', args);
      const held = (await infra.call('env.snapshot')).snapshot.data;
      check(rel + ' loads as ready with every object counted', loaded.status === 'ready' && loaded.loaded === data.catalog.products.length + data.catalog.offers.length + data.orders.length, loaded);
      check(rel + ' is held by Core exactly as delivered', sha(held) === sha(data));
      report.seeds.push(coverage(rel, held, Buffer.byteLength(text), sha(text), clock));
    }
    report.passed = true;
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
  const out = path.join(pkg, 'evidence');
  fs.mkdirSync(out, {recursive: true});
  fs.writeFileSync(path.join(out, 'coverage.json'), JSON.stringify(report.seeds, null, 1) + '\n');
  const md = ['# Seed coverage', '', 'Counted by `tests/runtime.cjs` from what Core holds after `env.load_seed` of each seed, not from the files on disk. Dates are local dates in the declared counting zone, America/Los_Angeles. The table counts the Environment window, 2025-01-01 to 2026-12-31; dates outside it are listed under the table, and a date after the seed clock is scheduled, not history. Sources and date fields: order `placed_at`, order `delivered_on`, refund `at`, notice `created_at`.', ''];
  for (const s of report.seeds) {
    md.push(`## ${s.seed}`, '', `${s.bytes} bytes, sha256 \`${s.sha256}\`. Seed clock ${s.seed_clock}. ${s.products} products, ${s.offers} offers, ${s.sellers} sellers, ${s.people} people, ${s.orders} orders (${Object.entries(s.outcomes).map(([k, v]) => k + ' ' + v).join(', ') || 'none'}). Distinct dates in the window: ${s.distinct_dates_total}${s.first ? ', from ' + s.first + ' to ' + s.last : ''}. Months of the window with no record: ${s.months_without_records.length ? s.months_without_records.join(', ') : 'none'}.`, '');
    if (s.months.length) {
      md.push('| month | orders placed (days) | deliveries (days) | refunds (days) | notices (days) | distinct dates |', '| --- | ---: | ---: | ---: | ---: | ---: |');
      for (const r of s.months) md.push(`| ${r.month} | ${r.placed} | ${r.delivered} | ${r.refunds} | ${r.notices} | ${r.distinct_dates} |`);
      md.push('');
    }
    if (s.outside_window.length) {
      md.push('Outside the window: ' + s.outside_window.map(x => `${x.date} ${x.source} ${x.id}${x.scheduled ? ' (scheduled, after the seed clock)' : ' (before the seed clock)'}`).join('; ') + '.', '');
    }
    md.push('Real: ' + s.real_fields + '. Generated: ' + s.synthetic_fields + '.', '');
  }
  fs.writeFileSync(path.join(out, 'coverage.md'), md.join('\n'));
  console.log(JSON.stringify({passed: report.passed, checks: checks.length, seeds: report.seeds.map(s => [s.seed, s.bytes, s.orders, s.distinct_dates_total])}, null, 1));
  console.log(`PASS: ${checks.length} runtime checks.`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
