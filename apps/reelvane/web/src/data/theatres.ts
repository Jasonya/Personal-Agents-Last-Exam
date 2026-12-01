import { catalogMarkets, catalogTheatres } from "./catalog/theatres.ts";
import type { Auditorium, FormatId, Market, SeatLayoutId, Theatre } from "./types.ts";

const recliners = ["Signature Recliners", "Reserved Seating", "Closed Caption", "Audio Description"];
const reserved = ["Reserved Seating", "Closed Caption", "Audio Description"];
const rockers = ["Club Rockers", "Reserved Seating"];
const plain = ["Reserved Seating"];
const caption = ["Reserved Seating", "Closed Caption"];

function aud(
  id: string,
  name: string,
  format: FormatId,
  amenities: string[],
  layout: SeatLayoutId,
): Auditorium {
  return { id, name, format, amenities, layout };
}

const coreMarkets: Market[] = [
  { slug: "los-angeles", name: "Los Angeles", state: "California", stateCode: "CA" },
  { slug: "new-york", name: "New York", state: "New York", stateCode: "NY" },
  { slug: "chicago", name: "Chicago", state: "Illinois", stateCode: "IL" },
  { slug: "albany", name: "Albany", state: "Georgia", stateCode: "GA" },
  { slug: "albuquerque", name: "Albuquerque", state: "New Mexico", stateCode: "NM" },
  { slug: "allentown", name: "Allentown", state: "Pennsylvania", stateCode: "PA" },
  { slug: "atlanta", name: "Atlanta", state: "Georgia", stateCode: "GA" },
  { slug: "austin", name: "Austin", state: "Texas", stateCode: "TX" },
  { slug: "boston", name: "Boston", state: "Massachusetts", stateCode: "MA" },
  { slug: "dallas", name: "Dallas", state: "Texas", stateCode: "TX" },
  { slug: "denver", name: "Denver", state: "Colorado", stateCode: "CO" },
  { slug: "houston", name: "Houston", state: "Texas", stateCode: "TX" },
  { slug: "miami", name: "Miami", state: "Florida", stateCode: "FL" },
  { slug: "phoenix", name: "Phoenix", state: "Arizona", stateCode: "AZ" },
  { slug: "san-francisco", name: "San Francisco", state: "California", stateCode: "CA" },
  { slug: "seattle", name: "Seattle", state: "Washington", stateCode: "WA" },
];

const coreTheatres: Theatre[] = [
  {
    id: "burbank-16",
    slug: "burbank-16",
    name: "Burbank 16",
    marketSlug: "los-angeles",
    address: "125 East Palm Avenue, Burbank, California 91502",
    city: "Burbank",
    state: "CA",
    zip: "91502",
    lat: 34.1808,
    lng: -118.309,
    featureTags: ["DOLBY CINEMA", "IMAX", "PRIME", "DISCOUNT MATINEES", "REALD 3D", "LASER"],
    offerings: ["dolby", "imax", "prime", "reald-3d", "laser", "open-caption", "private-rentals", "sensory-friendly", "mommy-and-me", "closed-caption"],
    discountMatinees: true,
    auditoriums: [
      aud("dolby", "Dolby Cinema 1", "dolby", recliners, "large"),
      aud("imax", "IMAX 2", "imax", reserved, "large"),
      aud("prime", "PRIME 3", "prime", recliners, "large"),
      aud("reald", "RealD 4", "reald-3d", reserved, "medium"),
      aud("laser", "Laser 5", "laser", rockers, "medium"),
      aud("caption", "Open Caption 6", "open-caption", caption, "medium"),
      aud("std", "House 7", "standard", plain, "medium"),
    ],
  },
  {
    id: "porter-ranch-9",
    slug: "porter-ranch-9",
    name: "Porter Ranch 9",
    marketSlug: "los-angeles",
    address: "20059 Rinaldi Street, Porter Ranch, California 91326",
    city: "Porter Ranch",
    state: "CA",
    zip: "91326",
    lat: 34.274,
    lng: -118.559,
    featureTags: ["DOLBY CINEMA", "PRIME", "DISCOUNT MATINEES", "REALD 3D"],
    offerings: ["dolby", "prime", "reald-3d"],
    discountMatinees: true,
    auditoriums: [
      aud("dolby", "Dolby Cinema 1", "dolby", recliners, "large"),
      aud("prime", "PRIME 2", "prime", recliners, "medium"),
      aud("reald", "RealD 3", "reald-3d", reserved, "medium"),
      aud("std", "House 4", "standard", plain, "small"),
    ],
  },
  {
    id: "santa-monica-7",
    slug: "santa-monica-7",
    name: "Santa Monica 7",
    marketSlug: "los-angeles",
    address: "1310 3rd Street, Santa Monica, California 90401",
    city: "Santa Monica",
    state: "CA",
    zip: "90401",
    lat: 34.016,
    lng: -118.497,
    featureTags: ["LASER", "REALD 3D", "DISCOUNT MATINEES"],
    offerings: ["laser", "reald-3d"],
    discountMatinees: true,
    auditoriums: [
      aud("laser", "Laser 1", "laser", rockers, "medium"),
      aud("reald", "RealD 2", "reald-3d", reserved, "small"),
      aud("std", "House 3", "standard", plain, "small"),
    ],
  },
  {
    id: "century-city-15",
    slug: "century-city-15",
    name: "Century City 15",
    marketSlug: "los-angeles",
    address: "10250 Santa Monica Boulevard, Los Angeles, California 90067",
    city: "Los Angeles",
    state: "CA",
    zip: "90067",
    lat: 34.059,
    lng: -118.418,
    featureTags: ["IMAX", "4DX", "PRIME"],
    offerings: ["imax-3d", "4dx", "prime"],
    discountMatinees: false,
    auditoriums: [
      aud("imax3d", "IMAX 3D 1", "imax-3d", reserved, "large"),
      aud("4dx", "4DX 2", "4dx", caption, "large"),
      aud("prime", "PRIME 3", "prime", recliners, "medium"),
      aud("std", "House 4", "standard", plain, "medium"),
    ],
  },
  {
    id: "universal-citywalk-19",
    slug: "universal-citywalk-19",
    name: "Universal CityWalk 19",
    marketSlug: "los-angeles",
    address: "100 Universal City Plaza, Universal City, California 91608",
    city: "Universal City",
    state: "CA",
    zip: "91608",
    lat: 34.137,
    lng: -118.353,
    featureTags: ["SCREENX", "GXL", "BIGD"],
    offerings: ["screenx", "gxl", "bigd"],
    discountMatinees: false,
    auditoriums: [
      aud("screenx", "SCREENX 1", "screenx", reserved, "large"),
      aud("gxl", "GXL 2", "gxl", reserved, "large"),
      aud("bigd", "BigD 3", "bigd", plain, "medium"),
      aud("std", "House 4", "standard", plain, "medium"),
    ],
  },
  {
    id: "empire-25",
    slug: "empire-25",
    name: "Empire 25",
    marketSlug: "new-york",
    address: "234 West 42nd Street, New York, New York 10036",
    city: "New York",
    state: "NY",
    zip: "10036",
    lat: 40.756,
    lng: -73.989,
    featureTags: ["IMAX", "DOLBY CINEMA", "GDX", "PRIME"],
    offerings: ["imax", "dolby-3d", "gdx", "prime", "private-rentals"],
    discountMatinees: true,
    auditoriums: [
      aud("imax", "IMAX 1", "imax", reserved, "large"),
      aud("dolby3d", "Dolby Cinema 3D 2", "dolby-3d", recliners, "large"),
      aud("gdx", "GDX 3", "gdx", reserved, "large"),
      aud("prime", "PRIME 4", "prime", recliners, "medium"),
      aud("std", "House 5", "standard", plain, "medium"),
    ],
  },
  {
    id: "lincoln-square-13",
    slug: "lincoln-square-13",
    name: "Lincoln Square 13",
    marketSlug: "new-york",
    address: "1998 Broadway, New York, New York 10023",
    city: "New York",
    state: "NY",
    zip: "10023",
    lat: 40.775,
    lng: -73.982,
    featureTags: ["IMAX", "LASER"],
    offerings: ["imax", "laser"],
    discountMatinees: false,
    auditoriums: [
      aud("imax", "IMAX 1", "imax", reserved, "large"),
      aud("laser", "Laser 2", "laser", rockers, "medium"),
      aud("std", "House 3", "standard", plain, "medium"),
    ],
  },
  {
    id: "kips-bay-15",
    slug: "kips-bay-15",
    name: "Kips Bay 15",
    marketSlug: "new-york",
    address: "570 2nd Avenue, New York, New York 10016",
    city: "New York",
    state: "NY",
    zip: "10016",
    lat: 40.743,
    lng: -73.977,
    featureTags: ["REALD 3D", "OPEN CAPTION"],
    offerings: ["reald-3d", "open-caption", "closed-caption"],
    discountMatinees: false,
    auditoriums: [
      aud("reald", "RealD 1", "reald-3d", reserved, "medium"),
      aud("caption", "Open Caption 2", "open-caption", caption, "small"),
      aud("std", "House 3", "standard", plain, "small"),
    ],
  },
  {
    id: "river-east-21",
    slug: "river-east-21",
    name: "River East 21",
    marketSlug: "chicago",
    address: "322 E Illinois Street, Chicago, Illinois 60611",
    city: "Chicago",
    state: "IL",
    zip: "60611",
    lat: 41.891,
    lng: -87.618,
    featureTags: ["DOLBY CINEMA", "PRIME", "4DX", "DISCOUNT MATINEES"],
    offerings: ["dolby", "prime-3d", "4dx"],
    discountMatinees: true,
    auditoriums: [
      aud("dolby", "Dolby Cinema 1", "dolby", recliners, "small"),
      aud("prime3d", "PRIME 3D 2", "prime-3d", recliners, "small"),
      aud("4dx", "4DX 3", "4dx", caption, "small"),
      aud("std", "House 4", "standard", plain, "small"),
    ],
  },
  {
    id: "naperville-16",
    slug: "naperville-16",
    name: "Naperville 16",
    marketSlug: "chicago",
    address: "2815 Show Place Dr, Naperville, Illinois 60564",
    city: "Naperville",
    state: "IL",
    zip: "60564",
    lat: 41.771,
    lng: -88.147,
    featureTags: ["XL", "LASER", "REALD 3D"],
    offerings: ["xl", "laser", "reald-3d"],
    discountMatinees: false,
    auditoriums: [
      aud("xl", "XL 1", "xl", reserved, "large"),
      aud("laser", "Laser 2", "laser", rockers, "medium"),
      aud("reald", "RealD 3", "reald-3d", reserved, "medium"),
      aud("std", "House 4", "standard", plain, "small"),
    ],
  },
];

function uniqueMarkets(list: Market[]): Market[] {
  const seen = new Set<string>();
  return list.filter((market) => (seen.has(market.slug) ? false : (seen.add(market.slug), true)));
}

const coreSlugs = new Set(coreTheatres.map((theatre) => theatre.slug));
export const markets: Market[] = uniqueMarkets([...coreMarkets, ...catalogMarkets]).sort((a, b) => a.name.localeCompare(b.name));
export const theatres: Theatre[] = [...coreTheatres, ...catalogTheatres.filter((theatre) => !coreSlugs.has(theatre.slug))];

export function getMarket(slug: string): Market | undefined {
  return markets.find((market) => market.slug === slug);
}

export function getTheatre(idOrSlug: string): Theatre | undefined {
  return theatres.find((theatre) => theatre.id === idOrSlug || theatre.slug === idOrSlug);
}

export function theatresInMarket(slug: string): Theatre[] {
  return theatres.filter((theatre) => theatre.marketSlug === slug);
}

export function theatreHasOffering(theatre: Theatre, offeringId: string): boolean {
  if (offeringId === "premium") {
    return theatre.offerings.some((id) =>
      ["dolby", "dolby-3d", "imax", "imax-3d", "prime", "prime-3d", "reald-3d", "laser", "4dx", "xl", "gxl", "gdx", "screenx", "bigd"].includes(id),
    );
  }
  return theatre.offerings.includes(offeringId);
}
