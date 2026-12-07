'use strict';
// The App builds each Mail notice as Mail's own wire message (CloudEvents 1.0, urn:pale:email-payload:1) and keeps it
// with the booking. Delivery is the platform's: a runner publishes it through Messaging and Mail commits its own
// record. `status: "ready"` means built and not yet published by anyone.
const T = require('./time.cjs');
const {money, nextId} = require('./domain-utils.cjs');

const when = (instant, zone) => new Date(instant).toLocaleString('en-US', {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZone: zone});

function bookingConfirmed(ctx, data, b, view) {
  const id = nextId(data, 'notice', 'wl-n');
  const legs = view.journeys.flatMap(j => j.segments.map(s => `${s.flight_id} ${s.origin_city} (${s.origin}) ${when(s.depart_at, s.origin_zone)} to ${s.destination_city} (${s.destination}) ${when(s.arrive_at, s.destination_zone)}, local times`));
  const text = [
    `Your Waylark booking ${b.booking_id} is confirmed. Airline record locator ${b.record_locator}.`,
    '',
    ...legs,
    '',
    ...view.passengers.map(p => `${p.name} (${p.type}), e-ticket ${p.ticket_number}`),
    '',
    ...view.journeys.map(j => `${j.carrier} ${j.family.name} (fare rules version ${j.family.version}): ${j.family.checked_bags} checked bag(s); changes ${j.family.change.replace('_', ' ')}; refund ${j.family.refund}.`),
    ...b.quote.lines.map(l => `${l.label}: ${money(l.amount_minor, 'USD')}`),
    `Total: ${money(b.quote.total_minor, 'USD')}. Paid with ${view.payment_label}.`,
    `Waylark terms version ${view.terms.version}: ${view.terms.summary}`,
    `Trip details: /trips/${b.booking_id}`
  ].join('\n');
  const message = {specversion: '1.0', id: `waylark-${data.account_id}-${b.booking_id}-confirmed`,
    source: `urn:pale:app:waylark:account:${data.account_id}`, type: 'org.pale.mail.notification.v1', time: b.created_at,
    datacontenttype: 'application/json', dataschema: 'urn:pale:email-payload:1',
    data: {channel: 'channel.email', recipient: {kind: 'person_ref', id: b.booked_by},
      source_object: {app_id: 'waylark', account_id: data.account_id, object_type: 'booking', object_id: b.booking_id},
      content: {title: `Your Waylark booking ${b.booking_id} is confirmed`, body: {format: 'text/plain', text}, asset_ids: []},
      subscription_ref: `${data.account_id}-trip-updates`, extensions: []}};
  const notice = {notice_id: id, kind: 'booking_confirmed', booking_id: b.booking_id, person_id: b.booked_by,
    created_at: ctx.virtual_now, status: 'ready', message};
  data.notices.push(notice);
  void T;
  return notice;
}

module.exports = {bookingConfirmed};
