// The demo schedules use a fixed UTC-08:00 business timezone, independent of the host/browser.
// Logical now is supplied by Core; it never advances with the browser clock.
let current = "2026-12-01T18:00:00-08:00";
export function setVirtualNow(value: string): void { current = value; }
export function virtualNow(): Date { return new Date(current); }
export function wallDate(value: Date): Date { return new Date(value.getTime() - 8 * 60 * 60 * 1000); }
export function scheduledTime(day: Date, hour = 0, minute = 0): Date {
  const wall = wallDate(day);
  return new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), hour + 8, minute));
}
