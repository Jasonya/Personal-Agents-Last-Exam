'use strict';
// The declared incoming event, applied to the default seed: a host closes three nights of one listing's calendar.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture({logging: false});
const event = require('./scenario.json');
const nights = () => f.call('openstay.calendar.get', {listing_id: event.payload.listing_id, month: '2027-02', months: 1})
  .months[0].days.filter(d => d.date >= event.payload.close.from && d.date <= event.payload.close.to).map(d => [d.date, d.available]);
const before = nights();
f.event(event);
const after = nights();
assert.ok(after.every(([, open]) => !open));
console.log(JSON.stringify({app: 'openstay', event, before, after}, null, 2));
