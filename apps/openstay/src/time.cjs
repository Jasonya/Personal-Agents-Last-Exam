'use strict';
// Time in several zones without the host's clock or zone. Each city has its own IANA zone; dates are counted in one
// declared zone, America/Los_Angeles. Every instant comes from Core's virtual_now or from the seed.
const ZONE = 'America/Los_Angeles';
const formats = new Map();
function format(zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'longOffset'}));
  }
  return formats.get(zone);
}
function parts(instant, zone = ZONE) {
  const out = {};
  for (const p of format(zone).formatToParts(new Date(instant))) if (p.type !== 'literal') out[p.type] = p.value;
  return out;
}
const pad = n => String(n).padStart(2, '0');
// The local calendar date of an instant in a zone, as YYYY-MM-DD.
function localDate(instant, zone = ZONE) {
  const p = parts(instant, zone);
  return `${p.year}-${p.month}-${p.day}`;
}
function localTime(instant, zone = ZONE) {
  const p = parts(instant, zone);
  return `${p.hour}:${p.minute}`;
}
// "+01:00" for the zone at an instant ("GMT" alone is UTC)
function offsetAt(instant, zone = ZONE) {
  const name = parts(instant, zone).timeZoneName;
  return name === 'GMT' ? '+00:00' : name.slice(3);
}
function addDays(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const weekday = ymd => new Date(ymd + 'T12:00:00Z').getUTCDay();
// The instant of a local date and time in a zone, written with that zone's offset at that moment.
function instantAt(ymd, hhmm, zone = ZONE) {
  let offset = offsetAt(`${ymd}T${hhmm}:00Z`, zone);
  for (let i = 0; i < 2; i++) offset = offsetAt(`${ymd}T${hhmm}:00${offset}`, zone);
  return `${ymd}T${hhmm}:00${offset}`;
}
// An instant some minutes later, written in the zone it was given in.
function addMinutes(instant, minutes, zone = ZONE) {
  const t = Date.parse(instant) + minutes * 60000, p = parts(t, zone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offsetAt(t, zone)}`;
}
const before = (a, b) => Date.parse(a) < Date.parse(b);
const monthOf = ymd => ymd.slice(0, 7);
function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number), k = y * 12 + (m - 1) + n;
  return `${Math.floor(k / 12)}-${pad(k % 12 + 1)}`;
}
const daysInMonth = ym => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
module.exports = {ZONE, localDate, localTime, offsetAt, addDays, daysBetween, weekday, instantAt, addMinutes, before,
  monthOf, addMonths, daysInMonth, pad};
