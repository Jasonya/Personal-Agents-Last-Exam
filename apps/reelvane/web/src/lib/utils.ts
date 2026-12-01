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
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function diffDays(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime();
  return Math.round(ms / 86_400_000);
}

export function parseYmd(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function formatYmd(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function appNow(): Date {
  if (typeof window !== "undefined") {
    const iso = (window as unknown as {__PALE_NOW__?: string}).__PALE_NOW__;
    if (iso) {
      const date = new Date(iso);
      if (!Number.isNaN(date.getTime())) return date;
    }
  }
  return new Date();
}

export function dateWindow(now = appNow()): Date[] {
  const start = startOfDay(now);
  return Array.from({ length: SHOWTIME_WINDOW_DAYS }, (_, index) => addDays(start, index));
}

export function resolveDateParam(value: string | null, now = appNow()): Date {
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

export function dateToParam(date: Date, now = appNow()): string | null {
  const delta = diffDays(startOfDay(now), startOfDay(date));
  if (delta <= 0) return null;
  if (delta === 1) return "tomorrow";
  return formatYmd(date);
}

export function dayMenuLabel(date: Date, now = appNow()): string {
  const delta = diffDays(startOfDay(now), startOfDay(date));
  if (delta === 0) return "Today";
  if (delta === 1) return "Tomorrow";
  return `${WEEKDAYS_SHORT[date.getDay()]}, ${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
}

export function formatRelease(iso: string): string {
  const date = parseYmd(iso);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatLongDate(date: Date, now = new Date()): string {
  const base = `${MONTHS[date.getMonth()].toUpperCase()} ${date.getDate()}, ${date.getFullYear()}`;
  if (diffDays(startOfDay(now), startOfDay(date)) === 0) return `TODAY, ${base}`;
  return `${WEEKDAYS[date.getDay()].toUpperCase()}, ${base}`;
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
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "pm" : "am";
  hours %= 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes}${suffix}`;
}

export function formatTimeUpper(date: Date): string {
  return formatTimeLower(date).replace("am", " AM").replace("pm", " PM");
}

export function promoDateLabel(now = new Date()): string {
  return `${now.getMonth() + 1}/${now.getDate()}`;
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
