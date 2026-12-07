import { paintClass } from "../lib/paint.ts";
import { hashString } from "../lib/utils.ts";

export function Art({
  hue,
  seed,
  className = "",
}: {
  hue: string | number;
  seed: string;
  className?: string;
}) {
  const hash = hashString(seed);
  const angle = hash % 360;
  const x = 20 + (hash % 55);
  const y = 15 + ((hash >> 4) % 50);
  return (
    <div
      aria-hidden="true"
      className={`${className} ${paintClass({
        background: `radial-gradient(circle at ${x}% ${y}%, hsl(${hue} 85% 62%) 0%, transparent 42%), linear-gradient(${angle}deg, hsl(${hue} 55% 16%), hsl(${(Number(hue) + 36) % 360} 70% 8%))`,
      })}`}
    />
  );
}

export function FakeQr({ value, className = "" }: { value: string; className?: string }) {
  const cells = 21;
  const rects: { x: number; y: number }[] = [];
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const finder =
        (x < 4 && y < 4) || (x > cells - 5 && y < 4) || (x < 4 && y > cells - 5);
      const on = finder || hashString(`${value}:${x}:${y}`) % 3 !== 0;
      if (on) rects.push({ x, y });
    }
  }
  return (
    <svg viewBox={`0 0 ${cells} ${cells}`} className={className} role="img" aria-label="Sample code, not a scannable ticket">
      <rect width={cells} height={cells} fill="#fff" />
      {rects.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width="1" height="1" fill="#111" />
      ))}
    </svg>
  );
}

export function ReclinerIcon({ color, filled }: { color: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 20" className="h-full w-full" aria-hidden="true">
      <path
        d="M3.5 7.2c0-2.2 1.8-4 4-4h9c2.2 0 4 1.8 4 4v5.2c0 1.5-.8 2.4-2 2.6v1.5h-2.2v-1.5H7.7V16.5H5.5v-1.5c-1.2-.2-2-1.1-2-2.6V7.2z"
        fill={filled ? color : "none"}
        stroke={color}
        strokeWidth="1.3"
      />
    </svg>
  );
}
