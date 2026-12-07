import type { Seat, SeatLayoutId, SeatRow } from "./types.ts";
import { hashString } from "../lib/utils.ts";

interface RowSpec {
  label: string;
  seats: number[];
  wheelchair?: number[];
}

function range(start: number, end: number): number[] {
  const seats: number[] = [];
  for (let number = start; number <= end; number += 1) seats.push(number);
  return seats;
}

const large: RowSpec[] = [
  { label: "A", seats: range(8, 13) },
  { label: "B", seats: range(7, 14) },
  { label: "C", seats: range(6, 15) },
  { label: "D", seats: range(5, 16) },
  { label: "E", seats: [...range(4, 8), ...range(13, 17)], wheelchair: [4, 17] },
  { label: "F", seats: [...range(3, 9), ...range(12, 18)] },
  { label: "G", seats: range(3, 18) },
  { label: "H", seats: [...range(2, 8), ...range(13, 19)], wheelchair: [2] },
  { label: "J", seats: range(2, 19) },
  { label: "K", seats: [...range(1, 7), ...range(14, 20)], wheelchair: [1, 20] },
];

const medium: RowSpec[] = [
  { label: "A", seats: range(6, 11) },
  { label: "B", seats: range(5, 12) },
  { label: "C", seats: range(4, 13) },
  { label: "D", seats: [...range(3, 7), ...range(10, 14)], wheelchair: [3, 14] },
  { label: "E", seats: range(2, 15) },
  { label: "F", seats: range(2, 15) },
  { label: "G", seats: [...range(1, 6), ...range(11, 16)], wheelchair: [1] },
];

const small: RowSpec[] = [
  { label: "A", seats: range(5, 10) },
  { label: "B", seats: range(4, 11) },
  { label: "C", seats: range(3, 12) },
  { label: "D", seats: [...range(2, 6), ...range(9, 13)], wheelchair: [2, 13] },
  { label: "E", seats: range(1, 14) },
];

const grand: RowSpec[] = [
  { label: "A", seats: range(10, 15) },
  { label: "B", seats: range(9, 16) },
  { label: "C", seats: range(8, 17) },
  { label: "D", seats: range(7, 18) },
  { label: "E", seats: [...range(6, 10), ...range(15, 19)], wheelchair: [6, 19] },
  { label: "F", seats: range(5, 20) },
  { label: "G", seats: [...range(4, 10), ...range(15, 21)] },
  { label: "H", seats: range(3, 22) },
  { label: "J", seats: range(3, 22), wheelchair: [3, 22] },
  { label: "K", seats: [...range(2, 9), ...range(16, 23)] },
  { label: "L", seats: range(1, 24) },
];

const intimate: RowSpec[] = [
  { label: "A", seats: range(4, 7) },
  { label: "B", seats: range(3, 8) },
  { label: "C", seats: range(2, 9), wheelchair: [2] },
  { label: "D", seats: range(2, 9) },
  { label: "E", seats: range(1, 10) },
];

const stadium: RowSpec[] = [
  { label: "A", seats: range(9, 14) },
  { label: "B", seats: range(8, 15) },
  { label: "C", seats: [...range(6, 10), ...range(14, 18)] },
  { label: "D", seats: range(5, 19) },
  { label: "E", seats: range(4, 20), wheelchair: [4, 20] },
  { label: "F", seats: [...range(3, 9), ...range(14, 21)] },
  { label: "G", seats: range(2, 22) },
  { label: "H", seats: range(1, 22), wheelchair: [1] },
];

const layouts: Record<SeatLayoutId, RowSpec[]> = { large, medium, small, grand, intimate, stadium };

function varyRow(row: RowSpec, seed: string): RowSpec {
  const delta = (hashString(`${seed}:${row.label}`) % 5) - 2;
  if (delta === 0) return row;
  const seats = row.seats.map((number) => number + delta).filter((number) => number > 0 && number < 36);
  const unique = [...new Set(seats)].sort((a, b) => a - b);
  if (unique.length < 4) return row;
  const wheelchair = (row.wheelchair ?? []).map((number) => number + delta).filter((number) => unique.includes(number));
  return { label: row.label, seats: unique, wheelchair };
}

function companionNumber(spec: RowSpec, wheelchair: number): number | null {
  const median = spec.seats[Math.floor(spec.seats.length / 2)] ?? wheelchair;
  const toward = wheelchair < median ? wheelchair + 1 : wheelchair - 1;
  if (!spec.seats.includes(toward) || spec.wheelchair?.includes(toward)) return null;
  return toward;
}

export function seatRows(layout: SeatLayoutId, seed = ""): SeatRow[] {
  const specs = seed ? layouts[layout].map((row) => varyRow(row, seed)) : layouts[layout];
  return specs.map((spec) => {
    const companions = new Set(
      (spec.wheelchair ?? [])
        .map((seat) => companionNumber(spec, seat))
        .filter((seat): seat is number => seat !== null),
    );
    const wheelchairs = new Set(spec.wheelchair ?? []);
    const seats: Seat[] = spec.seats.map((number) => {
      let kind: Seat["kind"] = "standard";
      if (wheelchairs.has(number)) kind = "wheelchair";
      else if (companions.has(number)) kind = "companion";
      return { id: `${spec.label}${number}`, row: spec.label, number, kind };
    });
    return { label: spec.label, seats };
  });
}

export function maxSeatNumber(layout: SeatLayoutId): number {
  return Math.max(...layouts[layout].flatMap((row) => row.seats));
}

let reservations: Record<string, string[]> = {};
export function setReservations(value: Record<string, string[]>): void { reservations = value; }
export function isSeatOccupied(showtimeId: string, seat: Seat): boolean {
  if (reservations[showtimeId]?.includes(seat.id)) return true;
  return isSeedSeatOccupied(showtimeId, seat);
}
export function isSeedSeatOccupied(showtimeId: string, seat: Seat): boolean {
  const bucket = seat.kind === "wheelchair" ? 12 : 10;
  const threshold = seat.kind === "wheelchair" ? 1 : 3;
  return hashString(`${showtimeId}:${seat.id}`) % bucket < threshold;
}
