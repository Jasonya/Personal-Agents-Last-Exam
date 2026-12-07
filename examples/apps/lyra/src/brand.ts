/**
 * Single source of truth for the placeholder brand and colours.
 * Change names or hex values here. `applyBrand()` pushes colours onto :root
 * before the first React render. CSS fallbacks in index.css match these values
 * so the first paint is already correct.
 */
export const brand = {
  name: "LYRA CINEMAS",
  shortName: "LYRA",
  rewardsName: "Circle",
  barName: "Lyra Bar",
  appName: "Lyra Cinemas: Movies & More",
  colors: {
    red: "#E31837",
    redDark: "#D0112B",
    link: "#2AA8F2",
    bg: "#000000",
    card: "#15181b",
    panel: "#1b2730",
    banner: "#3d0a5a",
    seat: "#6a6fd8",
    screen: "#b7c4ff",
    gold: "#c6a15b",
    insider: "#2ec4e6",
    premiereGo: "#3ddc97",
    premiere: "#f0c14a",
    alist: "#8e1528",
    compare: "#6d28d9",
    muted: "#b8b8b8",
  },
  maxSeats: 8,
  leadMinutes: 25,
  taxRate: 0.095,
  convenienceFeeCents: 189,
  tickets: {
    adult: 1599,
    child: 1199,
    senior: 1399,
  },
} as const;

export type TicketType = keyof typeof brand.tickets;

export function applyBrand(): void {
  // Colours live in index.css. Setting them here would be an inline style,
  // which the host Content-Security-Policy refuses.
}

/** Replace the surveyed brand token without touching words like "American". */
export function brandify(text: string): string {
  return text.replace(/\bLYRA\b/g, brand.shortName);
}

export function theatreTitle(locationName: string): string {
  return `${brand.shortName} ${locationName}`;
}
