import { brand } from "../brand.ts";
import { appNow, dateWindow, diffDays, formatYmd, laInstant, parseYmd, startOfDay } from "../lib/utils.ts";
import { getMovie, movies } from "./movies.ts";
import { TIME_SLOTS } from "./offerings.ts";
import { getTheatre, theatres } from "./theatres.ts";
import type { Movie, Showtime, Theatre } from "./types.ts";

/**
 * Deterministic showtime generator.
 * Id format: theatreId~movieId~auditoriumId~YYYYMMDD~HHmm
 * Phase 2 can append real rows to `explicitShowtimes` without touching the UI.
 * Explicit rows win when the id collides with a generated one.
 */
export const explicitShowtimes: Showtime[] = [];

function moviePlaysOn(movie: Movie, day: Date, offset: number): boolean {
  if (movie.skipDayOffsets?.includes(offset)) return false;
  if (startOfDay(day).getTime() < startOfDay(parseYmd(movie.releaseDate)).getTime()) return false;
  if (movie.status === "event" && offset % 2 !== 0) return false;
  return true;
}

function buildShows(theatre: Theatre, movie: Movie, day: Date, offset: number): Showtime[] {
  if (!moviePlaysOn(movie, day, offset)) return [];
  const compatible = theatre.auditoriums.filter((auditorium) => movie.formats.includes(auditorium.format));
  if (compatible.length === 0) return [];
  const ymd = compactYmd(day);
  const shows: Showtime[] = [];
  compatible.forEach((auditorium, index) => {
    if (index > 0 && (movie.id.charCodeAt(0) + index + offset) % 3 === 0) return;
    const slots = TIME_SLOTS[auditorium.format].slice(0, 2);
    for (const slot of slots) {
      const [hourText, minuteText] = slot.split(":");
      const hour = Number(hourText);
      const minute = Number(minuteText);
      const [year, month, dayNum] = formatYmd(day).split("-").map(Number);
      const starts = laInstant(year ?? 1970, month ?? 1, dayNum ?? 1, hour, minute);
      const hhmm = `${hourText}${minuteText}`;
      shows.push({
        id: `${theatre.id}~${movie.id}~${auditorium.id}~${ymd}~${hhmm}`,
        movieId: movie.id,
        theatreId: theatre.id,
        auditoriumId: auditorium.id,
        format: auditorium.format,
        startsAt: starts.toISOString(),
        discount: hour < 16 && theatre.discountMatinees,
      });
    }
  });
  return shows;
}

function compactYmd(day: Date): string {
  return formatYmd(day).replaceAll("-", "");
}

function explicitFor(theatreId: string, ymd: string): Showtime[] {
  return explicitShowtimes.filter((show) => show.theatreId === theatreId && show.id.includes(`~${ymd}~`));
}

export function rawShowtimes(theatre: Theatre, day: Date, now = appNow()): Showtime[] {
  const offset = diffDays(startOfDay(now), startOfDay(day));
  const generated = movies.flatMap((movie) => buildShows(theatre, movie, day, offset));
  const extras = explicitFor(theatre.id, compactYmd(day)).filter(
    (show) => !generated.some((row) => row.id === show.id),
  );
  return [...generated, ...extras].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.movieId.localeCompare(b.movieId));
}

export function isBookable(show: Showtime, now = appNow()): boolean {
  return new Date(show.startsAt).getTime() - now.getTime() >= brand.leadMinutes * 60 * 1000;
}

export function getShowtimeById(id: string, now = appNow()): Showtime | undefined {
  const parts = id.split("~");
  if (parts.length !== 5) return undefined;
  const [theatreId, , , ymd] = parts;
  const theatre = getTheatre(theatreId ?? "");
  if (!theatre || !ymd || !/^\d{8}$/.test(ymd)) return undefined;
  const day = parseYmd(`${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`);
  const explicit = explicitShowtimes.find((show) => show.id === id);
  if (explicit) return explicit;
  return rawShowtimes(theatre, day, now).find((show) => show.id === id);
}

export interface BoardRow {
  movie: Movie;
  showtimes: Showtime[];
  emptyToday: boolean;
}

function playsLaterThisWeek(theatre: Theatre, movie: Movie, now: Date): boolean {
  return dateWindow(now).slice(1).some((day) => {
    const offset = diffDays(startOfDay(now), day);
    return buildShows(theatre, movie, day, offset).length > 0;
  });
}

export function boardForTheatre(theatre: Theatre, day: Date, now = appNow()): BoardRow[] {
  const offset = diffDays(startOfDay(now), startOfDay(day));
  const isToday = offset === 0;
  const rows: BoardRow[] = [];
  const available = new Set(theatre.auditoriums.map((auditorium) => auditorium.format));
  for (const movie of movies) {
    if (!movie.formats.some((format) => available.has(format)) && !movie.skipDayOffsets?.includes(0)) continue;
    const raw = buildShows(theatre, movie, day, offset);
    const extras = explicitFor(theatre.id, compactYmd(day)).filter((show) => show.movieId === movie.id);
    const all = [...raw, ...extras];
    const bookable = all.filter((show) => isBookable(show, now));
    const heldForToday = isToday && all.length === 0 && movie.skipDayOffsets?.includes(0) && playsLaterThisWeek(theatre, movie, now);
    if (all.length === 0 && !heldForToday) continue;
    rows.push({
      movie,
      showtimes: bookable,
      emptyToday: bookable.length === 0 && isToday,
    });
  }
  return rows;
}

export function boardForMovie(movie: Movie, theatre: Theatre, day: Date, now = new Date()): BoardRow {
  const offset = diffDays(startOfDay(now), startOfDay(day));
  const isToday = offset === 0;
  const raw = buildShows(theatre, movie, day, offset);
  const extras = explicitFor(theatre.id, compactYmd(day)).filter((show) => show.movieId === movie.id);
  const all = [...raw, ...extras];
  const bookable = all.filter((show) => isBookable(show, now));
  const heldForToday =
    isToday && all.length === 0 && !!movie.skipDayOffsets?.includes(0) && playsLaterThisWeek(theatre, movie, now);
  return {
    movie,
    showtimes: bookable,
    emptyToday: (bookable.length === 0 && isToday) || heldForToday,
  };
}

let formatCache: Set<string> | null = null;

function networkFormats(): Set<string> {
  if (!formatCache) {
    formatCache = new Set(theatres.flatMap((theatre) => theatre.auditoriums.map((auditorium) => auditorium.format)));
  }
  return formatCache;
}

export function movieHasUpcoming(movie: Movie, now = new Date()): boolean {
  if (!movie.formats.some((format) => networkFormats().has(format))) return false;
  return dateWindow(now).some((day) => {
    const offset = diffDays(startOfDay(now), day);
    if (!moviePlaysOn(movie, day, offset)) return false;
    const lastSlot = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 22, 30, 0, 0);
    return lastSlot.getTime() - now.getTime() >= brand.leadMinutes * 60 * 1000;
  });
}

export function nextBookableDate(movie: Movie, theatre: Theatre, now = new Date()): Date | null {
  for (const day of dateWindow(now)) {
    const row = boardForMovie(movie, theatre, day, now);
    if (row.showtimes.length > 0) return day;
  }
  return null;
}

export function getMovieSafe(id: string): Movie | undefined {
  return getMovie(id);
}
