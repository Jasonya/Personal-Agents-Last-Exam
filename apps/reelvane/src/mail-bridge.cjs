'use strict';
const path = require('node:path');
const {Client} = require('../../../runtime/client.cjs');
const {message} = require('./mail-adapter.cjs');

async function alignMailClock(stateDir, run, target) {
  const registry = path.resolve(__dirname, '../../../examples/registry.mail.json');
  const infra = new Client('mail', 'infra', run, stateDir, 'mail-clock', {registry});
  await infra.initialize();
  try {
    const snap = await infra.call('env.snapshot', {});
    const current = snap.snapshot.virtual_now;
    if (Date.parse(current) >= Date.parse(target)) return current;
    const moved = await infra.call('env.advance_time', {
      expected_version: snap.version,
      virtual_now: target,
      request_id: 'align-reelvane-clock',
    });
    return moved.virtual_now;
  } finally {
    await infra.close();
  }
}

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

module.exports = {publishPending, alignMailClock};
