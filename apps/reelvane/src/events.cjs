'use strict';
const {copy, fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
function applyEvent(ctx, data, event) {
  if (event.operation !== 'reelvane.upsert') fail('invalid_event', 'Unsupported operation.');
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
module.exports = {applyEvent};
