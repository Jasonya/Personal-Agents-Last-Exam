'use strict';
// Cancellation policies are chosen per listing and versioned. A booking keeps the version it was made under, so its
// refund follows that version even after the policy changes.
const T = require('./time.cjs');
const {fail, roundHalfUp} = require('./domain-utils.cjs');

// The version in force at an instant: the latest one whose effective date has passed
function current(data, policyId, at) {
  const day = T.localDate(at);
  const all = data.catalog.policies.filter(p => p.policy_id === policyId && p.effective_from <= day);
  if (!all.length) fail('not_found', 'No cancellation policy ' + policyId + ' in force on ' + day);
  return all.reduce((a, b) => (b.version > a.version ? b : a));
}
function version(data, policyId, v) {
  const p = data.catalog.policies.find(x => x.policy_id === policyId && x.version === v);
  if (!p) fail('not_found', `No version ${v} of the ${policyId} policy`);
  return p;
}
const describe = p => ({policy_id: p.policy_id, version: p.version, name: p.name, effective_from: p.effective_from,
  summary: p.summary, rules: p.rules});

// What a guest's cancellation refunds under a version, from the days left before check-in in the listing's city.
// A host's cancellation always refunds everything.
function refund(p, quote, daysBefore, byHost) {
  if (byHost) return {amount_minor: quote.total_minor, rule: 'Host cancelled: full refund'};
  const nightsPart = quote.lines.filter(l => l.code === 'nights' || l.code.endsWith('_discount')).reduce((a, l) => a + l.amount_minor, 0);
  for (const r of p.rules) {
    if (daysBefore >= r.min_days) {
      const amount = r.refund === 'total' ? quote.total_minor : r.refund === 'half_total' ? roundHalfUp(quote.total_minor, 2)
        : r.refund === 'half_nights' ? roundHalfUp(nightsPart, 2) : 0;
      return {amount_minor: amount, rule: r.text};
    }
  }
  return {amount_minor: 0, rule: 'No refund'};
}
const daysBefore = (checkin, at, zone) => T.daysBetween(T.localDate(at, zone), checkin);

module.exports = {current, version, describe, refund, daysBefore};
