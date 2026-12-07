import type { Movie } from "../data/types.ts";
import { Art } from "./Art.tsx";

export function MovieArt({
  movie,
  seed,
  className = "",
}: {
  movie: Pick<Movie, "poster" | "hue" | "id">;
  seed?: string;
  className?: string;
}) {
  if (movie.poster) {
    return <img src={movie.poster} alt="" className={`object-cover ${className}`} />;
  }
  return <Art hue={movie.hue} seed={seed ?? movie.id} className={className} />;
}
