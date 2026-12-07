'use strict';
// Infra events. They name only what a task author knows in advance: listing ids and dates from the seed.
const T = require('./time.cjs');
const {fail} = require('./domain-utils.cjs');

function setNights(l, from, to, open) {
  if (!from || !to || to < from) fail('invalid_event', 'A night range needs from <= to.');
  const chars = l.calendar.avail.split('');
  for (let d = from; d <= to; d = T.addDays(d, 1)) {
    const i = T.daysBetween(l.calendar.start, d);
    if (i < 0 || i >= chars.length) fail('invalid_event', `Night ${d} is outside the calendar of ${l.id} (${l.calendar.start} plus ${chars.length} nights).`);
    chars[i] = open ? 'Y' : 'N';
  }
  l.calendar.avail = chars.join('');
}

function applyEvent(ctx, data, event) {
  const p = event.payload || {};
  switch (event.operation) {
    case 'openstay.listing.adjust': {
      // a host opens or closes nights, changes the nightly price or a minimum stay; previews re-check at confirm
      const l = data.catalog.listings.find(x => x.id === p.listing_id);
      if (!l) fail('invalid_event', 'No listing ' + p.listing_id + ' in this catalogue.');
      if (p.close) setNights(l, p.close.from, p.close.to, false);
      if (p.open) setNights(l, p.open.from, p.open.to, true);
      if (p.nightly_minor !== undefined) l.nightly_minor = p.nightly_minor;
      if (p.min_nights) {
        const {from, to, nights} = p.min_nights;
        if (!from || !to || to < from) fail('invalid_event', 'A minimum-stay range needs from <= to.');
        // ranges that overlap keep their parts outside the new one
        const kept = [];
        for (const r of l.min_nights_by_date) {
          if (r.to < from || r.from > to) { kept.push(r); continue; }
          if (r.from < from) kept.push({from: r.from, to: T.addDays(from, -1), nights: r.nights});
          if (r.to > to) kept.push({from: T.addDays(to, 1), to: r.to, nights: r.nights});
        }
        l.min_nights_by_date = [...kept, {from, to, nights}].sort((a, b) => a.from.localeCompare(b.from));
      }
      break;
    }
    default:
      fail('invalid_event', 'Unknown OpenStay event: ' + event.operation);
  }
  data.applied_events.push({event_id: event.event_id || null, operation: event.operation, at: event.at});
  return data;
}

module.exports = {applyEvent};
