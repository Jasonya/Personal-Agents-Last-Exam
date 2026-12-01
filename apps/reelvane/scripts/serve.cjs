'use strict';
// Starts the Web Host with Mail 1.3.0 beside Reelvane. The app registry cannot
// point outside apps/reelvane, so Mail is copied into a temporary registry.
const path = require('node:path');
const {Client} = require('../../../runtime/client.cjs');
const {prepare} = require('../../../runtime/prepare.cjs');
const {start} = require('../../../runtime/web/server.cjs');
const {publishPending, alignMailClock} = require('../src/mail-bridge.cjs');

const appDir = path.resolve(__dirname, '..');
const mailDir = path.resolve(appDir, '../../examples/apps/mail');
const port = Number(process.argv.find((arg, index, list) => list[index - 1] === '--port') || 4317);
const prepared = prepare(appDir, [mailDir]);
start({
  app: 'reelvane',
  registry: prepared.registry,
  run: 'reelvane-mail',
  stateDir: path.join(prepared.root, 'state'),
  port,
}).then(async (host) => {
  console.log('Open ' + host.accessUrl);
  console.log('Mail 1.3.0 is loaded beside Reelvane. Run ' + host.run + '.');
  const seen = new Set();
  await alignMailClock(path.join(prepared.root, 'state'), 'reelvane-mail', '2026-12-31T20:00:00-08:00');
  const router = new Client(null, null, null, null, 'reelvane-router', {
    commandArgs: [path.resolve(appDir, '../../runtime/messaging/service.cjs'), '--config', path.join(appDir, 'examples/mail-router.json'), '--publisher', 'reelvane', '--run', 'reelvane-mail', '--state-dir', path.join(prepared.root, 'state')],
  });
  await router.initialize();
  const timer = setInterval(() => {
    publishPending(host.client, router, seen).catch((error) => console.error('mail bridge', error.message));
  }, 2000);
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      clearInterval(timer);
      router.close().catch(() => undefined);
      host.close().then(() => {
        prepared.cleanup();
        process.exit(0);
      });
    });
  }
}).catch((error) => {
  prepared.cleanup();
  console.error(error);
  process.exitCode = 1;
});
