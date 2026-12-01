'use strict';
const {copy, fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const checkout = require('./checkout.cjs');

function applyEvent(ctx, data, event) {
  if (Date.parse(event.at) < Date.parse(ctx.virtual_now)) fail('invalid_event', 'Event time is before the run clock.');
  if (event.operation === 'reelvane.upsert') return upsert(ctx, data, event);
  if (event.operation === 'reelvane.hold.released') return release(ctx, data, event);
  if (event.operation === 'reelvane.showing.cancelled') return cancelled(ctx, data, event);
  if (event.operation === 'reelvane.showing.moved') return moved(ctx, data, event);
  if (event.operation === 'reelvane.refund.posted') return posted(ctx, data, event);
  if (event.operation === 'reelvane.admission.checked') return admitted(ctx, data, event);
  if (event.operation === 'reelvane.allowance.reset') return resetAllowance(ctx, data, event);
  fail('invalid_event', 'Unsupported operation.');
}
function upsert(ctx, data, event) {
  const item = copy(event.payload);
  if (item.updated_at !== event.at) fail('invalid_event', 'Event time must match the record update time.');
  const index = data.orders.findIndex((order) => order.id === item.id);
  if (index >= 0) {
    const old = data.orders[index];
    if (item.created_at !== old.created_at || Date.parse(item.updated_at) < Date.parse(old.updated_at) ||
        JSON.stringify(item.history.slice(0, old.history.length)) !== JSON.stringify(old.history) || item.history.length <= old.history.length) {
      fail('invalid_event', 'Updates must retain creation time and extend existing history.');
    }
    data.orders[index] = item;
  } else data.orders.push(item);
  log(ctx, 'reelvane.event_prepared', {record_id: item.id, event_id: event.event_id});
  return data;
}
function release(ctx, data, event) {
  const index = data.holds.findIndex((hold) => hold.id === event.payload.hold_id);
  if (index < 0) fail('not_found', 'Hold does not exist in this account.');
  const hold = data.holds[index];
  if (hold.expires_at && Date.parse(hold.expires_at) > Date.parse(event.at)) fail('hold_active', 'The hold is still live.');
  data.holds.splice(index, 1);
  log(ctx, 'reelvane.hold_released', {record_id: hold.id, event_id: event.event_id});
  return data;
}
function touch(order, at, action) {
  order.updated_at = at;
  order.history.push({at, action});
}
function cancelled(ctx, data, event) {
  const id = event.payload.showing_id;
  const known = checkout.showOf(id, event.at);
  const orders = data.orders.filter((order) => order.showtime_id === id && ['booked', 'confirmed', 'exchanged', 'ticket_ready'].includes(order.status));
  if (!known && !orders.length) fail('not_found', 'Unknown showing.');
  for (const order of orders) {
    order.refund_until = event.payload.refund_until;
    order.refund_state = 'approved';
    touch(order, event.at, 'showing_cancelled');
    checkout.remember(ctx, data, order, 'showing', 'Showing cancelled: order ' + order.id, 'Showing ' + id + ' was cancelled. Refund for order ' + order.id + ' is open until ' + event.payload.refund_until + '.');
  }
  log(ctx, 'reelvane.showing_cancelled', {showing_id: id, event_id: event.event_id, orders: orders.length});
  return data;
}
function moved(ctx, data, event) {
  const id = event.payload.showing_id;
  const orders = data.orders.filter((order) => order.showtime_id === id && ['booked', 'confirmed', 'exchanged'].includes(order.status));
  if (!checkout.showOf(id, event.at) && !orders.length) fail('not_found', 'Unknown showing.');
  const map = new Map((event.payload.seats || []).map((seat) => [seat.from, seat.to || '']));
  for (const order of orders) {
    const next = order.seats.map((seat) => map.has(seat) ? map.get(seat) : seat);
    if (next.some((seat) => !seat)) {
      order.refund_until = event.payload.refund_until;
      order.refund_state = 'approved';
      touch(order, event.at, 'showing_moved');
    } else {
      order.seats = next;
      touch(order, event.at, 'showing_moved');
    }
    checkout.remember(ctx, data, order, 'showing', 'Showing moved: order ' + order.id, 'Showing ' + id + ' moved. Order ' + order.id + ' was updated.');
  }
  return data;
}
function posted(ctx, data, event) {
  const order = data.orders.find((item) => item.id === event.payload.order_id);
  if (!order || order.refund_state !== 'approved') fail('not_approved', 'No approved refund.');
  order.refund_state = 'paid';
  order.status = 'refunded';
  order.ledger = order.ledger || [];
  order.ledger.push({id: 'refund-' + order.id.replace(/^order-/, ''), kind: 'refund', cents: -order.total_cents});
  touch(order, event.at, 'refund_paid');
  checkout.remember(ctx, data, order, 'refund', 'Refund paid: ' + order.id, 'Refund for order ' + order.id + ' was posted to the ledger.');
  return data;
}
function admitted(ctx, data, event) {
  const order = data.orders.find((item) => item.id === event.payload.order_id);
  if (!order) fail('not_found', 'Record does not exist in this account.');
  const show = checkout.showOf(order.showtime_id, event.at);
  const holder = order.holder || order.guest_name;
  const start = show ? Date.parse(show.starts_at) : NaN;
  const at = Date.parse(event.at);
  const child = (order.tickets || []).some((ticket) => ticket.type === 'child');
  const blocked = child && show && checkout.OFFICIAL.has(show.movie_id) && catalogueRating(show) === 'R';
  if (event.payload.holder !== holder || !show || at + 30 * 60 * 1000 < start || at > start + 4 * 3600000 || blocked || order.status === 'used') {
    fail('admission_rejected', 'Admission does not match the ticket.');
  }
  order.status = 'used';
  touch(order, event.at, 'admitted');
  return data;
}
function catalogueRating(show) {
  const movie = require('./catalogue.cjs').movieById.get(show.movie_id);
  return movie ? movie.rating : '';
}
function resetAllowance(ctx, data, event) {
  if (event.payload.guest === true) fail('not_a_member', 'A guest has no weekly allowance.');
  data.allowance = {week: event.payload.week, used: 0, limit: 2};
  log(ctx, 'reelvane.allowance_reset', {event_id: event.event_id});
  return data;
}
module.exports = {applyEvent};
