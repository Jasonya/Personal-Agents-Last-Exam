'use strict';
// Dates are counted in one declared zone, America/Los_Angeles, from Core's virtual_now. Pure: no system clock.
const ZONE = 'America/Los_Angeles';
const fmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});

function parts(instant) {
  const out = {};
  for (const p of fmt.formatToParts(new Date(instant))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}
// The local calendar date of an instant, as YYYY-MM-DD.
function localDate(instant) {
  const p = parts(instant);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}
function localHour(instant) {
  return parts(instant).hour;
}
// Weekday of a YYYY-MM-DD date: 0 Sunday .. 6 Saturday.
function weekday(ymd) {
  return new Date(ymd + 'T12:00:00Z').getUTCDay();
}
function addDays(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function isBusinessDay(ymd) {
  const w = weekday(ymd);
  return w !== 0 && w !== 6;
}
// n business days after ymd (n = 0 gives ymd itself, moved forward to a business day).
function addBusinessDays(ymd, n) {
  let d = ymd;
  while (!isBusinessDay(d)) d = addDays(d, 1);
  for (let left = n; left > 0;) {
    d = addDays(d, 1);
    if (isBusinessDay(d)) left--;
  }
  return d;
}
// The offset of the zone at a local date, as "-08:00" or "-07:00" (US rules: second Sunday of March to first
// Sunday of November). Used to write instants for a local date and time without reading the host's zone.
function offsetFor(ymd) {
  const y = Number(ymd.slice(0, 4));
  const nthSunday = (month, n) => {
    let d = `${y}-${String(month).padStart(2, '0')}-01`;
    while (weekday(d) !== 0) d = addDays(d, 1);
    return addDays(d, 7 * (n - 1));
  };
  return ymd >= nthSunday(3, 2) && ymd < nthSunday(11, 1) ? '-07:00' : '-08:00';
}
function instantAt(ymd, hhmm) {
  return `${ymd}T${hhmm}:00${offsetFor(ymd)}`;
}
function addMinutes(instant, minutes) {
  const t = Date.parse(instant) + minutes * 60000;
  const ymd = localDate(t), p = parts(t);
  return `${ymd}T${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}:${String(p.second).padStart(2, '0')}${offsetFor(ymd)}`;
}
const before = (a, b) => Date.parse(a) < Date.parse(b);
module.exports = {ZONE, localDate, localHour, weekday, addDays, isBusinessDay, addBusinessDays, offsetFor, instantAt,
  addMinutes, before};
