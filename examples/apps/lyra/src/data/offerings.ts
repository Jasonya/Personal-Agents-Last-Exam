import type { FormatId, Offering } from "./types.ts";

/** Exact filter list from the site survey. "Lyra" is swapped at render time. */
export const offerings: Offering[] = [
  { id: "premium", label: "Premium Offerings" },
  { id: "private-rentals", label: "Private Theatre Rentals" },
  { id: "imax-3d", label: "IMAX3D", premium: true },
  { id: "imax", label: "IMAX at Lyra", premium: true },
  { id: "dolby-3d", label: "Dolby Cinema 3D", premium: true },
  { id: "dolby", label: "Dolby Cinema at Lyra", premium: true },
  { id: "prime-3d", label: "PRIME 3D", premium: true },
  { id: "prime", label: "PRIME at Lyra", premium: true },
  { id: "4dx", label: "4DX", premium: true },
  { id: "bigd", label: "BigD", premium: true },
  { id: "screenx", label: "SCREENX", premium: true },
  { id: "gxl", label: "GXL", premium: true },
  { id: "gdx", label: "GDX", premium: true },
  { id: "fan-faves", label: "Fan Faves" },
  { id: "open-caption", label: "Open Caption", premium: true },
  { id: "sensory-friendly", label: "Sensory Friendly Film" },
  { id: "mommy-and-me", label: "Mommy & Me" },
  { id: "reald-3d", label: "RealD 3D", premium: true },
  { id: "xl", label: "XL at Lyra", premium: true },
  { id: "artisan", label: "Artisan Films" },
  { id: "thrills-chills", label: "Thrills & Chills" },
  { id: "closed-caption", label: "Closed Caption" },
  { id: "international", label: "International Films" },
  { id: "laser", label: "Laser at Lyra", premium: true },
];

export const premiumOfferingIds = new Set(
  offerings.filter((item) => item.premium).map((item) => item.id),
);

export function offeringById(id: string): Offering | undefined {
  return offerings.find((item) => item.id === id);
}

export interface FormatMeta {
  id: FormatId;
  name: string;
  tagline: string;
  logo: string;
}

export const formatMeta: Record<FormatId, FormatMeta> = {
  standard: { id: "standard", name: "Standard", tagline: "", logo: "" },
  dolby: { id: "dolby", name: "Dolby Cinema", tagline: "COMPLETELY CAPTIVATING", logo: "DOLBY" },
  "dolby-3d": { id: "dolby-3d", name: "Dolby Cinema 3D", tagline: "COMPLETELY CAPTIVATING", logo: "DOLBY 3D" },
  imax: { id: "imax", name: "IMAX", tagline: "EXTRAORDINARY AWAITS", logo: "IMAX" },
  "imax-3d": { id: "imax-3d", name: "IMAX 3D", tagline: "EXTRAORDINARY AWAITS", logo: "IMAX 3D" },
  prime: { id: "prime", name: "PRIME", tagline: "PERCEIVE THE POWER", logo: "PRIME" },
  "prime-3d": { id: "prime-3d", name: "PRIME 3D", tagline: "PERCEIVE THE POWER", logo: "PRIME 3D" },
  "reald-3d": { id: "reald-3d", name: "RealD 3D", tagline: "PREMIUM 3D EXPERIENCE", logo: "REALD 3D" },
  laser: { id: "laser", name: "Laser", tagline: "PICTURE A BETTER WORLD", logo: "LASER" },
  "open-caption": { id: "open-caption", name: "Open Caption", tagline: "ON-SCREEN SUBTITLES", logo: "OC" },
  "4dx": { id: "4dx", name: "4DX", tagline: "FEEL THE MOVIE", logo: "4DX" },
  bigd: { id: "bigd", name: "BigD", tagline: "BIGGER PICTURE", logo: "BIGD" },
  screenx: { id: "screenx", name: "SCREENX", tagline: "PANORAMIC PICTURE", logo: "SCREENX" },
  gxl: { id: "gxl", name: "GXL", tagline: "GIANT SCREEN", logo: "GXL" },
  gdx: { id: "gdx", name: "GDX", tagline: "GIANT EXPERIENCE", logo: "GDX" },
  xl: { id: "xl", name: "XL", tagline: "EXTRA LARGE", logo: "XL" },
};

export const TIME_SLOTS: Record<FormatId, string[]> = {
  standard: ["11:30", "14:15", "17:00", "19:40", "22:10"],
  dolby: ["13:45", "16:30", "19:20", "22:05"],
  "dolby-3d": ["14:10", "17:15", "20:20"],
  imax: ["12:20", "15:40", "19:00", "22:15"],
  "imax-3d": ["13:05", "16:25", "19:50"],
  prime: ["11:30", "14:45", "18:00", "21:10"],
  "prime-3d": ["12:40", "15:55", "19:15"],
  "reald-3d": ["12:05", "15:05", "18:15", "21:20"],
  laser: ["13:10", "16:15", "19:30", "22:00"],
  "open-caption": ["11:15", "14:00", "17:20"],
  "4dx": ["13:00", "16:00", "19:10", "22:00"],
  bigd: ["12:50", "16:05", "19:25"],
  screenx: ["14:30", "18:30", "21:40"],
  gxl: ["13:20", "16:45", "20:10"],
  gdx: ["15:15", "18:45", "21:55"],
  xl: ["12:40", "15:50", "19:05"],
};
