'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const catalogue = require('../src/catalogue.cjs');
const {fixture} = require('./harness.cjs');
function unchanged(f, fn, pattern) {
  const before = f.data;
  assert.throws(fn, pattern);
  assert.deepEqual(f.data, before);
}
test('catalogue counts and order reads do not change state', () => {
  const f = fixture();
  const before = f.data;
  const summary = f.call('reelvane.summary');
  assert.equal(summary.theatres, 520);
  assert.equal(summary.movies, 220);
  assert.equal(summary.trailers, 149);
  assert.equal(summary.posters, 290);
  assert.equal(summary.day_showtimes, 87152);
  assert.ok(summary.showtimes > 87152);
  assert.equal(f.call('reelvane.list', {}).items.length, 24);
  assert.equal(f.call('reelvane.get', {id: 'order-2025-01'}).item.month, '2025-01');
  assert.equal(f.call('reelvane.catalogue', {kind: 'theatres', limit: 40}).total, 520);
  assert.equal(f.call('reelvane.catalogue', {kind: 'movies', query: 'zzzz-no-such-title'}).total, 0);
  const movie = f.call('reelvane.movie', {id: before.orders[0].movie_id}).item;
  assert.equal(movie.id, before.orders[0].movie_id);
  const poster = f.call('reelvane.poster', {path: movie.poster});
  assert.equal(poster.file.mime_type, 'image/jpeg');
  assert.equal(Buffer.from(poster.file.base64, 'base64')[0], 0xff);
  unchanged(f, () => f.call('reelvane.poster', {path: '../app.json'}), /outside|exist/);
  assert.deepEqual(f.data, before);
});
test('unknown ids and a wrong account do not change data', () => {
  const f = fixture();
  unchanged(f, () => f.call('reelvane.get', {id: 'missing'}), /exist/);
  unchanged(f, () => f.call('reelvane.list', {role: 'infra'}), /Input schema/);
  const bad = structuredClone(f.data);
  bad.orders[0].account_id = 'other';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /account/);
  bad.orders[0].account_id = bad.account_id;
  bad.orders[0].history[0].at = '2099-01-01T00:00:00Z';
  assert.throws(() => plugin.validateSeed(f.ctx, bad), /history/);
});
test('every month from 2025-01 through 2026-12 is present', () => {
  const f = fixture();
  const months = f.data.orders.map(order => order.month).sort();
  const expected = [];
  for (let year = 2025; year <= 2026; year++) for (let month = 1; month <= 12; month++) expected.push(year + '-' + String(month).padStart(2, '0'));
  assert.deepEqual(months, expected);
});
test('a hold can be purchased once and a second hold of the same seat fails', () => {
  const f = fixture();
  const now = new Date(f.ctx.virtual_now);
  const day = catalogue.startOfDay(now);
  const theatre = catalogue.theatres[0];
  const show = catalogue.rawShowtimes(theatre, day, now)[0];
  assert.ok(show, 'window has a showtime');
  const seats = f.call('reelvane.seats', {showtime_id: show.id});
  const open = seats.rows.flatMap(row => row.seats).find(seat => !seat.taken);
  const hold = f.call('reelvane.hold', {showtime_id: show.id, seats: [open.id]});
  unchanged(f, () => f.call('reelvane.hold', {showtime_id: show.id, seats: [open.id]}), /held/);
  const bought = f.call('reelvane.purchase', {hold_id: hold.id, guest_name: 'Maya Chen'});
  assert.equal(f.call('reelvane.get', {id: bought.id}).item.status, 'booked');
  assert.equal(f.data.holds.length, 0);
  assert.equal(f.data.orders.length, 25);
});
test('scenario updates extend history and a logger failure does not change the result', () => {
  const event = require('../examples/scenario.json');
  const on = fixture();
  const off = fixture({logging: false});
  on.event(event);
  off.event(event);
  assert.deepEqual(on.data, off.data);
  assert.equal(on.data.orders[0].note.includes('scenario'), true);
  assert.equal(on.data.orders[0].history.length, 2);
  assert.ok(on.logs.length);
  const broken = fixture();
  broken.ctx.log = () => { throw Error('logger offline'); };
  broken.event(event);
  assert.deepEqual(broken.data, off.data);
});
test('reviewer renderer escapes untrusted content', () => {
  const view = require('../gui/src/view.js');
  const html = view.render([{id: 'order-1', note: '<img src=x onerror=alert(1)>', guest_name: '<script>bad</script>'}]);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;'));
});
