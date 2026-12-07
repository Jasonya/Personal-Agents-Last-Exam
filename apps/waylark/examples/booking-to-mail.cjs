'use strict';
// A flight booked through Waylark's Agent MCP, its confirmation notice published through Messaging, and the message
// read back from Mail's own Agent: the receiver's record, not Waylark's receipt, is the evidence.
// Run from the repository root: node apps/waylark/examples/booking-to-mail.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-waylark-mail-')), clients = [], RUN = 'waylark-mail-example';
  const open = async (...args) => { const c = new Client(...args); clients.push(c); await c.initialize(); return c; };
  try {
    const registry = path.join(root, 'apps/waylark.registry.json');
    // Infra creates the run first, with the sandbox policy that allows the business writes
    const infra = await open('waylark', 'infra', RUN, dir, 'waylark-infra', {registry, initialProfile: 'sandbox'});
    const agent = await open('waylark', 'agent', RUN, dir, 'waylark-traveller', {registry});
    // the Agent's own steps: find the cheapest nonstop to Seattle for one, hold it and book it
    const found = await agent.call('waylark.flights.search', {origin: 'SFO', destination: 'SEA', date: '2027-02-11', passengers: {adults: 1}, max_stops: 0});
    assert.ok(found.total > 0, 'search finds a flight');
    const it = found.items[0], fam = it.offers.filter(o => o.available).sort((a, b) => a.total_minor - b.total_minor)[0];
    let v = (await agent.call('waylark.account.get')).version;
    const held = await agent.call('waylark.holds.create', {journeys: [{itinerary_id: it.itinerary_id, family_id: fam.family_id}],
      passengers: {adults: 1}, expected_version: v, request_id: 'hold-1'});
    assert.equal(held.status, 'committed');
    v = held.version;
    const traveller = {person_id: 'person-maya', first_name: 'Maya', last_name: 'Chen', birth_date: '1988-03-14', type: 'adult'};
    const booked = await agent.call('waylark.bookings.confirm', {hold_id: held.hold.hold_id, travellers: [traveller], payment_method_id: 'pm-maya-harbor',
      expected_version: v, request_id: 'book-1'});
    assert.equal(booked.status, 'committed');
    const retried = await agent.call('waylark.bookings.confirm', {hold_id: held.hold.hold_id, travellers: [traveller], payment_method_id: 'pm-maya-harbor',
      expected_version: v, request_id: 'book-1'});
    assert.equal(retried.duplicate, true, 'a retried confirm returns the stored receipt');
    assert.equal(retried.booking_id, booked.booking_id);
    // the platform's steps: bring Mail's clock to Waylark's, then take the built notice from the App's state and publish it
    const snap = (await infra.call('env.snapshot')).snapshot, state = snap.data;
    const notice = state.notices.find(n => n.notice_id === booked.notice_id);
    assert.equal(notice.status, 'ready');
    const mailInfra = await open('mail', 'infra', RUN, dir, 'mail-clock', {registry: path.join(root, 'examples/registry.mail.json')});
    const mailSnap = await mailInfra.call('env.snapshot');
    const clock = await mailInfra.call('env.advance_time', {expected_version: mailSnap.version, virtual_now: snap.virtual_now, request_id: 'align-mail-clock'});
    assert.equal(clock.status, 'committed', JSON.stringify(clock));
    const router = await open(null, null, null, null, 'waylark-publisher', {commandArgs: [path.join(root, 'runtime/messaging/service.cjs'),
      '--config', path.join(__dirname, 'mail-config.json'), '--publisher', 'waylark', '--run', RUN, '--state-dir', dir]});
    const receipt = await router.call('router.publish', {request_id: notice.notice_id, message: notice.message});
    assert.equal(receipt.status, 'committed', JSON.stringify(receipt));
    assert.equal(Date.parse(receipt.applied_at), Date.parse(booked.trip.created_at), 'Mail applies the notice at the time of the booking');
    const again = await router.call('router.publish', {request_id: notice.notice_id + '-retry', message: notice.message});
    assert.equal(again.duplicate, true);
    assert.equal(again.event_id, receipt.event_id);
    // the receiver's own record, read by Mail's Agent
    const mail = await open('mail', 'agent', RUN, dir, 'mail-reader', {registry: path.join(root, 'examples/registry.mail.json')});
    const received = await mail.call('mail.get', {id: receipt.event_id});
    assert.equal(received.status, 'ok');
    assert.equal(received.message.subject, notice.message.data.content.title);
    assert.match(received.message.body, new RegExp(booked.booking_id));
    return {passed: true, booking_id: booked.booking_id, record_locator: booked.record_locator, itinerary_id: it.itinerary_id, family_id: fam.family_id,
      total_minor: booked.trip.quote.total_minor, notice_id: notice.notice_id, receipt,
      mail_message: {id: received.message.id, subject: received.message.subject, from: received.message.from,
        body_first_line: received.message.body.split('\n')[0]}, duplicate_publish: again};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {run};
if (require.main === module) {
  run().then(r => { console.log(JSON.stringify(r, null, 2)); console.log('PASS: flight booked through MCP, notice delivered to Mail and read back.'); })
    .catch(e => { console.error(e); process.exitCode = 1; });
}
