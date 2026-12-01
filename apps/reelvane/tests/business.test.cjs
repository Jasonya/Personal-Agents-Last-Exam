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
function showFor(f, pred) {
  const now = new Date(f.ctx.virtual_now);
  const start = catalogue.startOfDay(now);
  const plain = catalogue.theatres.filter((theatre) => theatre.discountMatinees !== true).slice(0, 6);
  const matinee = catalogue.theatres.filter((theatre) => theatre.discountMatinees === true).slice(0, 6);
  const ranked = [...plain, ...matinee];
  for (let day = 0; day < 6; day += 1) {
    const date = catalogue.addDays(start, day);
    for (const theatre of ranked) {
      const show = catalogue.rawShowtimes(theatre, date, now).find(pred);
      if (show) return show;
    }
  }
  assert.fail('no matching showtime');
}
function future(f) {
  return (row) => Date.parse(row.starts_at) > Date.parse(f.ctx.virtual_now) + 60 * 60 * 1000;
}
function openSeats(f, show, count) {
  const map = f.call('reelvane.seats.get', {showtime_id: show.id});
  const seats = map.rows.flatMap((row) => row.seats).filter((seat) => !seat.taken);
  assert.ok(seats.length >= count);
  return {map, seats: seats.slice(0, count)};
}
test('discovery empty filter returns ok and an empty list', () => {
  const f = fixture();
  const before = f.data;
  const empty = f.call('reelvane.films.list', {query: 'zzzz-no-such-title'});
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.items, []);
  assert.throws(() => f.call('reelvane.films.get', {id: 'no-such-movie'}), /exist/);
  assert.deepEqual(f.data, before);
});
test('a hold can be released, and a second buyer is refused', () => {
  const f = fixture();
  const show = showFor(f, (row) => row.format === 'standard');
  const picked = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [picked.id], tickets: [{seat: picked.id, type: 'adult'}]});
  assert.ok(hold.expires_at);
  unchanged(f, () => f.call('reelvane.holds.create', {showtime_id: show.id, seats: [picked.id]}), {code: 'seat_taken'});
  f.call('reelvane.holds.release', {hold_id: hold.id});
  assert.equal(f.data.holds.length, 0);
  const again = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [picked.id]});
  assert.ok(again.id);
});
test('an expired hold is not sold', () => {
  const f = fixture();
  const show = showFor(f, () => true);
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  f.ctx.virtual_now = new Date(Date.parse(hold.expires_at) + 60000).toISOString();
  const orders = f.data.orders.length;
  unchanged(f, () => f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'}), {code: 'hold_expired'});
  assert.equal(f.data.orders.length, orders);
  assert.equal(f.data.holds.length, 1);
});
test('a companion seat requires its wheelchair space', () => {
  const f = fixture();
  const show = showFor(f, () => true);
  const map = f.call('reelvane.seats.get', {showtime_id: show.id});
  const companion = map.rows.flatMap((row) => row.seats).find((seat) => seat.kind === 'companion');
  const wheelchair = map.rows.flatMap((row) => row.seats).find((seat) => seat.kind === 'wheelchair' && seat.pair === companion.id);
  assert.ok(companion && wheelchair);
  unchanged(f, () => f.call('reelvane.holds.create', {showtime_id: show.id, seats: [companion.id]}), /wheelchair/);
  const held = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [wheelchair.id, companion.id], tickets: [{seat: wheelchair.id, type: 'senior'}, {seat: companion.id, type: 'adult'}], companion_person_id: 'person-maya'});
  assert.equal(f.call('reelvane.orders.get', {id: 'order-2025-01'}).item.id, 'order-2025-01');
  assert.equal(f.data.holds.find((item) => item.id === held.id).companion_person_id, 'person-maya');
});
test('concessions preview and an unknown item leaves the preview unchanged', () => {
  const f = fixture();
  const show = showFor(f, (row) => !row.discount && row.format === 'standard');
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  const priced = f.call('reelvane.checkout.preview', {hold_id: hold.id, lines: [{id: 'popcorn-lg', qty: 1}]});
  assert.equal(priced.total_cents, 1699 + 929);
  unchanged(f, () => f.call('reelvane.checkout.preview', {hold_id: hold.id, lines: [{id: 'no-such-snack', qty: 1}]}), {code: 'unknown_item'});
  assert.deepEqual(f.data.holds[0].lines, [{id: 'popcorn-lg', qty: 1, price_cents: 929}]);
  f.call('reelvane.checkout.preview', {hold_id: hold.id, lines: []});
  assert.deepEqual(f.data.holds[0].lines, []);
});
test('member and matinee discounts do not stack, and the allowance is enforced', () => {
  const f = fixture();
  const matinee = showFor(f, (row) => row.discount && row.format === 'standard');
  const seat = openSeats(f, matinee, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: matinee.id, seats: [seat.id], member: true});
  unchanged(f, () => f.call('reelvane.checkout.preview', {hold_id: hold.id, member: true}), {code: 'stacking_rejected'});
  const member = f.call('reelvane.checkout.preview', {hold_id: hold.id, member: true, discount: 'member'});
  assert.equal(member.total_cents, 1499);
  const evening = showFor(f, (row) => !row.discount && row.format === 'standard' && row.id !== matinee.id);
  const many = openSeats(f, evening, 3).seats;
  const wide = f.call('reelvane.holds.create', {showtime_id: evening.id, seats: many.map((item) => item.id), member: true});
  f.call('reelvane.checkout.preview', {hold_id: wide.id, discount: 'member'});
  unchanged(f, () => f.call('reelvane.checkout.confirm', {hold_id: wide.id, guest_name: 'Maya Chen', card: '4242424242424242'}), {code: 'allowance_exceeded'});
});
test('official and unofficial ratings, and the declining test card', () => {
  const f = fixture();
  const blocked = showFor(f, (row) => row.movie_id === '84204');
  const childSeat = openSeats(f, blocked, 1).seats[0];
  const childHold = f.call('reelvane.holds.create', {showtime_id: blocked.id, seats: [childSeat.id], tickets: [{seat: childSeat.id, type: 'child'}]});
  unchanged(f, () => f.call('reelvane.checkout.preview', {hold_id: childHold.id}), {code: 'age_rule_blocked'});
  const unofficial = showFor(f, (row) => row.movie_id === '85304' && row.format === 'standard' && !row.discount);
  const plain = openSeats(f, unofficial, 1).seats[0];
  const plainHold = f.call('reelvane.holds.create', {showtime_id: unofficial.id, seats: [plain.id], tickets: [{seat: plain.id, type: 'child'}]});
  unchanged(f, () => f.call('reelvane.checkout.preview', {hold_id: plainHold.id}), {code: 'rating_unofficial'});
  f.call('reelvane.checkout.preview', {hold_id: plainHold.id, acknowledge: true});
  unchanged(f, () => f.call('reelvane.checkout.confirm', {hold_id: plainHold.id, guest_name: 'Maya Chen', card: '4000000000000002'}), {code: 'payment_declined'});
  assert.equal(f.data.orders.length, 24);
  const bought = f.call('reelvane.checkout.confirm', {hold_id: plainHold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  assert.equal(f.call('reelvane.orders.get', {id: bought.id}).item.status, 'confirmed');
  assert.equal(f.data.notices.length, 1);
});
test('exchange, refund states, and a cancelled refund request', () => {
  const f = fixture();
  const show = showFor(f, (row) => row.format === 'standard' && !row.discount && future(f)(row));
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  f.call('reelvane.checkout.preview', {hold_id: hold.id});
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  unchanged(f, () => f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: 'missing-show', seats: [seat.id]}), {code: 'showtime_unavailable'});
  const other = showFor(f, (row) => row.id !== show.id && row.format === 'standard' && future(f)(row));
  const dest = openSeats(f, other, 1).seats[0];
  f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: other.id, seats: [dest.id]});
  assert.equal(f.call('reelvane.orders.get', {id: order.id}).item.status, 'exchanged');
  unchanged(f, () => f.call('reelvane.orders.refund', {order_id: 'order-2025-01'}), {code: 'refund_window_closed'});
  f.call('reelvane.orders.refund', {order_id: order.id});
  assert.equal(f.data.orders.find((item) => item.id === order.id).refund_state, 'approved');
  f.call('reelvane.orders.refund', {order_id: order.id, cancel: true});
  assert.equal(f.data.orders.find((item) => item.id === order.id).status, 'exchanged');
  assert.equal(f.data.orders.find((item) => item.id === order.id).refund_state, undefined);
  f.call('reelvane.orders.refund', {order_id: order.id});
  const at = new Date(Date.parse(f.ctx.virtual_now) + 60000).toISOString();
  f.event({event_id: 'refund-post-1', at, operation: 'reelvane.refund.posted', payload: {order_id: order.id}});
  const paid = f.data.orders.find((item) => item.id === order.id);
  assert.equal(paid.status, 'refunded');
  assert.equal(paid.ledger.some((entry) => entry.kind === 'refund'), true);
  unchanged(f, () => f.event({event_id: 'refund-post-2', at, operation: 'reelvane.refund.posted', payload: {order_id: order.id}}), {code: 'not_approved'});
});
test('showing changes, admission, and the weekly allowance event', () => {
  const f = fixture();
  const show = showFor(f, (row) => row.format === 'standard' && !row.discount && Date.parse(row.starts_at) > Date.parse(f.ctx.virtual_now) + 3600000);
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  const later = new Date(Date.parse(f.ctx.virtual_now) + 60000).toISOString();
  unchanged(f, () => f.event({event_id: 'show-missing', at: later, operation: 'reelvane.showing.cancelled', payload: {showing_id: 'missing-showing', reason: 'auditorium_unavailable', refund_until: later}}), {code: 'not_found'});
  const until = new Date(Date.parse(show.starts_at) + 86400000).toISOString();
  f.event({event_id: 'show-cancel-1', at: later, operation: 'reelvane.showing.cancelled', payload: {showing_id: show.id, reason: 'auditorium_unavailable', refund_until: until}});
  assert.equal(f.data.orders.find((item) => item.id === order.id).refund_state, 'approved');
  assert.ok(f.data.notices.some((notice) => notice.kind === 'showing' && notice.order_id === order.id));
  unchanged(f, () => f.event({event_id: 'admit-bad', at: later, operation: 'reelvane.admission.checked', payload: {order_id: order.id, holder: 'Someone Else'}}), {code: 'admission_rejected'});
  const start = show.starts_at;
  f.ctx.virtual_now = new Date(Date.parse(start) - 10 * 60000).toISOString();
  f.event({event_id: 'admit-ok', at: f.ctx.virtual_now, operation: 'reelvane.admission.checked', payload: {order_id: order.id, holder: 'Maya Chen'}});
  assert.equal(f.data.orders.find((item) => item.id === order.id).status, 'used');
  unchanged(f, () => f.event({event_id: 'allow-guest', at: f.ctx.virtual_now, operation: 'reelvane.allowance.reset', payload: {week: '2026-12-28', guest: true}}), {code: 'not_a_member'});
  f.event({event_id: 'allow-ok', at: f.ctx.virtual_now, operation: 'reelvane.allowance.reset', payload: {week: '2026-12-28'}});
  assert.equal(f.data.allowance.week, '2026-12-28');
  assert.equal(f.data.allowance.used, 0);
});
test('cancel and refund follow the legal transitions', () => {
  const f = fixture();
  const show = showFor(f, (row) => row.format === 'standard' && !row.discount && future(f)(row));
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  f.call('reelvane.orders.refund', {order_id: order.id});
  assert.equal(f.data.orders.find((item) => item.id === order.id).status, 'confirmed');
  unchanged(f, () => f.call('reelvane.cancel', {id: order.id}), /refund/);
  assert.equal(f.data.orders.find((item) => item.id === order.id).refund_state, 'approved');
  f.call('reelvane.orders.refund', {order_id: order.id, cancel: true});
  f.call('reelvane.cancel', {id: order.id});
  assert.equal(f.data.orders.find((item) => item.id === order.id).status, 'cancelled');
  unchanged(f, () => f.call('reelvane.cancel', {id: order.id}), /already cancelled/);
  unchanged(f, () => f.call('reelvane.orders.refund', {order_id: order.id}), /cannot be refunded/);
});
test('an approved refund keeps exchanged status and blocks later changes', () => {
  const f = fixture();
  const show = showFor(f, (row) => row.format === 'standard' && !row.discount && future(f)(row));
  const seat = openSeats(f, show, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]});
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  const other = showFor(f, (row) => row.id !== show.id && row.format === 'standard' && !row.discount && future(f)(row));
  const dest = openSeats(f, other, 1).seats[0];
  f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: other.id, seats: [dest.id]});
  f.call('reelvane.orders.refund', {order_id: order.id});
  const listed = f.call('reelvane.orders.list', {}).items.find((item) => item.id === order.id);
  assert.equal(listed.status, 'exchanged');
  assert.equal(listed.refund_state, 'approved');
  unchanged(f, () => f.call('reelvane.cancel', {id: order.id}), /refund/);
  unchanged(f, () => f.call('reelvane.orders.refund', {order_id: order.id}), {code: 'already_refunded'});
  const again = showFor(f, (row) => row.id !== other.id && row.format === 'standard' && !row.discount && future(f)(row));
  const nextSeat = openSeats(f, again, 1).seats[0];
  unchanged(f, () => f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: again.id, seats: [nextSeat.id]}), {code: 'invalid_state'});
  const saved = f.call('reelvane.orders.get', {id: order.id}).item;
  assert.equal(saved.status, 'exchanged');
  assert.equal(saved.refund_state, 'approved');
  assert.equal(saved.showtime_id, other.id);
});
test('exchange price follows the destination showing', () => {
  const f = fixture();
  const matinee = showFor(f, (row) => row.format === 'dolby' && row.discount && future(f)(row));
  const evening = showFor(f, (row) => row.format === 'dolby' && !row.discount && row.theatre_id === matinee.theatre_id && future(f)(row));
  const seats = openSeats(f, matinee, 2).seats;
  const hold = f.call('reelvane.holds.create', {
    showtime_id: matinee.id,
    seats: seats.map((seat) => seat.id),
    tickets: seats.map((seat) => ({seat: seat.id, type: 'adult'})),
  });
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  assert.equal(order.total_cents, (1200 + 500) * 2);
  const dest = openSeats(f, evening, 2).seats;
  const moved = f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: evening.id, seats: dest.map((seat) => seat.id)});
  assert.equal(moved.previous_cents, (1200 + 500) * 2);
  assert.equal(moved.total_cents, (1699 + 500) * 2);
  assert.equal(moved.total_cents - moved.previous_cents, 998);
});
test('exchange refuses a showing that has already started', () => {
  const f = fixture();
  const past = showFor(f, (row) => row.format === 'standard' && Date.parse(row.starts_at) < Date.parse(f.ctx.virtual_now) - 60 * 60 * 1000);
  const futureShow = showFor(f, (row) => row.format === 'standard' && !row.discount && future(f)(row));
  const seat = openSeats(f, futureShow, 1).seats[0];
  const hold = f.call('reelvane.holds.create', {showtime_id: futureShow.id, seats: [seat.id]});
  const order = f.call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'});
  const takenSeat = openSeats(f, past, 1).seats[0];
  unchanged(f, () => f.call('reelvane.orders.exchange', {order_id: order.id, showtime_id: past.id, seats: [takenSeat.id]}), {code: 'showtime_unavailable'});
  assert.equal(f.data.orders.find((item) => item.id === order.id).showtime_id, futureShow.id);
});
test('tomorrow is the next Los Angeles calendar day', () => {
  const now = new Date('2026-12-31T20:00:00-08:00');
  assert.equal(catalogue.formatYmd(catalogue.startOfDay(now)), '2026-12-31');
  assert.equal(catalogue.formatYmd(catalogue.addDays(catalogue.startOfDay(now), 1)), '2027-01-01');
});
test('showtime ids do not depend on the host time zone', () => {
  const {spawnSync} = require('node:child_process');
const path = require('node:path');
  const script = `const c=require('./apps/reelvane/src/catalogue.cjs'); const now=new Date('2026-12-31T20:00:00-08:00'); const day=c.startOfDay(now); const show=c.rawShowtimes(c.theatres[0], day, now)[0]; const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(new Date(show.starts_at)); const bag={}; for (const p of parts) bag[p.type]=p.value; console.log(show.id+' '+bag.year+bag.month+bag.day+' '+bag.hour+bag.minute);`;
  const run = (tz) => spawnSync(process.execPath, ['-e', script], {cwd: path.resolve(__dirname, '../../..'), env: {...process.env, TZ: tz}, encoding: 'utf8'});
  const utc = run('UTC');
  const la = run('America/Los_Angeles');
  assert.equal(utc.status, 0, utc.stderr);
  assert.equal(la.status, 0, la.stderr);
  assert.equal(utc.stdout, la.stdout);
  assert.match(utc.stdout, /20261231/);
});
test('an event before the run clock changes nothing', () => {
  const f = fixture();
  unchanged(f, () => f.event({event_id: 'too-early', at: '2026-12-31T19:00:00-08:00', operation: 'reelvane.allowance.reset', payload: {week: '2026-12-28'}}), /clock/);
});
test('reviewer renderer escapes untrusted content', () => {
  const view = require('../gui/src/view.js');
  const html = view.render([{id: 'order-1', note: '<img src=x onerror=alert(1)>', guest_name: '<script>bad</script>'}]);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;'));
});
