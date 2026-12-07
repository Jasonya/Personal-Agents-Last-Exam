'use strict';
// Infra events. They name only what a task author knows in advance: catalogue ids from the seed.
const {fail} = require('./domain-utils.cjs');

function applyEvent(ctx, data, event) {
  const p = event.payload || {};
  switch (event.operation) {
    case 'marketly.offer.adjust': {
      // a seller changes price or stock; carts and open previews re-quote against it (confirm refuses a stale total)
      const o = data.catalog.offers.find(x => x.id === p.offer_id);
      if (!o) fail('invalid_event', 'No offer ' + p.offer_id + ' in this catalogue.');
      if (p.price_cents !== undefined) o.price_cents = p.price_cents;
      if (p.member_price_cents !== undefined) o.member_price_cents = p.member_price_cents;
      if (p.stock !== undefined) o.stock = p.stock;
      if (Number.isInteger(o.member_price_cents) && o.member_price_cents >= o.price_cents) {
        fail('invalid_event', 'A member price must be below the regular price.');
      }
      break;
    }
    default:
      fail('invalid_event', 'Unknown Marketly event: ' + event.operation);
  }
  data.applied_events.push({event_id: event.event_id || null, operation: event.operation, at: event.at});
  return data;
}

module.exports = {applyEvent};
