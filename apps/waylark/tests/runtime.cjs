#!/usr/bin/env node
'use strict';
// The App under the public runtime, through real MCP: permissions, versions and retries, a refused booking that
// leaves nothing behind, exact reset, and every delivered seed loaded through env.load_seed. The coverage report is
// counted from what Core reports after each load (evidence/coverage.json, evidence/coverage.md).
// Run from the repository root: node apps/waylark/tests/runtime.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..'), pkg = path.resolve(__dirname, '..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(root, 'apps/waylark.registry.json');
const SEEDS = ['fixtures/minimal.json', 'fixtures/seeds/first-time.json'];
const sha = x => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
const checks = [];
const check = (name, ok, detail) => { assert.ok(ok, name + (detail ? ': ' + JSON.stringify(detail).slice(0, 300) : '')); checks.push(name); };

// Environment coverage counts the window 2025-01-01 to 2026-12-31 only. Dates outside it are reported apart: those
// before the seed clock are history after the window; those after it are trips still ahead and are not history.
const WINDOW = ['2025-01-01', '2026-12-31'];
const T = require(path.join(pkg, 'src/time.cjs'));
function coverage(rel, data, bytes, fileSha, clock) {
  const today = clock.slice(0, 10), months = {}, outside = [], SOURCES = ['booked', 'travel', 'cancellations', 'refunds', 'credits', 'notices'];
  // instants are counted as their date in the counting zone
  const add = (instant, source, id) => {
    if (!instant) return;
    const d = T.localDate(instant);
    if (d < WINDOW[0] || d > WINDOW[1]) { outside.push({date: d, source, id, scheduled: d > today}); return; }
    const m = d.slice(0, 7);
    months[m] = months[m] || Object.fromEntries(SOURCES.map(s => [s, new Set()]));
    months[m][source].add(d);
  };
  for (const b of data.bookings) {
    add(b.created_at, 'booked', b.booking_id);
    if (b.status === 'confirmed') for (const j of b.journeys) { add(j.segments[0].depart_at, 'travel', b.booking_id); add(j.segments.at(-1).arrive_at, 'travel', b.booking_id); }
    if (b.cancellation) add(b.cancellation.at, 'cancellations', b.booking_id);
    for (const r of b.refunds) add(r.at, 'refunds', b.booking_id);
    for (const c of b.credits) add(c.at, 'credits', b.booking_id);
  }
  for (const n of data.notices) add(n.created_at, 'notices', n.notice_id);
  const rows = Object.keys(months).sort().map(m => {
    const x = months[m], all = new Set(SOURCES.flatMap(s => [...x[s]]));
    return {month: m, ...Object.fromEntries(SOURCES.map(s => [s, x[s].size])), distinct_dates: all.size};
  });
  const inWindow = [...new Set(Object.values(months).flatMap(x => SOURCES.flatMap(s => [...x[s]])))].sort();
  const expected = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) expected.push(`${y}-${String(m).padStart(2, '0')}`);
  const outcomes = {};
  for (const b of data.bookings) {
    const k = b.cancellation ? 'cancelled_by_' + b.cancellation.by : Date.parse(b.journeys[0].segments[0].depart_at) > Date.parse(clock) ? 'upcoming' : 'flown';
    outcomes[k] = (outcomes[k] || 0) + 1;
  }
  return {seed: rel, bytes, sha256: fileSha, counting_zone: data.catalog.counting_zone, window: WINDOW, seed_clock: clock,
    airports: data.catalog.airports.length, carriers: data.catalog.carriers.length, flights: data.catalog.schedules.length,
    people: data.household.people.length, bookings: data.bookings.length, outcomes, months: rows,
    months_without_records: data.bookings.length ? expected.filter(m => !months[m]) : expected,
    distinct_dates_total: inWindow.length, first: inWindow[0] || null, last: inWindow.at(-1) || null,
    outside_window: outside.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
    real_fields: 'airport names, IATA and ICAO codes, countries, municipalities and positions (OurAirports, public domain)',
    synthetic_fields: 'carriers, routes, schedules, fare families, seats, fares, taxes and fees, Waylark terms, the household, its documents, trips, cancellations, refunds, credits, schedule changes and notices'};
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-waylark-runtime-')), clients = [];
  const open = async (...a) => { const c = new Client(...a); clients.push(c); await c.initialize(); return c; };
  const report = {schema: 'waylark.runtime-evidence.v1', node: process.version, checks, seeds: []};
  try {
    const infra = await open('waylark', 'infra', 'wl-runtime', dir, 'waylark-infra', {registry, initialProfile: 'sandbox'});
    const agent = await open('waylark', 'agent', 'wl-runtime', dir, 'waylark-agent', {registry});
    const tools = (await agent.request('tools/list')).result.tools.map(t => t.name).sort();
    check('Agent sees the 12 business tools and no env.* operation', tools.length === 12 && tools.every(n => n.startsWith('waylark.')), tools);
    for (const op of ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.advance_time']) {
      check('Agent is refused ' + op, (await agent.call(op, {})).status === 'permission_denied');
    }
    const base = await infra.call('env.snapshot');
    check('A new run starts from fixtures/minimal.json', sha(base.snapshot.data) === sha(JSON.parse(fs.readFileSync(path.join(pkg, SEEDS[0]), 'utf8'))));
    const read = await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'SEA', date: '2027-02-11', passengers: {adults: 1}});
    check('Search answers through MCP with itineraries and their fares', read.status === 'ok' && read.total > 0 && read.items.every(i => i.offers.length >= 2));
    check('A read leaves the business data unchanged', sha((await infra.call('env.snapshot')).snapshot.data) === sha(base.snapshot.data));
    const it = read.items[0], fam = it.offers.filter(o => o.seats_left >= 3)[0];
    const args = {journeys: [{itinerary_id: it.itinerary_id, family_id: fam.family_id}], passengers: {adults: 1}};
    const stale = await agent.call('waylark.holds.create', {...args, expected_version: {epoch: base.version.epoch, revision: base.version.revision + 5}, request_id: 'stale-1'});
    check('A write with a version that is not current is refused as stale_version', stale.status === 'stale_version', stale);
    const v0 = (await agent.call('waylark.account.get')).version;
    const held = await agent.call('waylark.holds.create', {...args, expected_version: v0, request_id: 'hold-1'});
    check('A hold commits and charges nothing', held.status === 'committed' && held.hold.status === 'active' &&
      (await infra.call('env.snapshot')).snapshot.data.bookings.length === base.snapshot.data.bookings.length);
    const again = await agent.call('waylark.holds.create', {...args, expected_version: v0, request_id: 'hold-1'});
    check('The same request_id returns the stored receipt and holds no second seat', again.duplicate === true && again.hold.hold_id === held.hold.hold_id);
    const clash = await agent.call('waylark.holds.create', {...args, passengers: {adults: 2}, expected_version: v0, request_id: 'hold-1'});
    check('The same request_id with different arguments is refused', clash.status !== 'committed' && !clash.duplicate, clash);
    // a booking refused at confirm leaves no booking, charge or notice
    const snap1 = await infra.call('env.snapshot');
    const seg = it.segments[0];
    const ev = await infra.call('env.apply_event', {expected_version: snap1.version, event: {event_id: 'airline-takes-seats-1',
      at: snap1.snapshot.virtual_now || '2027-01-05T09:00:00-08:00', operation: 'waylark.supplier.change', payload: {flight_id: seg.flight_id, date: seg.date, family_id: fam.family_id, seats_left: 0}}});
    check('Infra applies an airline change', ev.status === 'committed', ev);
    const before = (await infra.call('env.snapshot')).snapshot.data;
    const refused = await agent.call('waylark.bookings.confirm', {hold_id: held.hold.hold_id, payment_method_id: 'pm-maya-harbor',
      travellers: [{person_id: 'person-maya', first_name: 'Maya', last_name: 'Chen', birth_date: '1988-03-14', type: 'adult'}], expected_version: ev.version, request_id: 'book-1'});
    check('Booking after the airline took the seats back is refused as seats_unavailable', refused.status === 'seats_unavailable', refused);
    const after = (await infra.call('env.snapshot')).snapshot.data;
    check('The refused booking left bookings, notices and holds as they were', sha(after) === sha(before));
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
      check(rel + ' loads as ready with every object counted', loaded.status === 'ready' && loaded.loaded === data.catalog.schedules.length + data.bookings.length, loaded);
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
  const md = ['# Seed coverage', '', 'Counted by `tests/runtime.cjs` from what Core holds after `env.load_seed` of each seed, not from the files on disk. Dates are local dates in the declared counting zone, America/Los_Angeles. The table counts the Environment window, 2025-01-01 to 2026-12-31; dates outside it are listed under the table, and a date after the seed clock is scheduled, not history. Sources and date fields: booking `created_at` (booked), the first departure and last arrival of each journey of active bookings (travel), cancellation `at`, refund `at`, airline credit `at`, notice `created_at`.', ''];
  for (const s of report.seeds) {
    md.push(`## ${s.seed}`, '', `${s.bytes} bytes, sha256 \`${s.sha256}\`. Seed clock ${s.seed_clock}. ${s.airports} airports, ${s.carriers} carriers, ${s.flights} scheduled flights, ${s.people} people, ${s.bookings} bookings (${Object.entries(s.outcomes).map(([k, v]) => k + ' ' + v).join(', ') || 'none'}). Distinct dates in the window: ${s.distinct_dates_total}${s.first ? ', from ' + s.first + ' to ' + s.last : ''}. Months of the window with no record: ${s.months_without_records.length ? s.months_without_records.join(', ') : 'none'}.`, '');
    if (s.months.length) {
      md.push('| month | booked (days) | travel (days) | cancellations (days) | refunds (days) | credits (days) | notices (days) | distinct dates |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
      for (const r of s.months) md.push(`| ${r.month} | ${r.booked} | ${r.travel} | ${r.cancellations} | ${r.refunds} | ${r.credits} | ${r.notices} | ${r.distinct_dates} |`);
      md.push('');
    }
    if (s.outside_window.length) {
      md.push('Outside the window: ' + s.outside_window.map(x => `${x.date} ${x.source} ${x.id}${x.scheduled ? ' (scheduled, after the seed clock)' : ' (before the seed clock)'}`).join('; ') + '.', '');
    }
    md.push('Real: ' + s.real_fields + '. Generated: ' + s.synthetic_fields + '.', '');
  }
  fs.writeFileSync(path.join(out, 'coverage.md'), md.join('\n'));
  console.log(JSON.stringify({passed: report.passed, checks: checks.length, seeds: report.seeds.map(s => [s.seed, s.bytes, s.bookings, s.distinct_dates_total])}, null, 1));
  console.log(`PASS: ${checks.length} runtime checks.`);
}

main().catch(e => { console.error(e); process.exitCode = 1; });
