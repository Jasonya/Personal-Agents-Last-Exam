import { expandTheatre, marketsFromSeeds } from "./expandTheatres.ts";
import { realSeeds } from "./realSeeds.ts";

export const catalogTheatres = realSeeds.map((seed) => expandTheatre(seed));
export const catalogMarkets = marketsFromSeeds(realSeeds);
