import { virtualNow, wallDate, scheduledTime } from "./clock.ts";
import { brand, type TicketType } from "../brand.ts";
import { SHOWTIME_WINDOW_DAYS } from "../data/constants.ts";
import type { FormatId } from "../data/types.ts";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function startOfDay(date: Date): Date {
  return scheduledTime(date);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function diffDays(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function parseYmd(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1, 8));
}

export function formatYmd(date: Date): string {
  const month = String(wallDate(date).getUTCMonth() + 1).padStart(2, "0");
  const day = String(wallDate(date).getUTCDate()).padStart(2, "0");
  return `${wallDate(date).getUTCFullYear()}-${month}-${day}`;
}

export function dateWindow(now = virtualNow()): Date[] {
  const start = startOfDay(now);
  return Array.from({ length: SHOWTIME_WINDOW_DAYS }, (_, index) => addDays(start, index));
}

export function resolveDateParam(value: string | null, now = virtualNow()): Date {
  const today = startOfDay(now);
  if (!value || value === "today") return today;
  if (value === "tomorrow") return addDays(today, 1);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = parseYmd(value);
    const delta = diffDays(today, parsed);
    if (delta >= 0 && delta < SHOWTIME_WINDOW_DAYS) return parsed;
  }
  return today;
}

export function dateToParam(date: Date, now = virtualNow()): string | null {
  const delta = diffDays(startOfDay(now), startOfDay(date));
  if (delta <= 0) return null;
  if (delta === 1) return "tomorrow";
  return formatYmd(date);
}

export function dayMenuLabel(date: Date, now = virtualNow()): string {
  const delta = diffDays(startOfDay(now), startOfDay(date));
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  return `${WEEKDAYS_SHORT[wallDate(date).getUTCDay()]}, ${MONTHS_SHORT[wallDate(date).getUTCMonth()]} ${wallDate(date).getUTCDate()}`;
}

export function formatRelease(iso: string): string {
  const date = parseYmd(iso);
  return `${MONTHS[wallDate(date).getUTCMonth()]} ${wallDate(date).getUTCDate()}, ${wallDate(date).getUTCFullYear()}`;
}

export function formatLongDate(date: Date, now = virtualNow()): string {
  const base = `${MONTHS[wallDate(date).getUTCMonth()].toUpperCase()} ${wallDate(date).getUTCDate()}, ${wallDate(date).getUTCFullYear()}`;
  if (diffDays(startOfDay(now), startOfDay(date)) === 0) return `TODAY, ${base}`;
  return `${WEEKDAYS[wallDate(date).getUTCDay()].toUpperCase()}, ${base}`;
}

export function formatRuntime(minutes: number): string {
  if (!minutes || minutes <= 0) return "";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours && mins) return `${hours} HR ${mins} MIN`;
  if (hours) return `${hours} HR`;
  return `${mins} MIN`;
}

export function compactRating(rating: string): string {
  return rating.replace("-", "");
}

export function formatTimeLower(date: Date): string {
  let hours = wallDate(date).getUTCHours();
  const minutes = String(wallDate(date).getUTCMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "pm" : "am";
  hours %= 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes}${suffix}`;
}

export function formatTimeUpper(date: Date): string {
  return formatTimeLower(date).replace("am", " AM").replace("pm", " PM");
}

export function promoDateLabel(now = virtualNow()): string {
  return `${wallDate(now).getUTCMonth() + 1}/${wallDate(now).getUTCDate()}`;
}

const UPCHARGE: Record<FormatId, number> = {
  standard: 0,
  dolby: 500,
  "dolby-3d": 650,
  imax: 450,
  "imax-3d": 600,
  prime: 400,
  "prime-3d": 550,
  "reald-3d": 350,
  laser: 250,
  "open-caption": 0,
  "4dx": 700,
  bigd: 300,
  screenx: 450,
  gxl: 400,
  gdx: 400,
  xl: 300,
};

export function ticketCents(type: TicketType, format: FormatId, matinee = false): number {
  const full = brand.tickets[type] + UPCHARGE[format];
  return matinee ? Math.round(full * 0.85) : full;
}

export function ratingBlurb(rating: string): string {
  switch (rating) {
    case "G":
      return "G: suitable for all ages.";
    case "PG":
      return "PG: parental guidance suggested.";
    case "PG-13":
      return "PG-13: parents strongly cautioned. Some material may be inappropriate for children under 13.";
    case "R":
      return "R: restricted. Under 17 requires an accompanying parent or adult guardian.";
    default:
      return "NR: this sample title is not rated.";
  }
}
