export type MovieStatus = "now-playing" | "coming-soon" | "event";

export type Rating = "G" | "PG" | "PG-13" | "R" | "NR";

export type FormatId =
  | "standard"
  | "dolby"
  | "dolby-3d"
  | "imax"
  | "imax-3d"
  | "prime"
  | "prime-3d"
  | "reald-3d"
  | "laser"
  | "open-caption"
  | "4dx"
  | "bigd"
  | "screenx"
  | "gxl"
  | "gdx"
  | "xl";

export type MovieList = "featured" | "artisan" | "sensory";

export type SeatLayoutId = "large" | "medium" | "small" | "grand" | "intimate" | "stadium";

export interface CastMember {
  name: string;
  role: string;
}

export interface Movie {
  /** Stable numeric id used in the route: /movies/<slug>-<id> */
  id: string;
  slug: string;
  title: string;
  status: MovieStatus;
  runtimeMinutes: number;
  rating: Rating;
  genres: string[];
  /** ISO date YYYY-MM-DD. Showtimes are generated on or after this date. */
  releaseDate: string;
  synopsis: string;
  director: string;
  cast: CastMember[];
  /** Auditorium formats this title can play. Drives the showtime generator. */
  formats: FormatId[];
  /**
   * Premium Offerings filter ids. May include non-format tags such as
   * "fan-faves" or "artisan". See offerings.ts.
   */
  offerings: string[];
  lists: MovieList[];
  /** Hue for the generated placeholder art. */
  hue: number;
  goldFrame?: boolean;
  criticsScore?: number;
  audienceScore?: number;
  /** Day offsets from the fixed catalog anchor 2026-12-01 with no showtimes. */
  skipDayOffsets?: number[];
  /** Shown in the sample trailer player. No studio video is stored. */
  trailerNote?: string;
  /** Local poster path, for example /posters/title-123.jpg. */
  poster?: string;
  /** Photo is a real poster. Type is a generated title tile. */
  posterStyle?: "photo" | "type";
  /** Wide key art when the asset pack includes one. */
  hero?: string;
  /** Production stills from the asset pack. */
  stills?: string[];
  /** Also listed on the Events tab while keeping the primary status. */
  alsoEvent?: boolean;
  /** Public Lyra movie page. Opens in a new tab from the detail page. */
  sourceUrl?: string;
}

export interface Market {
  slug: string;
  name: string;
  state: string;
  stateCode: string;
}

export interface Auditorium {
  id: string;
  name: string;
  format: FormatId;
  amenities: string[];
  layout: SeatLayoutId;
}

export interface Theatre {
  id: string;
  slug: string;
  /** Location name without the brand prefix, e.g. "Burbank 16". */
  name: string;
  marketSlug: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  lat: number;
  lng: number;
  featureTags: string[];
  offerings: string[];
  discountMatinees: boolean;
  auditoriums: Auditorium[];
}

export interface Showtime {
  id: string;
  movieId: string;
  theatreId: string;
  auditoriumId: string;
  format: FormatId;
  /** ISO timestamp. */
  startsAt: string;
  discount: boolean;
}

export interface FoodOption {
  id: string;
  name: string;
  priceCents: number;
}

export interface FoodItem {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  category: "popcorn" | "drinks" | "candy" | "snacks" | "combos" | "hot-food" | "alcohol";
  hue: number;
  /** House items stay on every theatre menu. */
  always?: boolean;
  options?: FoodOption[];
}

export interface Promo {
  id: string;
  placement: "hero" | "row";
  title: string;
  body: string;
  cta: string;
  href: string;
  hue: number;
}

export interface Offering {
  id: string;
  /** Survey label. Display through brandify() so "Lyra" follows the brand config. */
  label: string;
  premium?: boolean;
}

export interface StaticPage {
  path: string;
  title: string;
  summary: string;
  real?: boolean;
}

export interface Seat {
  id: string;
  row: string;
  number: number;
  kind: "standard" | "wheelchair" | "companion";
}

export interface SeatRow {
  label: string;
  seats: Seat[];
}
