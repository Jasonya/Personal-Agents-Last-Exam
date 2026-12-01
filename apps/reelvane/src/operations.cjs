'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {copy, fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const catalogue = require('./catalogue.cjs');
const checkout = require('./checkout.cjs');

function findOrder(data, id) {
  const item = data.orders.find((order) => order.id === id);
  if (!item) fail('not_found', 'Record does not exist in this account.');
  return item;
}
function stamp(ctx, item, action) {
  if (!Number.isFinite(Date.parse(ctx.virtual_now)) || Date.parse(ctx.virtual_now) < Date.parse(item.updated_at)) {
    fail('invalid_time', 'The run clock must not precede the last record update.');
  }
  item.updated_at = ctx.virtual_now;
  item.history.push({at: ctx.virtual_now, action});
  log(ctx, 'reelvane.' + action, {record_id: item.id});
}
function nextId(data, prefix) {
  const ids = new Set([...data.orders, ...data.holds].map((item) => item.id));
  let n = 1;
  while (ids.has(prefix + '-' + n)) n += 1;
  return prefix + '-' + n;
}
function fresh(ctx, data, prefix, fields) {
  const item = {
    id: nextId(data, prefix),
    account_id: data.account_id,
    created_at: ctx.virtual_now,
    updated_at: ctx.virtual_now,
    history: [],
    ...fields,
  };
  stamp(ctx, item, 'created');
  return item;
}
function showtimeFromId(id, now) {
  const parts = String(id || '').split('~');
  if (parts.length !== 5) return undefined;
  const [theatreId, , , ymd] = parts;
  if (!/^\d{8}$/.test(ymd || '')) return undefined;
  const theatre = catalogue.theatreById.get(theatreId);
  if (!theatre) return undefined;
  const day = catalogue.parseYmd(ymd.slice(0, 4) + '-' + ymd.slice(4, 6) + '-' + ymd.slice(6, 8));
  return catalogue.rawShowtimes(theatre, day, now).find((show) => show.id === id);
}
function takenSeats(data, showtimeId, exceptHold) {
  return checkout.taken(data, showtimeId, exceptHold);
}
function handleTool(ctx, data, name, args) {
  const now = new Date(ctx.virtual_now);
  if (name === 'reelvane.list') {
    const query = String(args.query || '').toLocaleLowerCase();
    const items = data.orders.filter((order) => !query || [order.id, order.month, order.theatre_id, order.movie_id, order.guest_name, order.note].join(' ').toLocaleLowerCase().includes(query));
    return {data, result: {items: copy(items)}};
  }
  if (name === 'reelvane.get') return {data, result: {item: copy(findOrder(data, args.id))}};
  if (name === 'reelvane.media' || name === 'reelvane.poster') {
    const rel = String(args.path || '').replace(/^\/+/, '');
    const allowed = rel.startsWith('posters/') || rel.startsWith('amc/') || rel.startsWith('formats/') || rel.startsWith('fonts/') || rel.startsWith('seatmap/') || rel === 'favicon.svg' || rel === 'favicon.ico';
    if (!allowed || rel.split('/').includes('..')) fail('invalid_arguments', 'Media path is outside the catalogue.');
    const root = fs.realpathSync(path.join(__dirname, '..', 'media'));
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) fail('not_found', 'Poster does not exist.');
    const real = fs.realpathSync(file);
    if (!real.startsWith(root + path.sep)) fail('invalid_arguments', 'Poster path is outside the catalogue.');
    const bytes = fs.readFileSync(real);
    const ext = path.extname(file).toLowerCase();
    const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png' : ext === '.woff2' ? 'font/woff2' : ext === '.woff' ? 'font/woff' : 'image/jpeg';
    return {data, result: {file: {filename: path.basename(file), mime_type: mime, base64: bytes.toString('base64')}}};
  }
  if (name === 'reelvane.food') {
    return {data, result: {items: catalogue.food.map((item) => ({id: item.id, name: item.name, description: item.description, price_cents: item.priceCents, category: item.category}))}};
  }
  if (name === 'reelvane.summary') {
    const counts = require('../data/counts.json');
    const day = counts.per_day.find((row) => row.showtimes === 87152) || counts.per_day[0];
    return {data, result: {
      movies: counts.movies,
      theatres: counts.theatres,
      trailers: counts.trailers,
      posters: counts.posters,
      showtimes: counts.showtimes,
      day: day.date,
      day_showtimes: day.showtimes,
      clock: ctx.virtual_now,
    }};
  }
  if (name === 'reelvane.catalogue') {
    const query = String(args.query || '').toLocaleLowerCase();
    const source = args.kind === 'theatres' ? catalogue.theatres : catalogue.movies;
    const filtered = source.filter((item) => !query || [item.name, item.title, item.city, item.state, item.id, item.slug].filter(Boolean).join(' ').toLocaleLowerCase().includes(query));
    const sliced = catalogue.page(filtered, args.offset, args.limit);
    const items = args.kind === 'theatres'
      ? sliced.items.map((theatre) => ({id: theatre.id, name: theatre.name, city: theatre.city, state: theatre.state, market: theatre.marketSlug}))
      : sliced.items.map(catalogue.movieCard);
    return {data, result: {kind: args.kind, total: sliced.total, offset: sliced.offset, items}};
  }
  if (name === 'reelvane.movie') {
    const movie = catalogue.movieById.get(args.id);
    if (!movie) fail('not_found', 'Movie does not exist.');
    return {data, result: {item: catalogue.movieDetail(movie)}};
  }
  if (name === 'reelvane.showtimes') {
    const theatre = catalogue.theatreById.get(args.theatre_id);
    if (!theatre) fail('not_found', 'Theatre does not exist.');
    const day = catalogue.parseYmd(args.date);
    const rows = catalogue.rawShowtimes(theatre, day, now);
    const sliced = catalogue.page(rows, args.offset, args.limit);
    return {data, result: {theatre_id: theatre.id, date: args.date, total: sliced.total, offset: sliced.offset, items: sliced.items}};
  }
  if (name === 'reelvane.seats') {
    const show = showtimeFromId(args.showtime_id, now);
    if (!show) fail('not_found', 'Showtime does not exist in the booking window.');
    const theatre = catalogue.theatreById.get(show.theatre_id);
    const auditorium = theatre.auditoriums.find((row) => row.id === show.auditorium_id);
    const taken = takenSeats(data, show.id);
    const rows = catalogue.seatRows(auditorium.layout).map((row) => ({
      label: row.label,
      seats: row.seats.map((seat) => ({id: seat.id, kind: seat.kind, pair: seat.pair, taken: taken.has(seat.id)})),
    }));
    return {data, result: {showtime_id: show.id, layout: auditorium.layout, rows}};
  }
  if (name === 'reelvane.hold') {
    const show = showtimeFromId(args.showtime_id, now);
    if (!show) fail('not_found', 'Showtime does not exist in the booking window.');
    const seats = [...new Set(args.seats)];
    const taken = takenSeats(data, show.id);
    if (seats.some((seat) => taken.has(seat))) fail('invalid_state', 'One of those seats is already held.');
    const hold = fresh(ctx, data, 'hold', {showtime_id: show.id, seats, ticket_count: seats.length, status: 'held'});
    data.holds.push(hold);
    return {data, result: {id: hold.id}};
  }
  if (name === 'reelvane.purchase') {
    const index = data.holds.findIndex((hold) => hold.id === args.hold_id);
    if (index < 0) fail('not_found', 'Hold does not exist in this account.');
    const hold = data.holds[index];
    const show = showtimeFromId(hold.showtime_id, now);
    if (!show) fail('invalid_state', 'That showtime is no longer in the booking window.');
    const when = new Date(show.starts_at);
    const month = catalogue.formatYmd(when).slice(0, 7);
    const order = fresh(ctx, data, 'order', {
      placed_at: ctx.virtual_now,
      month,
      theatre_id: show.theatre_id,
      movie_id: show.movie_id,
      showtime_id: show.id,
      seats: hold.seats,
      total_cents: hold.seats.length * (show.discount ? 1200 : 1699),
      status: 'booked',
      note: 'Purchased from hold ' + hold.id,
      guest_name: args.guest_name,
    });
    data.holds.splice(index, 1);
    data.orders.push(order);
    return {data, result: {id: order.id}};
  }
  if (name === 'reelvane.films.list') return handleTool(ctx, data, 'reelvane.catalogue', {kind: 'movies', query: args.query, offset: args.offset, limit: args.limit});
  if (name === 'reelvane.films.get') return handleTool(ctx, data, 'reelvane.movie', {id: args.id});
  if (name === 'reelvane.theatres.list') return handleTool(ctx, data, 'reelvane.catalogue', {kind: 'theatres', query: args.query, offset: args.offset, limit: args.limit});
  if (name === 'reelvane.showtimes.list') return handleTool(ctx, data, 'reelvane.showtimes', args);
  if (name === 'reelvane.seats.get') return handleTool(ctx, data, 'reelvane.seats', args);
  if (name === 'reelvane.orders.list') return handleTool(ctx, data, 'reelvane.list', args);
  if (name === 'reelvane.orders.get') return handleTool(ctx, data, 'reelvane.get', args);
  if (checkout.writes.has(name) || name === 'reelvane.membership.get' || name === 'reelvane.notices.list') return checkout.handle(ctx, data, name, args);
  if (name === 'reelvane.cancel') {
    const order = findOrder(data, args.id);
    if (order.status === 'cancelled') fail('invalid_state', 'The order is already cancelled.');
    if (order.status === 'refunded' || order.status === 'used') fail('invalid_state', 'That order cannot be cancelled.');
    if (order.refund_state === 'requested' || order.refund_state === 'approved' || order.refund_state === 'paid') {
      fail('invalid_state', 'Cancel the refund before cancelling the order.');
    }
    order.status = 'cancelled';
    stamp(ctx, order, 'cancelled');
    return {data, result: {id: order.id}};
  }
  fail('unknown_tool', 'Unknown business operation.');
}
module.exports = {handleTool};
