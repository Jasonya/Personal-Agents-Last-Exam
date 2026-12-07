'use strict';
// The declared incoming event, applied to the default seed: the airline sells out the Basic fare on one flight.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture({logging: false});
const event = require('./scenario.json');
const seats = () => f.call('waylark.flights.get', {itinerary_id: `${event.payload.date}.${event.payload.flight_id}`})
  .itinerary.offers.map(o => [o.family_id, o.seats_left]);
const before = seats();
f.event(event);
const after = seats();
assert.equal(after.find(([id]) => id === event.payload.family_id)[1], 0);
console.log(JSON.stringify({app: 'waylark', event, before, after}, null, 2));
