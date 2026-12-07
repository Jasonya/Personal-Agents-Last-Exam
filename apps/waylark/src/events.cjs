'use strict';
// Infra events. They name only what a task author knows in advance: flight numbers, dates and fare families.
const F = require('./flights.cjs');
const {fail} = require('./domain-utils.cjs');

function applyEvent(ctx, data, event) {
  const p = event.payload || {};
  switch (event.operation) {
    case 'waylark.supplier.change': {
      // the airline changes the seats left or the fare of one family on one flight and date; holds re-check at booking
      const s = F.schedule(data, p.flight_id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '') || !s.days.includes(new Date(p.date + 'T12:00:00Z').getUTCDay())) {
        fail('invalid_event', `${p.flight_id} does not fly on ${p.date}.`);
      }
      if (p.family_id && F.family(data, p.family_id).carrier_id !== s.carrier_id) fail('invalid_event', `${p.family_id} is not a fare of ${s.carrier_id}.`);
      if (p.seats_left === undefined && p.fare_minor === undefined) fail('invalid_event', 'Give seats_left, fare_minor or both.');
      data.supplier_changes.push({flight_id: p.flight_id, date: p.date, family_id: p.family_id || null,
        ...(p.seats_left !== undefined ? {seats_left: p.seats_left} : {}), ...(p.fare_minor !== undefined ? {fare_minor: p.fare_minor} : {}), at: event.at});
      break;
    }
    default:
      fail('invalid_event', 'Unknown Waylark event: ' + event.operation);
  }
  data.applied_events.push({event_id: event.event_id || null, operation: event.operation, at: event.at});
  return data;
}

module.exports = {applyEvent};
