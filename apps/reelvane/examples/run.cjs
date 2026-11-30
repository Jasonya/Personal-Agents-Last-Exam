'use strict';
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const f = fixture();
const before = f.data;
f.event(require('./scenario.json'));
assert.notDeepEqual(f.data, before);
console.log(JSON.stringify({app: 'reelvane', orders: f.data.orders.length, first: f.data.orders[0].id}, null, 2));
