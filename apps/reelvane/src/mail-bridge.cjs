'use strict';
const {message} = require('./mail-adapter.cjs');

async function publishPending(agent, router, seen) {
  const listed = await agent.call('reelvane.notices.list', {});
  const published = [];
  for (const notice of listed.items || []) {
    if (seen.has(notice.id)) continue;
    const wire = message({
      accountId: 'reelvane-maya',
      personId: 'person-maya',
      orderId: notice.order_id,
      kind: notice.kind,
      title: notice.title,
      body: notice.body,
      time: notice.sent_at,
      eventId: notice.id,
    });
    const receipt = await router.call('router.publish', {request_id: notice.id, message: wire});
    seen.add(notice.id);
    published.push({id: notice.id, status: receipt.status, duplicate: Boolean(receipt.duplicate), event_id: receipt.event_id});
  }
  return published;
}

module.exports = {publishPending};
