'use strict';
// The App builds each Mail notice as Mail's own wire message (CloudEvents 1.0, urn:pale:email-payload:1) and keeps it
// with the booking. Delivery is the platform's: a runner publishes it through Messaging and Mail commits its own
// record. `status: "ready"` means built and not yet published by anyone.
const {money, nextId} = require('./domain-utils.cjs');
const {fmtDay} = require('./stay.cjs');

function bookingConfirmed(ctx, data, b, view) {
  const id = nextId(data, 'notice', 'os-n');
  const q = b.quote, g = q.guests;
  const party = [`${g.adults} adult${g.adults === 1 ? '' : 's'}`, g.children ? `${g.children} child${g.children === 1 ? '' : 'ren'}` : null,
    g.infants ? `${g.infants} infant${g.infants === 1 ? '' : 's'}` : null, g.pets ? `${g.pets} pet${g.pets === 1 ? '' : 's'}` : null].filter(Boolean).join(', ');
  const text = [
    `Your booking ${b.booking_id} is confirmed.`,
    '',
    `${view.listing.title}`,
    `${view.listing.neighbourhood}, ${view.listing.city}. Hosted by ${view.listing.host}.`,
    `Check-in ${fmtDay(b.checkin)} from ${view.checkin_from}; check-out ${fmtDay(b.checkout)} by ${view.checkout_by} (local time).`,
    `Guests: ${party}.`,
    '',
    ...q.lines.map(l => `${l.label}: ${money(l.amount_minor, q.currency)}`),
    `${q.total_label}: ${money(q.total_minor, q.currency)}`,
    '',
    `Paid with ${view.payment_label}. Cancellation: ${view.policy.name} (version ${view.policy.version}). ${view.policy.summary}`,
    `Trip details: /trips/${b.booking_id}`
  ].join('\n');
  const message = {
    specversion: '1.0',
    id: `openstay-${data.account_id}-${b.booking_id}-confirmed`,
    source: `urn:pale:app:openstay:account:${data.account_id}`,
    type: 'org.pale.mail.notification.v1',
    time: b.created_at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: b.booked_by},
      source_object: {app_id: 'openstay', account_id: data.account_id, object_type: 'booking', object_id: b.booking_id},
      content: {title: `Your OpenStay booking ${b.booking_id} is confirmed`, body: {format: 'text/plain', text}, asset_ids: []},
      subscription_ref: `${data.account_id}-trip-updates`,
      extensions: []
    }
  };
  const notice = {notice_id: id, kind: 'booking_confirmed', booking_id: b.booking_id, person_id: b.booked_by,
    created_at: ctx.virtual_now, status: 'ready', message};
  data.notices.push(notice);
  return notice;
}

module.exports = {bookingConfirmed};
