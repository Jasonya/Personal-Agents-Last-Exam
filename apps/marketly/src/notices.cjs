'use strict';
// The App builds each Mail notice as Mail's own wire message (CloudEvents 1.0, urn:pale:email-payload:1) and keeps it
// with the order. Delivery is the platform's: a runner publishes it through Messaging and Mail commits its own record.
// Nothing here claims a delivery; `status: "ready"` means built and not yet published by anyone.
const {money, nextId} = require('./domain-utils.cjs');

function orderConfirmed(ctx, data, order, view) {
  const id = nextId(data, 'notice', 'mk-n');
  const lines = view.lines.map(l => `- ${l.quantity} x ${l.title} (${l.seller_name}, ${l.condition}): ${money(l.line_cents)}`);
  const t = view.totals;
  const text = [
    `Thank you for your order ${order.order_id}.`,
    '',
    ...lines,
    '',
    `Items: ${money(t.items_cents)}`,
    t.discount_cents ? `Coupon ${order.coupon.code}: -${money(t.discount_cents)}` : null,
    `Delivery (${view.shipping_name}): ${t.shipping_cents ? money(t.shipping_cents) : 'FREE'}`,
    `Estimated tax: ${money(t.tax_cents)}`,
    `Order total: ${money(t.total_cents)}`,
    '',
    `Arriving ${view.promise.earliest === view.promise.latest ? view.promise.latest : view.promise.earliest + ' to ' + view.promise.latest}.`,
    `Deliver to: ${view.address_label}. Paid with ${view.payment_label}.`,
    `Order details: /orders/${order.order_id}`
  ].filter(x => x !== null).join('\n');
  const message = {
    specversion: '1.0',
    id: `marketly-${data.account_id}-${order.order_id}-confirmed`,
    source: `urn:pale:app:marketly:account:${data.account_id}`,
    type: 'org.pale.mail.notification.v1',
    time: order.placed_at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: order.person_id},
      source_object: {app_id: 'marketly', account_id: data.account_id, object_type: 'order', object_id: order.order_id},
      content: {title: `Your Marketly order ${order.order_id} is confirmed`, body: {format: 'text/plain', text}, asset_ids: []},
      subscription_ref: `${data.account_id}-order-updates`,
      extensions: []
    }
  };
  const notice = {notice_id: id, kind: 'order_confirmed', order_id: order.order_id, person_id: order.person_id,
    created_at: ctx.virtual_now, status: 'ready', message};
  data.notices.push(notice);
  return notice;
}

module.exports = {orderConfirmed};
