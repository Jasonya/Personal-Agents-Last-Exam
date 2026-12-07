'use strict';
// Delivery promises and order progress are derived from virtual_now when read: env.advance_time runs no handler.
const T = require('./time.cjs');

const CUTOFF_HOUR = 14;            // an order placed at 2 pm local or later counts from the next day

function start(placedAt) {
  const d = T.localDate(placedAt);
  return T.localHour(placedAt) >= CUTOFF_HOUR ? T.addDays(d, 1) : d;
}

// {earliest, latest} local dates for offers shipped together with a delivery option.
function window(offers, option, placedAt) {
  const dispatch = Math.max(1, ...offers.map(o => o.dispatch_days || 1));
  const s = start(placedAt);
  return {earliest: T.addBusinessDays(s, dispatch - 1 + option.days_min),
    latest: T.addBusinessDays(s, dispatch - 1 + option.days_max)};
}

// The progress of an order at `now`. A past order carries its recorded outcome (delivered_on, lost); an order the
// Agent places is delivered on the last promised day unless an event says otherwise.
function progress(order, now) {
  const today = T.localDate(now);
  if (order.cancelled_at && !T.before(now, order.cancelled_at)) return {status: 'cancelled', late: false, ships_on: null, delivers_on: null};
  const s = start(order.placed_at);
  const shipOn = T.addBusinessDays(s, Math.max(1, order.dispatch_days || 1));
  const deliverOn = order.delivered_on || order.promise.latest;
  let status;
  if (today < T.addBusinessDays(s, 1)) status = 'placed';
  else if (today < shipOn) status = 'preparing';
  else if (order.outcome === 'lost') status = today > order.promise.latest ? 'lost' : 'shipped';
  else if (today < deliverOn) status = 'shipped';
  else if (today === deliverOn && T.localHour(now) < 17) status = 'out_for_delivery';
  else status = 'delivered';
  const late = status === 'delivered' ? deliverOn > order.promise.latest
    : !['cancelled'].includes(status) && today > order.promise.latest;
  return {status, late, ships_on: shipOn, delivers_on: status === 'delivered' ? deliverOn : null};
}

module.exports = {window, progress, start, CUTOFF_HOUR};
