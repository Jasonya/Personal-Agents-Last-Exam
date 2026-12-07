'use strict';
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
// Integer cents only; half-up rounding for the one place a fraction appears (percent discounts and tax).
const roundHalfUp = (numerator, denominator) => Math.floor((numerator * 2 + denominator) / (denominator * 2));
const money = cents => (cents < 0 ? '-$' : '$') + (Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function references(ctx, data) {
  const people = new Set((ctx.binding.people || []).map(p => p.person_id));
  const account = (ctx.binding.accounts || []).some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
    a.owner_person_id === data.owner_person_id);
  if (!people.has(data.owner_person_id) || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  for (const p of data.household.people) if (!people.has(p.person_id)) fail('invalid_seed', 'Household person ' + p.person_id + ' is not in the binding.');
}
function nextId(data, kind, prefix) {
  data.counters[kind] = (data.counters[kind] || 0) + 1;
  return `${prefix}-${String(data.counters[kind]).padStart(5, '0')}`;
}
module.exports = {fail, roundHalfUp, money, references, nextId};
