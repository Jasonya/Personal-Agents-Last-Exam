'use strict';
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e; };
// Integer minor units only; half-up rounding wherever a percentage makes a fraction.
const roundHalfUp = (numerator, denominator) => Math.floor((numerator * 2 + denominator) / (denominator * 2));
const SYMBOL = {USD: '$', GBP: '£', EUR: '€'};
function money(minor, currency, digits = 2) {
  const sign = minor < 0 ? '-' : '', abs = Math.abs(minor), unit = 10 ** digits;
  const whole = String(Math.floor(abs / unit)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return sign + (SYMBOL[currency] || currency + ' ') + whole + (digits ? '.' + String(abs % unit).padStart(digits, '0') : '');
}
function references(ctx, data) {
  const people = new Set((ctx.binding.people || []).map(p => p.person_id));
  const account = (ctx.binding.accounts || []).some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
    a.owner_person_id === data.owner_person_id);
  if (!people.has(data.owner_person_id) || !account) fail('invalid_seed', 'Account and owner must exist in the supplied binding.');
  for (const p of data.household.people) if (!people.has(p.person_id)) fail('invalid_seed', 'Household person ' + p.person_id + ' is not in the binding.');
}
function nextId(data, kind, prefix, width = 5) {
  data.counters[kind] = (data.counters[kind] || 0) + 1;
  return `${prefix}-${String(data.counters[kind]).padStart(width, '0')}`;
}
// A stable 32-bit number from text, for choices that must not change between reads.
function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
module.exports = {fail, roundHalfUp, money, references, nextId, hash32, SYMBOL};
