'use strict';
// The declared incoming event, applied to the default seed: a seller's stock on one offer drops to one unit.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture({logging: false});
const event = require('./scenario.json');
const offer = id => f.data.catalog.offers.find(o => o.id === id);
const before = offer(event.payload.offer_id);
f.event(event);
const after = offer(event.payload.offer_id);
assert.notDeepEqual(after, before);
console.log(JSON.stringify({app: 'marketly', event, before, after}, null, 2));
