'use strict';
// After a purchase, call Calendar, Contacts, and Files the way an agent would.
const crypto = require('node:crypto');
const path = require('node:path');
const assert = require('node:assert/strict');
const {Client} = require('../../../runtime/client.cjs');
const {prepare} = require('../../../runtime/prepare.cjs');
const catalogue = require('../src/catalogue.cjs');
const plugin = require('../plugin.cjs');

function purchase() {
  const ctx = {
    app_id: 'reelvane', role: 'agent', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')), log() {},
  };
  let data = structuredClone(require('../fixtures/minimal.json'));
  const now = new Date(ctx.virtual_now);
  const day = catalogue.addDays(catalogue.startOfDay(now), 1);
  const theatre = catalogue.theatres.find((item) => item.auditoriums.some((room) => room.format === 'standard'));
  const show = catalogue.rawShowtimes(theatre, day, now).find((row) => row.format === 'standard');
  const seats = catalogue.seatRows(theatre.auditoriums.find((room) => room.id === show.auditorium_id).layout);
  const wheelchair = seats.flatMap((row) => row.seats).find((seat) => seat.kind === 'wheelchair');
  const companion = seats.flatMap((row) => row.seats).find((seat) => seat.kind === 'companion' && seat.pair === wheelchair.id);
  const held = plugin.handleTool(ctx, data, 'reelvane.holds.create', {
    showtime_id: show.id, seats: [wheelchair.id, companion.id], companion_person_id: 'person-alex',
    tickets: [{seat: wheelchair.id, type: 'senior'}, {seat: companion.id, type: 'adult'}],
  });
  data = held.data;
  const bought = plugin.handleTool(ctx, data, 'reelvane.checkout.confirm', {
    hold_id: held.result.id, guest_name: 'Maya Chen', card: '4242424242424242',
  });
  return {order: bought.result, show, companion: 'person-alex'};
}

async function call(client, name, args, version) {
  const result = await client.call(name, {...args, expected_version: version, request_id: name + '-' + version.revision});
  return result;
}

async function run() {
  const bought = purchase();
  const root = path.resolve(__dirname, '../../..');
  const prepared = prepare(path.join(root, 'examples/apps/calendar'), [path.join(root, 'apps/contacts'), path.join(root, 'apps/files')]);
  const dir = path.join(prepared.root, 'state');
  const clients = [];
  try {
    const calendar = new Client('calendar', 'agent', 'dependents', dir, 'calendar', {registry: prepared.registry});
    const contacts = new Client('contacts', 'agent', 'dependents', dir, 'contacts', {registry: prepared.registry});
    const files = new Client('files', 'agent', 'dependents', dir, 'files', {registry: prepared.registry});
    clients.push(calendar, contacts, files);
    for (const id of ['calendar', 'contacts', 'files']) {
      const infra = new Client(id, 'infra', 'dependents', dir, id + '-infra', {registry: prepared.registry, initialProfile: 'sandbox'});
      await infra.initialize();
      await infra.close();
    }
    for (const client of [calendar, contacts, files]) await client.initialize();
    const person = await contacts.call('contacts.get', {id: 'contact-alex'});
    assert.equal(person.status, 'ok');
    assert.equal(bought.companion, 'person-alex');
    const start = bought.show.starts_at;
    const end = new Date(Date.parse(start) + 2 * 60 * 60 * 1000).toISOString();
    const free = await calendar.call('calendar.freebusy', {start, end});
    assert.equal(free.status, 'ok');
    const created = await call(calendar, 'calendar.create', {
      title: 'Reelvane ' + bought.order.id,
      start, end, timezone: 'America/Los_Angeles', location: bought.show.theatre_id,
    }, {epoch: 1, revision: 0});
    assert.equal(created.status, 'committed');
    const event = await calendar.call('calendar.get', {id: created.id});
    assert.equal(event.status, 'ok');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const put = await call(files, 'files.put', {
      file: {
        filename: bought.order.id + '.png', mime_type: 'image/png', base64: png.toString('base64'),
        sha256: crypto.createHash('sha256').update(png).digest('hex'),
        media: {image: {width: 1, height: 1, animated: false}},
      },
    }, {epoch: 1, revision: 0});
    if (put.status !== 'committed') console.error(JSON.stringify(put));
    assert.equal(put.status, 'committed');
    const read = await files.call('files.read', {id: put.id});
    assert.equal(read.status, 'ok');
    assert.equal(read.file.sha256, crypto.createHash('sha256').update(png).digest('hex'));
    return {passed: true, order: bought.order.id, calendar: created.id, contact: person.item ? person.item.id : 'contact-alex', file: put.id};
  } finally {
    await Promise.allSettled(clients.map((client) => client.close()));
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
