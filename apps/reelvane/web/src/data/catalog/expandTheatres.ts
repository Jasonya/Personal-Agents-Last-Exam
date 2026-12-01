import { hashString } from "../../lib/utils.ts";
import type { Auditorium, FormatId, Market, SeatLayoutId, Theatre } from "../types.ts";
import type { TheatreSeed } from "./theatreSeeds.ts";

const LAYOUTS: SeatLayoutId[] = ["large", "medium", "small", "grand", "intimate", "stadium"];

const TAGS: Partial<Record<FormatId, string>> = {
  dolby: "DOLBY CINEMA",
  "dolby-3d": "DOLBY CINEMA 3D",
  imax: "IMAX",
  "imax-3d": "IMAX 3D",
  prime: "PRIME",
  "prime-3d": "PRIME 3D",
  "reald-3d": "REALD 3D",
  laser: "LASER",
  "4dx": "4DX",
  xl: "XL",
  screenx: "SCREENX",
  gxl: "GXL",
  gdx: "GDX",
  bigd: "BIGD",
  "open-caption": "OPEN CAPTION",
};

function formatsFor(screens: number, seed: string): FormatId[] {
  const count = screens >= 18 ? 8 : screens >= 16 ? 7 : screens >= 14 ? 6 : screens >= 12 ? 5 : screens >= 10 ? 4 : 3;
  const pool: FormatId[] = ["reald-3d", "laser", "prime", "dolby", "imax", "open-caption", "4dx", "xl", "screenx", "gxl", "prime-3d", "imax-3d"];
  const chosen: FormatId[] = ["standard"];
  const start = hashString(seed) % pool.length;
  for (let i = 0; chosen.length < count && i < pool.length * 2; i += 1) {
    const format = pool[(start + i) % pool.length] as FormatId;
    if (!chosen.includes(format)) chosen.push(format);
  }
  while (chosen.length < count) chosen.push("standard");
  return chosen;
}

function amenities(format: FormatId): string[] {
  if (format === "dolby" || format === "dolby-3d" || format === "prime" || format === "prime-3d") {
    return ["Signature Recliners", "Reserved Seating", "Closed Caption", "Audio Description"];
  }
  if (format === "imax" || format === "imax-3d" || format === "4dx" || format === "xl") {
    return ["Reserved Seating", "Closed Caption", "Audio Description"];
  }
  if (format === "laser") return ["Club Rockers", "Reserved Seating"];
  if (format === "open-caption") return ["Reserved Seating", "Closed Caption"];
  return ["Reserved Seating"];
}

export function expandTheatre(seed: TheatreSeed): Theatre {
  const formats = formatsFor(seed.screens, seed.id);
  const auditoriums: Auditorium[] = formats.map((format, index) => ({
    id: `${format}-${index + 1}`,
    name: `${format.toUpperCase()} ${index + 1}`,
    format,
    amenities: amenities(format),
    layout: LAYOUTS[(hashString(`${seed.id}:${format}:${index}`) + index) % LAYOUTS.length] as SeatLayoutId,
  }));
  const tags = [...new Set(formats.map((format) => TAGS[format]).filter((tag): tag is string => !!tag))];
  const discountMatinees = hashString(`${seed.id}:matinee`) % 2 === 0;
  if (discountMatinees) tags.push("DISCOUNT MATINEES");
  const offerings: string[] = [...new Set(formats)];
  if (hashString(`${seed.id}:rent`) % 5 === 0) offerings.push("private-rentals");
  if (hashString(`${seed.id}:sensory`) % 7 === 0) offerings.push("sensory-friendly");
  if (auditoriums.some((auditorium) => auditorium.amenities.includes("Closed Caption"))) offerings.push("closed-caption");
  return {
    id: seed.id,
    slug: seed.slug,
    name: seed.name,
    marketSlug: seed.marketSlug,
    address: seed.address,
    city: seed.city,
    state: seed.stateCode,
    zip: seed.zip,
    lat: seed.lat,
    lng: seed.lng,
    featureTags: tags,
    offerings,
    discountMatinees,
    auditoriums,
  };
}

export function marketsFromSeeds(seeds: TheatreSeed[]): Market[] {
  const seen = new Set<string>();
  const markets: Market[] = [];
  for (const seed of seeds) {
    if (seen.has(seed.marketSlug)) continue;
    seen.add(seed.marketSlug);
    markets.push({
      slug: seed.marketSlug,
      name: seed.marketName,
      state: seed.state,
      stateCode: seed.stateCode,
    });
  }
  return markets;
}
