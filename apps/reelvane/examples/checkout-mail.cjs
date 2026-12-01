'use strict';
// A real checkout through the Web Host, then the Mail bridge, then mail.get.
const path = require('node:path');
const assert = require('node:assert/strict');
const {Client} = require('../../../runtime/client.cjs');
const {prepare} = require('../../../runtime/prepare.cjs');
const {start} = require('../../../runtime/web/server.cjs');
const catalogue = require('../src/catalogue.cjs');
const {publishPending, alignMailClock} = require('../src/mail-bridge.cjs');

async function run() {
  const appDir = path.resolve(__dirname, '..');
  const root = path.resolve(appDir, '../..');
  const prepared = prepare(appDir, [path.join(root, 'examples/apps/mail')]);
  const stateDir = path.join(prepared.root, 'state');
  let host;
  let router;
  let mail;
  try {
    host = await start({app: 'reelvane', registry: prepared.registry, run: 'reelvane-mail', stateDir, port: 0});
    await alignMailClock(stateDir, 'reelvane-mail', '2026-12-31T20:00:00-08:00');
    router = new Client(null, null, null, null, 'reelvane-router', {
      commandArgs: [path.join(root, 'runtime/messaging/service.cjs'), '--config', path.join(appDir, 'examples/mail-router.json'), '--publisher', 'reelvane', '--run', 'reelvane-mail', '--state-dir', stateDir],
    });
    await router.initialize();
    mail = new Client('mail', 'agent', 'reelvane-mail', stateDir, 'mail-reader', {registry: path.join(root, 'examples/registry.mail.json')});
    await mail.initialize();
    let version = {epoch: 1, revision: 0};
    const call = async (name, args, write) => {
      const result = await host.client.call(name, write ? {...args, expected_version: version, request_id: name + '-' + version.revision} : args);
      if (result.version) version = result.version;
      if (result.status !== 'ok' && result.status !== 'committed') throw new Error(result.message || result.code || result.status);
      return result;
    };
    const now = new Date((await call('reelvane.summary', {})).clock);
    const day = catalogue.addDays(catalogue.startOfDay(now), 1);
    const theatre = catalogue.theatres.find((item) => item.discountMatinees !== true && item.auditoriums.some((room) => room.format === 'standard'));
    const show = catalogue.rawShowtimes(theatre, day, now).find((row) => row.format === 'standard');
    const map = await call('reelvane.seats.get', {showtime_id: show.id});
    const seat = map.rows.flatMap((row) => row.seats).find((item) => !item.taken);
    const hold = await call('reelvane.holds.create', {showtime_id: show.id, seats: [seat.id]}, true);
    await call('reelvane.checkout.preview', {hold_id: hold.id}, true);
    const order = await call('reelvane.checkout.confirm', {hold_id: hold.id, guest_name: 'Maya Chen', card: '4242424242424242'}, true);
    const published = await publishPending(host.client, router, new Set());
    assert.ok(published.length >= 1);
    const received = await mail.call('mail.get', {id: published[0].event_id});
    assert.equal(received.status, 'ok');
    assert.match(received.message.body, new RegExp(order.id));
    assert.equal(received.message.received_at, '2026-12-31T20:00:00-08:00');
    return {passed: true, order: order.id, mail: received.message.body};
  } finally {
    await Promise.allSettled([router && router.close(), mail && mail.close(), host && host.close()]);
    prepared.cleanup();
  }
}

module.exports = {run};
if (require.main === module) {
  run().then((report) => console.log(JSON.stringify(report))).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
