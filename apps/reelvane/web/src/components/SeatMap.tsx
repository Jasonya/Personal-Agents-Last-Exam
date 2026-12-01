import { isSeatOccupied, maxSeatNumber, seatRows } from "../data/seats.ts";
import type { Seat, SeatLayoutId } from "../data/types.ts";

type SeatState = "available" | "selected" | "occupied";

function ReclinerGlyph({ state, mark }: { state: SeatState | "companion"; mark?: string }) {
  const stroke = state === "selected" ? "#fff" : state === "occupied" ? "#3a3a44" : "#8d86c9";
  const fill = state === "selected" ? "#e31837" : state === "occupied" ? "#1c1c24" : state === "companion" ? "#241c4a" : "#2a215c";
  return (
    <svg viewBox="0 0 64 44" className="h-[22px] w-[30px]" aria-hidden="true">
      <rect x="3" y="6" width="58" height="30" rx="9" fill={fill} stroke={stroke} strokeWidth="3" />
      <path d="M12 28 Q32 36 52 28" fill="none" stroke={stroke} strokeWidth="2" />
      {mark ? (
        <text x="32" y="26" textAnchor="middle" fill={stroke} fontSize="16" fontWeight="700">
          {mark}
        </text>
      ) : null}
    </svg>
  );
}

function WheelchairGlyph() {
  return <img src="/seatmap/wheelchair-symbol.svg" alt="" className="h-5 w-5 object-contain" />;
}

export function SeatLegend() {
  return (
    <ul className="mt-3 space-y-2">
      <li className="flex items-center gap-2"><ReclinerGlyph state="available" /> Available</li>
      <li className="flex items-center gap-2"><ReclinerGlyph state="selected" /> Selected</li>
      <li className="flex items-center gap-2"><ReclinerGlyph state="occupied" /> Unavailable</li>
      <li className="flex items-center gap-2"><WheelchairGlyph /> Wheelchair space</li>
      <li className="flex items-center gap-2"><ReclinerGlyph state="companion" mark="C" /> Companion</li>
    </ul>
  );
}

export function SeatMap({
  layout,
  showtimeId,
  selected,
  expanded,
  onToggle,
  seed = "",
  takenIds,
}: {
  layout: SeatLayoutId;
  showtimeId: string;
  selected: string[];
  expanded: boolean;
  onToggle: (seat: Seat) => void;
  seed?: string;
  takenIds?: ReadonlySet<string>;
}) {
  const rows = seatRows(layout, seed);
  const columns = Math.max(1, ...rows.flatMap((row) => row.seats.map((seat) => seat.number)), maxSeatNumber(layout));
  const size = expanded ? 42 : 34;
  return (
    <div className="overflow-x-auto bg-[#07080b] px-4 py-8">
      <div className="mx-auto" style={{ width: columns * size + 28 }}>
        <p className="mb-2 text-center text-[11px] uppercase tracking-[0.18em] text-white/45">
          {layout === "small" || layout === "intimate"
            ? "Single section"
            : layout === "medium"
              ? "Left and right sections"
              : "Left, center, and right sections"}
        </p>
        <svg viewBox="0 0 800 78" className="mx-auto mb-2 w-[86%]" role="img" aria-label="Screen">
          <defs>
            <linearGradient id="screenGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f4f6fb" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#9aa3b5" stopOpacity="0.2" />
            </linearGradient>
          </defs>
          <path d="M30 62 Q400 4 770 62 L730 70 Q400 22 70 70 Z" fill="url(#screenGlow)" />
          <text x="400" y="58" textAnchor="middle" fill="#101218" fontSize="18" fontWeight="700" letterSpacing="8">
            SCREEN
          </text>
        </svg>
        <div className="space-y-1.5" role="group" aria-label="Seat map">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center gap-1">
              <span className="w-4 text-center text-[10px] text-white/45" aria-hidden="true">
                {row.label}
              </span>
              <div className="grid justify-center" style={{ gridTemplateColumns: `repeat(${columns}, ${size}px)` }}>
                {row.seats.map((seat) => {
                  const occupied = takenIds ? takenIds.has(seat.id) : isSeatOccupied(showtimeId, seat);
                  const isSelected = selected.includes(seat.id);
                  const state: SeatState = occupied ? "occupied" : isSelected ? "selected" : "available";
                  const kindLabel = seat.kind === "standard" ? "" : `${seat.kind}, `;
                  return (
                    <button
                      key={seat.id}
                      type="button"
                      disabled={occupied}
                      aria-pressed={isSelected}
                      aria-label={`Seat ${seat.id}, ${kindLabel}${state === "occupied" ? "unavailable" : state}`}
                      style={{ gridColumn: seat.number }}
                      className="mx-auto flex h-8 w-8 items-center justify-center disabled:cursor-not-allowed"
                      onClick={() => onToggle(seat)}
                    >
                      {seat.kind === "wheelchair" ? (
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0b3f86]">
                          <WheelchairGlyph />
                        </span>
                      ) : (
                        <ReclinerGlyph state={seat.kind === "companion" && state === "available" ? "companion" : state} mark={seat.kind === "companion" ? "C" : undefined} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <SeatLegend />
      </div>
    </div>
  );
}
