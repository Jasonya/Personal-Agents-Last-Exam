import { moreMovies } from "./moreMovies.ts";
import { realMovies } from "./realMovies.ts";
import type { Movie } from "./types.ts";

/**
 * Primary catalogue: the original 70 listings, then 150 later theatrical titles.
 * Generated fictional titles stay in src/data/catalog/movies.ts and are not shown.
 */
export const movies: Movie[] = [...realMovies, ...moreMovies];

export function moviePath(movie: Movie): string {
  return `/movies/${movie.slug}-${movie.id}`;
}

export function movieRouteKey(movie: Movie): string {
  return `${movie.slug}-${movie.id}`;
}

export function getMovie(id: string): Movie | undefined {
  return movies.find((movie) => movie.id === id);
}

export function getMovieByRoute(param: string): Movie | undefined {
  return movies.find((movie) => movieRouteKey(movie) === param);
}

export function isEventListing(movie: Movie): boolean {
  return movie.status === "event" || movie.alsoEvent === true;
}
