'use strict';
// Versioned holds, priced previews, and the order ledger. Mail is not implemented here.
const {fail} = require('./domain-utils.cjs');
const catalogue = require('./catalogue.cjs');
const mail = require('./mail-adapter.cjs');

const OFFICIAL = new Set(['72478', '79564', '84204', '77249', '85176', '82739', '83726', '81938', '84308', '84493', '76536']);
const PRICES = {adult: 1699, child: 1199, senior: 1399, member: 1499};
const MATINEE = {adult: 1200, child: 900, senior: 1100, member: 1499};
const SOLD = new Set(['booked', 'confirmed', 'ticket_ready', 'exchanged', 'used']);
const HOLD_MS = 10 * 60 * 1000;
const ALLOWANCE = 2;

function plus(iso, ms) {
  const date = new Date(Date.parse(iso) + ms);
  const pad = (value) => String(value).padStart(2, '0');
  const local = new Date(date.getTime() - 8 * 3600000);
  return local.getUTCFullYear() + '-' + pad(local.getUTCMonth() + 1) + '-' + pad(local.getUTCDate()) + 'T' + pad(local.getUTCHours()) + ':' + pad(local.getUTCMinutes()) + ':' + pad(local.getUTCSeconds()) + '-08:00';
}
function weekOf(iso) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(iso));
  const year = Number(parts.find((part) => part.type === 'year').value);
  const month = Number(parts.find((part) => part.type === 'month').value);
  const day = Number(parts.find((part) => part.type === 'day').value);
  const utc = Date.UTC(year, month - 1, day);
  const monday = utc - ((new Date(utc).getUTCDay() + 6) % 7) * 86400000;
  return new Date(monday).toISOString().slice(0, 10);
}
function allowance(data, now) {
  const week = weekOf(now);
  if (!data.allowance || data.allowance.week !== week) data.allowance = {week, used: 0, limit: ALLOWANCE};
  return data.allowance;
}
function premium(format) {
  return /imax|dolby|4dx|screenx|prime|laser/i.test(String(format || ''));
}
function showOf(id, now) {
  const parts = String(id || '').split('~');
  if (parts.length !== 5) return undefined;
  const theatre = catalogue.theatreById.get(parts[0]);
  if (!theatre || !/^\d{8}$/.test(parts[3] || '')) return undefined;
  const day = catalogue.parseYmd(parts[3].slice(0, 4) + '-' + parts[3].slice(4, 6) + '-' + parts[3].slice(6, 8));
  return catalogue.rawShowtimes(theatre, day, new Date(now)).find((show) => show.id === id);
}
function meta(show) {
  const theatre = catalogue.theatreById.get(show.theatre_id);
  const auditorium = theatre.auditoriums.find((row) => row.id === show.auditorium_id);
  const seats = new Map();
  for (const row of catalogue.seatRows(auditorium.layout)) for (const seat of row.seats) seats.set(seat.id, seat);
  return seats;
}
function taken(data, showtimeId, exceptHold) {
  const ids = new Set();
  for (const order of data.orders) {
    if (SOLD.has(order.status) && order.showtime_id === showtimeId) for (const seat of order.seats) ids.add(seat);
    if ((order.refund_state === 'requested' || order.refund_state === 'approved') && order.showtime_id === showtimeId) for (const seat of order.seats) ids.add(seat);
  }
  for (const hold of data.holds) if (hold.id !== exceptHold && hold.showtime_id === showtimeId) for (const seat of hold.seats) ids.add(seat);
  return ids;
}
function typesFor(seats, tickets) {
  if (!tickets || !tickets.length) return seats.map((seat) => ({seat, type: 'adult'}));
  if (tickets.length !== seats.length || tickets.some((ticket, index) => ticket.seat !== seats[index])) {
    fail('invalid_arguments', 'Each held seat needs one ticket type.');
  }
  return tickets.map((ticket) => ({seat: ticket.seat, type: ticket.type}));
}
function checkPairs(show, seats, now) {
  const map = meta(show);
  for (const id of seats) {
    const seat = map.get(id);
    if (!seat) fail('invalid_arguments', 'That seat is not in this auditorium.');
    if (seat.kind === 'companion' && !seats.includes(seat.pair)) fail('invalid_state', 'A companion seat can be held only with its wheelchair space.');
  }
  return map;
}
function priceOf(type, show, discount) {
  const table = discount === 'matinee' ? MATINEE : PRICES;
  if (discount === 'member') return type === 'child' || type === 'senior' ? PRICES[type] : PRICES.member;
  return table[type] || table.adult;
}
function chooseDiscount(show, args) {
  const member = args.member === true || args.discount === 'member';
  if (member && show.discount && args.discount !== 'member' && args.discount !== 'matinee') {
    fail('stacking_rejected', 'A member price and a matinee discount do not stack.');
  }
  if (args.discount === 'member') return 'member';
  if (args.discount === 'matinee' || show.discount) return 'matinee';
  return 'standard';
}
function quote(hold, show, args) {
  const discount = chooseDiscount(show, args);
  let cents = 0;
  for (const ticket of hold.tickets) cents += priceOf(ticket.type, show, discount);
  if (premium(show.format)) cents += hold.seats.length * 500;
  const lines = (args.lines || hold.lines || []).map((line) => {
    const item = catalogue.food.find((food) => food.id === line.id);
    if (!item) fail('unknown_item', 'That concession is not on the menu.');
    const qty = line.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > 8) fail('invalid_arguments', 'Concession quantity is out of range.');
    cents += item.priceCents * qty;
    return {id: item.id, qty, price_cents: item.priceCents};
  });
  return {discount, cents, lines};
}
function ratingGate(show, tickets, acknowledged) {
  const movie = catalogue.movieById.get(show.movie_id);
  const child = tickets.some((ticket) => ticket.type === 'child');
  if (!child) return;
  if (!OFFICIAL.has(movie.id)) {
    if (!acknowledged) fail('rating_unofficial', 'This rating is not an official record. Set acknowledgement to continue.');
    return;
  }
  if (movie.rating === 'R' || movie.rating === 'NC-17') fail('age_rule_blocked', 'A child ticket is not sold for this official rating.');
}
function remember(ctx, data, order, kind, title, body) {
  if (!data.notices) data.notices = [];
  const id = 'notice-' + (data.notices.length + 1);
  const notice = {id, kind, order_id: order.id, sent_at: ctx.virtual_now, title, body};
  data.notices.push(notice);
  return mail.message({
    accountId: data.account_id,
    personId: data.owner_person_id,
    orderId: order.id,
    kind,
    title,
    body,
    time: ctx.virtual_now,
    eventId: id,
  });
}
function createHold(ctx, data, args) {
  const show = showOf(args.showtime_id, ctx.virtual_now);
  if (!show) fail('not_found', 'Showtime does not exist in the booking window.');
  const seats = [...new Set(args.seats)];
  checkPairs(show, seats, ctx.virtual_now);
  if (seats.some((seat) => taken(data, show.id).has(seat))) fail('seat_taken', 'One of those seats is already held.');
  const tickets = typesFor(seats, args.tickets);
  const hold = {
    id: next(data, 'hold'),
    account_id: data.account_id,
    created_at: ctx.virtual_now,
    updated_at: ctx.virtual_now,
    history: [],
    showtime_id: show.id,
    seats,
    ticket_count: seats.length,
    status: 'held',
    expires_at: plus(ctx.virtual_now, HOLD_MS),
    tickets,
    lines: [],
    member: args.member === true,
    discount: 'standard',
    acknowledgement: false,
  };
  if (args.companion_person_id) hold.companion_person_id = args.companion_person_id;
  hold.history.push({at: ctx.virtual_now, action: 'created'});
  data.holds.push(hold);
  return {id: hold.id, expires_at: hold.expires_at};
}
function releaseHold(ctx, data, args) {
  const index = data.holds.findIndex((hold) => hold.id === args.hold_id);
  if (index < 0) fail('not_found', 'Hold does not exist in this account.');
  const hold = data.holds[index];
  data.holds.splice(index, 1);
  return {id: hold.id};
}
function preview(ctx, data, args) {
  const hold = data.holds.find((item) => item.id === args.hold_id);
  if (!hold) fail('not_found', 'Hold does not exist in this account.');
  const show = showOf(hold.showtime_id, ctx.virtual_now);
  if (!show) fail('not_found', 'Showtime does not exist in the booking window.');
  const priced = quote(hold, show, args);
  ratingGate(show, hold.tickets, args.acknowledge === true || hold.acknowledgement);
  hold.lines = priced.lines;
  hold.member = args.member === true || args.discount === 'member';
  hold.discount = priced.discount;
  hold.acknowledgement = args.acknowledge === true || hold.acknowledgement;
  hold.updated_at = ctx.virtual_now;
  hold.history.push({at: ctx.virtual_now, action: 'preview'});
  return {id: hold.id, total_cents: priced.cents};
}
function confirm(ctx, data, args) {
  const index = data.holds.findIndex((hold) => hold.id === args.hold_id);
  if (index < 0) fail('not_found', 'Hold does not exist in this account.');
  const hold = data.holds[index];
  if (Date.parse(ctx.virtual_now) > Date.parse(hold.expires_at || ctx.virtual_now)) fail('hold_expired', 'The hold has expired.');
  const show = showOf(hold.showtime_id, ctx.virtual_now);
  if (!show) fail('not_found', 'Showtime does not exist in the booking window.');
  const card = String(args.card || '').replace(/\D/g, '');
  if (!/^\d{15,16}$/.test(card)) fail('invalid_arguments', 'Enter a 15 or 16 digit test card.');
  if (card.endsWith('0002')) fail('payment_declined', 'The test card was declined. No order was charged.');
  ratingGate(show, hold.tickets, hold.acknowledgement);
  const priced = quote(hold, show, {lines: hold.lines, member: hold.member, discount: hold.discount || (hold.member ? 'member' : '')});
  if (hold.member && !premium(show.format)) {
    const book = allowance(data, ctx.virtual_now);
    const standard = hold.tickets.length;
    if (book.used + standard > book.limit) fail('allowance_exceeded', 'The weekly standard-showing allowance is used up.');
    book.used += standard;
  }
  const when = new Date(show.starts_at);
  const orderId = next(data, 'order');
  const order = {
    id: orderId,
    account_id: data.account_id,
    created_at: ctx.virtual_now,
    updated_at: ctx.virtual_now,
    history: [{at: ctx.virtual_now, action: 'created'}],
    placed_at: ctx.virtual_now,
    month: catalogue.formatYmd(when).slice(0, 7),
    theatre_id: show.theatre_id,
    movie_id: show.movie_id,
    showtime_id: show.id,
    seats: hold.seats,
    total_cents: priced.cents,
    status: 'confirmed',
    note: 'Purchased from hold ' + hold.id,
    guest_name: args.guest_name,
    tickets: hold.tickets,
    concessions: priced.lines,
    ledger: [{id: 'charge-' + String(orderId).replace(/^order-/, ''), kind: 'charge', cents: priced.cents}],
    member: hold.member,
    discount: priced.discount,
    holder: args.guest_name,
    format: show.format,
    qr: 'order-' + String(orderId).replace(/^order-/, ''),
  };
  if (hold.companion_person_id) order.companion_person_id = hold.companion_person_id;
  data.holds.splice(index, 1);
  data.orders.push(order);
  remember(ctx, data, order, 'purchase', 'Order confirmed: ' + order.id, 'Order ' + order.id + ' is confirmed for ' + show.id + '.');
  return {id: order.id, total_cents: order.total_cents};
}
function exchange(ctx, data, args) {
  const order = data.orders.find((item) => item.id === args.order_id);
  if (!order) fail('not_found', 'Record does not exist in this account.');
  if (!SOLD.has(order.status)) fail('invalid_state', 'That order cannot be exchanged.');
  if (order.refund_state === 'requested' || order.refund_state === 'approved' || order.refund_state === 'paid') fail('invalid_state', 'That order has a refund in progress.');
  const show = showOf(args.showtime_id, ctx.virtual_now);
  if (!show || Date.parse(show.starts_at) <= Date.parse(ctx.virtual_now)) fail('showtime_unavailable', 'That showtime is not available.');
  const seats = [...new Set(args.seats)];
  if (seats.length !== order.seats.length) fail('invalid_arguments', 'Exchange the same number of seats.');
  checkPairs(show, seats, ctx.virtual_now);
  if (seats.some((seat) => taken(data, show.id).has(seat))) fail('showtime_unavailable', 'That showtime is not available.');
  const previous = order.total_cents;
  const tickets = order.tickets && order.tickets.length ? order.tickets : seats.map((seat) => ({seat, type: 'adult'}));
  // Price the destination showing on its own terms. A matinee discount from the
  // old showing does not carry forward; a member price does.
  const pricing = order.member ? {member: true, discount: 'member'} : {};
  const priced = quote({tickets, seats, lines: order.concessions || []}, show, {lines: order.concessions || [], ...pricing});
  order.showtime_id = show.id;
  order.theatre_id = show.theatre_id;
  order.movie_id = show.movie_id;
  order.seats = seats;
  order.tickets = tickets.map((ticket, index) => ({seat: seats[index], type: ticket.type}));
  order.format = show.format;
  order.total_cents = priced.cents;
  order.concessions = priced.lines;
  order.status = 'exchanged';
  order.updated_at = ctx.virtual_now;
  order.history.push({at: ctx.virtual_now, action: 'exchanged'});
  remember(ctx, data, order, 'exchange', 'Order exchanged: ' + order.id, 'Order ' + order.id + ' moved to ' + show.id + '.');
  return {id: order.id, total_cents: order.total_cents, previous_cents: previous};
}
function refund(ctx, data, args) {
  const order = data.orders.find((item) => item.id === args.order_id);
  if (!order) fail('not_found', 'Record does not exist in this account.');
  if (args.cancel === true) {
    if (order.refund_state !== 'approved' && order.refund_state !== 'requested') fail('invalid_state', 'There is no unpaid refund to cancel.');
    delete order.refund_state;
    delete order.refund_until;
    order.updated_at = ctx.virtual_now;
    order.history.push({at: ctx.virtual_now, action: 'refund_cancelled'});
    return {id: order.id};
  }
  if (order.status === 'cancelled' || order.status === 'used' || order.status === 'refunded') fail('invalid_state', 'That order cannot be refunded.');
  if (order.refund_state === 'paid' || order.refund_state === 'approved' || order.refund_state === 'requested') fail('already_refunded', 'Those seats are already refunded.');
  const show = showOf(order.showtime_id, ctx.virtual_now);
  const cutoff = order.refund_until || (show ? show.starts_at : order.placed_at);
  if (Date.parse(ctx.virtual_now) > Date.parse(cutoff)) fail('refund_window_closed', 'The refund window is closed.');
  order.refund_state = 'approved';
  order.refund_until = cutoff;
  order.updated_at = ctx.virtual_now;
  order.history.push({at: ctx.virtual_now, action: 'refund_approved'});
  remember(ctx, data, order, 'refund', 'Refund approved: ' + order.id, 'Refund for order ' + order.id + ' is approved and not yet paid.');
  return {id: order.id};
}
function next(data, prefix) {
  const ids = new Set([...(data.orders || []), ...(data.holds || []), ...(data.notices || [])].map((item) => item.id));
  let n = 1;
  while (ids.has(prefix + '-' + n)) n += 1;
  return prefix + '-' + n;
}
function admit(ctx, data, args) {
  const order = data.orders.find((item) => item.id === args.order_id);
  if (!order) fail('not_found', 'Record does not exist in this account.');
  const at = args.at || ctx.virtual_now;
  const show = showOf(order.showtime_id, at);
  const holder = order.holder || order.guest_name;
  const start = show ? Date.parse(show.starts_at) : NaN;
  const when = Date.parse(at);
  const child = (order.tickets || []).some((ticket) => ticket.type === 'child');
  const movie = show ? catalogue.movieById.get(show.movie_id) : undefined;
  const blocked = child && movie && OFFICIAL.has(movie.id) && (movie.rating === 'R' || movie.rating === 'NC-17');
  if (args.holder !== holder || !show || when + 30 * 60 * 1000 < start || when > start + 4 * 3600000 || blocked || order.status === 'used' || order.status === 'cancelled' || order.status === 'refunded') {
    fail('admission_rejected', 'Admission does not match the ticket.');
  }
  order.status = 'used';
  order.updated_at = at;
  order.history.push({at, action: 'admitted'});
  return {id: order.id};
}
function membership(ctx, data) {
  const week = weekOf(ctx.virtual_now);
  const book = data.allowance && data.allowance.week === week ? data.allowance : {week, used: 0, limit: ALLOWANCE};
  return {member: true, week: book.week, allowance_used: book.used, allowance_limit: book.limit};
}

const writes = new Set([
  'reelvane.holds.create', 'reelvane.holds.release', 'reelvane.checkout.preview', 'reelvane.checkout.confirm',
  'reelvane.orders.exchange', 'reelvane.orders.refund', 'reelvane.admission.check',
]);
function handle(ctx, data, name, args) {
  if (!data.notices) data.notices = [];
  if (name === 'reelvane.membership.get') return {data, result: membership(ctx, data)};
  if (name === 'reelvane.holds.create') return {data, result: createHold(ctx, data, args)};
  if (name === 'reelvane.holds.release') return {data, result: releaseHold(ctx, data, args)};
  if (name === 'reelvane.checkout.preview') return {data, result: preview(ctx, data, args)};
  if (name === 'reelvane.checkout.confirm') return {data, result: confirm(ctx, data, args)};
  if (name === 'reelvane.orders.exchange') return {data, result: exchange(ctx, data, args)};
  if (name === 'reelvane.orders.refund') return {data, result: refund(ctx, data, args)};
  if (name === 'reelvane.admission.check') return {data, result: admit(ctx, data, args)};
  if (name === 'reelvane.notices.list') return {data, result: {items: copyNotices(data)}};
  return undefined;
}
function copyNotices(data) {
  return (data.notices || []).map((notice) => ({...notice}));
}
module.exports = {handle, writes, showOf, taken, OFFICIAL, remember, weekOf, admit};
