'use strict';
// An order placed through Marketly's Agent MCP, its confirmation notice published through Messaging, and the message
// read back from Mail's own Agent: the receiver's record, not Marketly's receipt, is the evidence.
// Run from the repository root: node apps/marketly/examples/purchase-to-mail.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-marketly-mail-')), clients = [], RUN = 'marketly-mail-example';
  const open = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  try {
    const registry = path.join(root, 'apps/marketly.registry.json');
    // Infra creates the run first, with the sandbox policy that allows the business writes
    const infra = await open('marketly', 'infra', RUN, dir, 'marketly-infra', {registry, initialProfile: 'sandbox'});
    const agent = await open('marketly', 'agent', RUN, dir, 'marketly-shopper', {registry});
    // the Agent's own steps: find a drill, add the cheapest new offer, review and place the order
    const found = await agent.call('marketly.catalog.search', {query: 'drill', in_stock_only: true});
    assert.ok(found.total > 0, 'search finds a drill');
    const product = await agent.call('marketly.products.get', {product_id: found.items[0].product_id});
    const offer = product.offers.find(o => o.in_stock && o.condition === 'new');
    let v = (await agent.call('marketly.cart.get')).version;
    for (const line of (await agent.call('marketly.cart.get')).lines) {
      v = (await agent.call('marketly.cart.remove', {offer_id: line.offer_id, expected_version: v, request_id: 'clear-' + line.offer_id})).version;
    }
    v = (await agent.call('marketly.cart.add', {offer_id: offer.offer_id, quantity: 1, expected_version: v, request_id: 'add-1'})).version;
    const preview = await agent.call('marketly.checkout.preview', {address_id: 'addr-home', payment_method_id: 'pm-maya-crestline',
      shipping_option: 'standard', expected_version: v, request_id: 'review-1'});
    assert.equal(preview.status, 'committed');
    const placed = await agent.call('marketly.checkout.confirm', {preview_id: preview.preview.preview_id,
      expected_version: preview.version, request_id: 'place-1'});
    assert.equal(placed.status, 'committed');
    const retried = await agent.call('marketly.checkout.confirm', {preview_id: preview.preview.preview_id,
      expected_version: preview.version, request_id: 'place-1'});
    assert.equal(retried.duplicate, true, 'a retried confirm returns the stored receipt');
    assert.equal(retried.order_id, placed.order_id);
    // the platform's steps: bring Mail's clock to Marketly's, then take the built notice from the App's state and publish it
    const snap = (await infra.call('env.snapshot')).snapshot, state = snap.data;
    const notice = state.notices.find(n => n.notice_id === placed.notice_id);
    assert.equal(notice.status, 'ready');
    const mailInfra = await open('mail', 'infra', RUN, dir, 'mail-clock', {registry: path.join(root, 'examples/registry.mail.json')});
    const mailSnap = await mailInfra.call('env.snapshot');
    const clock = await mailInfra.call('env.advance_time', {expected_version: mailSnap.version, virtual_now: snap.virtual_now, request_id: 'align-mail-clock'});
    assert.equal(clock.status, 'committed', JSON.stringify(clock));
    const router = await open(null, null, null, null, 'marketly-publisher', {commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', path.join(__dirname, 'mail-config.json'), '--publisher', 'marketly', '--run', RUN, '--state-dir', dir]});
    const receipt = await router.call('router.publish', {request_id: notice.notice_id, message: notice.message});
    assert.equal(receipt.status, 'committed', JSON.stringify(receipt));
    assert.equal(Date.parse(receipt.applied_at), Date.parse(placed.order.placed_at), 'Mail applies the notice at the time of the order');
    const again = await router.call('router.publish', {request_id: notice.notice_id + '-retry', message: notice.message});
    assert.equal(again.duplicate, true);
    assert.equal(again.event_id, receipt.event_id);
    // the receiver's own record, read by Mail's Agent
    const mail = await open('mail', 'agent', RUN, dir, 'mail-reader', {registry: path.join(root, 'examples/registry.mail.json')});
    const received = await mail.call('mail.get', {id: receipt.event_id});
    assert.equal(received.status, 'ok');
    assert.equal(received.message.subject, notice.message.data.content.title);
    assert.match(received.message.body, new RegExp(placed.order_id));
    return {passed: true, order_id: placed.order_id, total_cents: placed.order.totals.total_cents, notice_id: notice.notice_id,
      receipt, mail_message: {id: received.message.id, subject: received.message.subject, from: received.message.from,
        body_first_line: received.message.body.split('\n')[0]}, duplicate_publish: again};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {run};
if (require.main === module) {
  run().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: order placed through MCP, notice delivered to Mail and read back.'); })
    .catch(e => { console.error(e); process.exitCode = 1; });
}
