'use strict';
// Full v8 catalogue. Showtimes use the same generator as the cinema site:
// one theatre and one date, across a 30-day window. Rows are not stored.
const fs = require('node:fs');
const path = require('node:path');
const dataDir = path.join(__dirname, '..', 'data');
const read = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
const movies = read('movies.json');
const theatres = read('theatres.json');
const trailers = read('trailers.json');
const food = read('food.json');
const slots = read('slots.json');
const WINDOW_DAYS = 30;
const LEAD_MS = 25 * 60 * 1000;
const movieById = new Map(movies.map((movie) => [movie.id, movie]));
const theatreById = new Map();
for (const theatre of theatres) {
  theatreById.set(theatre.id, theatre);
  theatreById.set(theatre.slug, theatre);
}
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
function diffDays(from, to) {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86400000);
}
function parseYmd(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}
function formatYmd(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}
function compactYmd(date) {
  return formatYmd(date).replaceAll('-', '');
}
function moviePlaysOn(movie, day, offset) {
  if (movie.skipDayOffsets && movie.skipDayOffsets.includes(offset)) return false;
  if (startOfDay(day).getTime() < startOfDay(parseYmd(movie.releaseDate)).getTime()) return false;
  if (movie.status === 'event' && offset % 2 !== 0) return false;
  return true;
}
function buildShows(theatre, movie, day, offset) {
  if (!moviePlaysOn(movie, day, offset)) return [];
  const compatible = theatre.auditoriums.filter((auditorium) => movie.formats.includes(auditorium.format));
  if (!compatible.length) return [];
  const ymd = compactYmd(day);
  const shows = [];
  compatible.forEach((auditorium, index) => {
    if (index > 0 && (movie.id.charCodeAt(0) + index + offset) % 3 === 0) return;
    const times = (slots[auditorium.format] || slots.standard || []).slice(0, 2);
    for (const slot of times) {
      const [hourText, minuteText] = slot.split(':');
      const hour = Number(hourText);
      const minute = Number(minuteText);
      const starts = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
      shows.push({
        id: theatre.id + '~' + movie.id + '~' + auditorium.id + '~' + ymd + '~' + hourText + minuteText,
        movie_id: movie.id,
        theatre_id: theatre.id,
        auditorium_id: auditorium.id,
        format: auditorium.format,
        starts_at: starts.toISOString(),
        discount: hour < 16 && theatre.discountMatinees === true,
      });
    }
  });
  return shows;
}
function rawShowtimes(theatre, day, now) {
  const offset = diffDays(startOfDay(now), startOfDay(day));
  return movies.flatMap((movie) => buildShows(theatre, movie, day, offset))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.movie_id.localeCompare(b.movie_id));
}
function dateWindow(now) {
  const start = startOfDay(now);
  return Array.from({length: WINDOW_DAYS}, (_, index) => addDays(start, index));
}
function countShowtimes(now) {
  let total = 0;
  const perDay = [];
  for (const day of dateWindow(now)) {
    let dayTotal = 0;
    for (const theatre of theatres) dayTotal += rawShowtimes(theatre, day, now).length;
    perDay.push({date: formatYmd(day), showtimes: dayTotal});
    total += dayTotal;
  }
  return {total, per_day: perDay, window_days: WINDOW_DAYS, now: now.toISOString()};
}
function posterCount() {
  const root = path.join(__dirname, '..', 'media', 'posters');
  let files = 0;
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir, {withFileTypes: true})) {
      if (name.isDirectory()) walk(path.join(dir, name.name));
      else files += 1;
    }
  };
  walk(root);
  return files;
}
function trailerKey(movie) {
  return movie.slug + '-' + movie.id;
}
function movieCard(movie) {
  const trailer = trailers[trailerKey(movie)] || null;
  return {
    id: movie.id,
    slug: movie.slug,
    title: movie.title,
    status: movie.status,
    rating: movie.rating,
    runtime_minutes: movie.runtimeMinutes,
    release_date: movie.releaseDate,
    poster: movie.poster || '',
    trailer_id: trailer ? trailer.youtubeId : '',
    trailer_title: trailer ? trailer.videoTitle : '',
  };
}
function movieDetail(movie) {
  return {
    ...movieCard(movie),
    genres: movie.genres || [],
    synopsis: movie.synopsis || '',
    director: movie.director || '',
    cast: (movie.cast || []).map((person) => person.name),
    formats: movie.formats || [],
  };
}
const seatPlans = {
  large: [['A', 8, 13], ['B', 7, 14], ['C', 6, 15], ['D', 5, 16], ['E', 4, 17], ['F', 3, 18], ['G', 3, 18], ['H', 2, 19], ['J', 2, 19], ['K', 1, 20]],
  medium: [['A', 6, 11], ['B', 5, 12], ['C', 4, 13], ['D', 3, 14], ['E', 2, 15], ['F', 2, 15], ['G', 1, 16]],
  small: [['A', 5, 10], ['B', 4, 11], ['C', 3, 12], ['D', 2, 13], ['E', 1, 14]],
  grand: [['A', 10, 20], ['B', 8, 22], ['C', 6, 24], ['D', 4, 26], ['E', 2, 28]],
  intimate: [['A', 2, 6], ['B', 1, 7], ['C', 1, 7]],
  stadium: [['A', 8, 16], ['B', 6, 18], ['C', 4, 20], ['D', 2, 22], ['E', 1, 24]],
};
function seatRows(layout) {
  const rows = seatPlans[layout] || seatPlans.medium;
  const pairRow = Math.min(2, rows.length - 1);
  return rows.map(([label, start, end], rowIndex) => {
    const ids = Array.from({length: end - start + 1}, (_, index) => label + (start + index));
    const mid = Math.floor(ids.length / 2);
    return {
      label,
      seats: ids.map((id, index) => {
        if (rowIndex === pairRow && index === mid) return {id, kind: 'wheelchair', pair: ids[mid + 1] || ''};
        if (rowIndex === pairRow && index === mid + 1) return {id, kind: 'companion', pair: ids[mid]};
        return {id, kind: 'recliner', pair: ''};
      }),
    };
  });
}
function seatsFor(layout) {
  return seatRows(layout).map((row) => ({label: row.label, seats: row.seats.map((seat) => seat.id)}));
}
function page(items, offset, limit) {
  const start = Math.max(0, offset || 0);
  const size = Math.min(40, Math.max(1, limit || 20));
  return {total: items.length, offset: start, items: items.slice(start, start + size)};
}
module.exports = {
  movies, theatres, food, WINDOW_DAYS,
  posterCount, countShowtimes, rawShowtimes, seatsFor, seatRows, page, movieCard, movieDetail,
  movieById, theatreById, formatYmd, parseYmd, startOfDay, dateWindow,
};
