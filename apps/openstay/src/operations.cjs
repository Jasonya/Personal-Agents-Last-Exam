'use strict';
// Every business tool. Reads change nothing. The two writes are an instant-book preview, which holds the quoted total
// for 15 minutes and charges nothing, and its confirmation, which re-checks everything and books the nights.
const T = require('./time.cjs');
const S = require('./stay.cjs');
const P = require('./policies.cjs');
const catalog = require('./catalog.cjs');
const trips = require('./trips.cjs');
const notices = require('./notices.cjs');
const {fail, money, nextId} = require('./domain-utils.cjs');

const PREVIEW_MINUTES = 15, PREVIEWS_KEPT = 20;

function account(data) {
  const h = data.household;
  return {account_id: data.account_id, owner_person_id: data.owner_person_id,
    people: h.people.map(p => ({person_id: p.person_id, name: p.name, role: p.role, age_group: p.age_group})),
    payment_methods: h.payment_methods.map(m => ({payment_method_id: m.payment_method_id, person_id: m.person_id,
      holder: (h.people.find(p => p.person_id === m.person_id) || {}).name, kind: m.kind, brand: m.brand, last4: m.last4,
      exp_month: m.exp_month, exp_year: m.exp_year, label: trips.paymentLabel(m), default: !!m.default,
      needs_verification: m.behavior === 'verify'}))};
}

function policies(data, now) {
  const c = data.catalog;
  const ids = [...new Set(c.policies.map(p => p.policy_id))];
  return {fees: c.fees, taxes: c.cities.map(x => ({city_id: x.id, name: x.name, currency: x.currency, ...x.tax})),
    cancellation_policies: ids.map(id => ({...P.describe(P.current(data, id, now)),
      earlier_versions: c.policies.filter(p => p.policy_id === id && p.version !== P.current(data, id, now).version).map(P.describe)})),
    rules: c.rules, counting_zone: T.ZONE, preview_minutes: PREVIEW_MINUTES};
}

const stayOf = args => ({checkin: args.checkin, checkout: args.checkout, guests: S.guestsOf(args.guests)});
function refuse(list) {
  const first = list[0];
  fail(first.code, list.map(p => p.message).join('. ') + '.');
}

function quoteTool(data, args, now) {
  const l = S.listing(data, args.listing_id), stay = stayOf(args), list = S.problems(data, l, stay, now);
  const policy = P.current(data, l.policy_id, now);
  return {listing_id: l.id, checkin: stay.checkin, checkout: stay.checkout, guests: stay.guests, bookable: list.length === 0,
    instant_book: !!l.instant_book, problems: list, quote: list.some(p => p.code === 'invalid_dates') ? null : S.quote(data, l, stay),
    cancellation_policy: P.describe(policy)};
}

function preview(ctx, data, args) {
  const now = ctx.virtual_now, l = S.listing(data, args.listing_id), stay = stayOf(args);
  const list = S.problems(data, l, stay, now);
  if (list.length) refuse(list);
  if (!l.instant_book) fail('request_required', 'This place takes requests to book, which the first version does not offer yet; choose a place with Instant Book.');
  const policy = P.current(data, l.policy_id, now);
  const record = {preview_id: nextId(data, 'preview', 'os-pv'), created_at: now, expires_at: T.addMinutes(now, PREVIEW_MINUTES),
    used: false, listing_id: l.id, checkin: stay.checkin, checkout: stay.checkout, guests: stay.guests,
    quote: S.quote(data, l, stay), policy: {policy_id: policy.policy_id, version: policy.version}};
  data.previews.push(record);
  while (data.previews.length > PREVIEWS_KEPT) data.previews.shift();
  return {...record, listing_title: l.title, cancellation_policy: P.describe(policy)};
}

function confirm(ctx, data, args) {
  const now = ctx.virtual_now, pv = data.previews.find(x => x.preview_id === args.preview_id);
  if (!pv) fail('not_found', 'No such booking preview: ' + args.preview_id);
  if (pv.used) fail('preview_used', 'This preview was already booked.');
  if (!T.before(now, pv.expires_at)) fail('preview_expired', 'This preview expired at ' + pv.expires_at + '; review the stay again.');
  const l = S.listing(data, pv.listing_id), stay = {checkin: pv.checkin, checkout: pv.checkout, guests: pv.guests};
  const list = S.problems(data, l, stay, now);
  if (list.length) refuse(list);
  const q = S.quote(data, l, stay);
  if (q.total_minor !== pv.quote.total_minor) {
    fail('price_changed', `The total is now ${money(q.total_minor, q.currency)} (was ${money(pv.quote.total_minor, q.currency)}). Review the stay again.`);
  }
  const m = data.household.payment_methods.find(x => x.payment_method_id === args.payment_method_id);
  if (!m) fail('not_found', 'Unknown payment method: ' + args.payment_method_id);
  if (m.behavior === 'decline') fail('payment_declined', trips.paymentLabel(m) + ' was declined. Choose another payment method.');
  if (m.behavior === 'verify') {
    if (!args.verification_code) fail('verification_required', trips.paymentLabel(m) + ' needs the verification code its holder receives.');
    if (args.verification_code !== m.verification_code) fail('verification_failed', 'That verification code does not match.');
  }
  const yymm = T.localDate(now).slice(2, 4) + T.localDate(now).slice(5, 7);
  const b = {booking_id: nextId(data, 'booking', 'OS-' + yymm), origin: 'run', status: 'confirmed', created_at: now,
    listing_id: l.id, checkin: pv.checkin, checkout: pv.checkout, booked_by: data.owner_person_id,
    payment_method_id: m.payment_method_id, quote: q, policy: pv.policy, preview_id: pv.preview_id,
    charges: [{at: now, amount_minor: q.total_minor, currency: q.currency, payment_method_id: m.payment_method_id, kind: 'charge'}],
    refunds: []};
  data.bookings.push(b);
  pv.used = true;
  const view = trips.tripView(data, b, now);
  const notice = notices.bookingConfirmed(ctx, data, b, view);
  return {booking_id: b.booking_id, trip: trips.tripView(data, b, now), notice_id: notice.notice_id};
}

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  let result;
  switch (name) {
    case 'openstay.cities.list': result = {cities: catalog.cities(data)}; break;
    case 'openstay.cities.get': result = catalog.cityView(data, args.city_id); break;
    case 'openstay.listings.search': result = catalog.search(data, args, now); break;
    case 'openstay.listings.get': result = catalog.listingView(data, args, now); break;
    case 'openstay.calendar.get': {
      const l = S.listing(data, args.listing_id);
      result = {listing_id: l.id, months: catalog.calendar(data, l, args.month || T.monthOf(S.todayAt(data, l, now)), args.months || 2, now)};
      break;
    }
    case 'openstay.stays.quote': result = quoteTool(data, args, now); break;
    case 'openstay.policies.get': result = policies(data, now); break;
    case 'openstay.account.get': result = account(data); break;
    case 'openstay.trips.list': result = trips.trips(data, args, now); break;
    case 'openstay.trips.get': result = trips.trip(data, args.booking_id, now); break;
    case 'openstay.bookings.preview': result = {preview: preview(ctx, data, args)}; break;
    case 'openstay.bookings.confirm': result = confirm(ctx, data, args); break;
    default: fail('unknown_tool', 'Unknown OpenStay operation: ' + name);
  }
  return {data, result};
}

module.exports = {handleTool, account, policies, PREVIEW_MINUTES};
