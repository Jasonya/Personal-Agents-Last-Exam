/**
 * Single source of truth for the placeholder brand and colours.
 * Change names or hex values here. `applyBrand()` pushes colours onto :root
 * before the first React render. CSS fallbacks in index.css match these values
 * so the first paint is already correct.
 */
export const brand = {
  name: "REELVANE",
  shortName: "REELVANE",
  rewardsName: "Stubs",
  barName: "MacGuffins Bar",
  appName: "CINEMA Theatres: Movies & More",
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

const cssVars: Record<string, string> = {
  "--c-red": brand.colors.red,
  "--c-red-dark": brand.colors.redDark,
  "--c-link": brand.colors.link,
  "--c-bg": brand.colors.bg,
  "--c-card": brand.colors.card,
  "--c-panel": brand.colors.panel,
  "--c-banner": brand.colors.banner,
  "--c-seat": brand.colors.seat,
  "--c-screen": brand.colors.screen,
  "--c-gold": brand.colors.gold,
  "--c-insider": brand.colors.insider,
  "--c-go": brand.colors.premiereGo,
  "--c-prem": brand.colors.premiere,
  "--c-alist": brand.colors.alist,
  "--c-compare": brand.colors.compare,
  "--c-muted": brand.colors.muted,
};

export function applyBrand(): void {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(cssVars)) {
    root.style.setProperty(key, value);
  }
}

/** Replace the surveyed brand token without touching words like "American". */
export function brandify(text: string): string {
  return text.replace(/\bAMC\b/g, brand.shortName);
}

export function theatreTitle(locationName: string): string {
  return `${brand.shortName} ${locationName}`;
}
