import { premiumOfferingIds } from "../data/offerings.ts";
import type { Movie, MovieList } from "../data/types.ts";

export function movieMatchesList(movie: Movie, list: MovieList): boolean {
  return movie.lists.includes(list);
}

export function movieMatchesOffering(movie: Movie, offeringId: string | null): boolean {
  if (!offeringId) return true;
  if (offeringId === "premium") return movie.offerings.some((id) => premiumOfferingIds.has(id));
  if (offeringId === "artisan") return movie.lists.includes("artisan") || movie.offerings.includes("artisan");
  if (offeringId === "sensory-friendly") {
    return movie.lists.includes("sensory") || movie.offerings.includes("sensory-friendly");
  }
  return movie.offerings.includes(offeringId);
}
