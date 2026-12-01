'use strict';
// Publishes one Reelvane purchase notice through the Mail 1.3.0 contract and reads it back from Mail.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {Client} = require('../../../runtime/client.cjs');
const {message} = require('../src/mail-adapter.cjs');

async function run() {
  const root = path.resolve(__dirname, '../../..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reelvane-mail-'));
  const clients = [];
  try {
    const router = new Client(null, null, null, null, 'reelvane-mail', {
      commandArgs: [path.join(root, 'runtime/messaging/service.cjs'), '--config', path.join(__dirname, 'mail-router.json'), '--publisher', 'reelvane', '--run', 'reelvane-mail', '--state-dir', dir],
    });
    clients.push(router);
    await router.initialize();
    const agent = new Client('mail', 'agent', 'reelvane-mail', dir, 'mail-reader', {registry: path.join(root, 'examples/registry.mail.json')});
    clients.push(agent);
    await agent.initialize();
    const notice = message({
      accountId: 'reelvane-maya',
      personId: 'person-maya',
      orderId: 'order-demo',
      kind: 'purchase',
      title: 'Order confirmed: order-demo',
      body: 'Order order-demo is confirmed.',
      time: '2026-12-31T20:00:00-08:00',
      eventId: 'reelvane-purchase-order-demo',
    });
    const receipt = await router.call('router.publish', {request_id: 'reelvane-purchase-order-demo', message: notice});
    assert.equal(receipt.status, 'committed');
    const received = await agent.call('mail.get', {id: receipt.event_id});
    assert.equal(received.status, 'ok');
    assert.equal(received.message.body, notice.data.content.body.text);
    const duplicate = await router.call('router.publish', {request_id: 'reelvane-purchase-retry', message: notice});
    assert.equal(duplicate.duplicate, true);
    return {passed: true, event_id: receipt.event_id, body: received.message.body};
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {run};
if (require.main === module) {
  run().then((report) => {
    console.log(JSON.stringify(report));
  }).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
