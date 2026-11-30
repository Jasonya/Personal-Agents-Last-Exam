'use strict';
const {fail, references} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
function timeline(item) {
  if (item.account_id == null) fail('invalid_seed', 'Record is missing an account.');
  if (Date.parse(item.created_at) > Date.parse(item.updated_at)) fail('invalid_seed', 'Record timestamps are reversed.');
  let previous = Date.parse(item.created_at);
  for (const entry of item.history) {
    const at = Date.parse(entry.at);
    if (!Number.isFinite(at) || at < previous || at > Date.parse(item.updated_at)) fail('invalid_seed', 'Invalid history timeline.');
    previous = at;
  }
  if (!item.history.length || previous !== Date.parse(item.updated_at)) fail('invalid_seed', 'History must include the last update.');
}
function validateSeed(ctx, data) {
  references(ctx, data);
  const seen = new Set();
  for (const item of data.orders) {
    if (seen.has(item.id) || item.account_id !== data.account_id) fail('invalid_seed', 'Duplicate ID or wrong record account.');
    seen.add(item.id);
    timeline(item);
    if (Date.parse(item.placed_at) > Date.parse(item.updated_at)) fail('invalid_seed', 'An order cannot be placed after its last update.');
  }
  const holds = new Set();
  for (const hold of data.holds) {
    if (holds.has(hold.id) || seen.has(hold.id) || hold.account_id !== data.account_id) fail('invalid_seed', 'Duplicate ID or wrong record account.');
    holds.add(hold.id);
    timeline(hold);
  }
  log(ctx, 'reelvane.seed_checked', {orders: data.orders.length, holds: data.holds.length});
}
module.exports = {
  validateSeed,
  records: (data) => data.orders,
  objects: (data) => data.orders.map((order) => order.id),
  references: () => [],
  assetReferences: () => [],
};
