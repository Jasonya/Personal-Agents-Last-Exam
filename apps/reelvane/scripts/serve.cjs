'use strict';
// Starts the Web Host with Mail 1.3.0 beside Reelvane. The app registry cannot
// point outside apps/reelvane, so Mail is copied into a temporary registry.
const path = require('node:path');
const {prepare} = require('../../../runtime/prepare.cjs');
const {start} = require('../../../runtime/web/server.cjs');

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
}).then((host) => {
  console.log('Open ' + host.accessUrl);
  console.log('Mail 1.3.0 is loaded beside Reelvane. Run ' + host.run + '.');
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => host.close().then(() => {
      prepared.cleanup();
      process.exit(0);
    }));
  }
}).catch((error) => {
  prepared.cleanup();
  console.error(error);
  process.exitCode = 1;
});
