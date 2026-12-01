/**
 * Data layer entry.
 *
 * Phase 2 can grow the catalogue by editing the arrays in this folder.
 * Components read movies, theatres, markets, food, promos, and offerings.
 * They do not hard-code titles. Showtimes are produced on demand for one
 * theatre and one date across the next 30 days, unless a row is listed in
 * `explicitShowtimes`.
 */
export { offerings, formatMeta, premiumOfferingIds, offeringById, TIME_SLOTS } from "./offerings.ts";
export { movies, moviePath, movieRouteKey, getMovie, getMovieByRoute } from "./movies.ts";
export { markets, theatres, getMarket, getTheatre, theatresInMarket, theatreHasOffering } from "./theatres.ts";
export { foodItems, allFood, getFood, menuForTheatre } from "./food.ts";
export { promos, allPromos, heroPromos, rowPromos } from "./promos.ts";
export { giftCards } from "./catalog/giftCards.ts";
export { eventPrograms } from "./catalog/events.ts";
export { tiers } from "./stubs.ts";
export { seatRows, maxSeatNumber, isSeatOccupied } from "./seats.ts";
export {
  explicitShowtimes,
  rawShowtimes,
  isBookable,
  getShowtimeById,
  boardForTheatre,
  boardForMovie,
  movieHasUpcoming,
  nextBookableDate,
} from "./showtimes.ts";
export { footerColumns, utilityLinks, moreMenuLinks, socialLinks, allStaticPages, getStaticPage } from "./pages.ts";
export type { Movie, Theatre, Market, Showtime, FoodItem, Promo, Offering, Seat, FormatId } from "./types.ts";
