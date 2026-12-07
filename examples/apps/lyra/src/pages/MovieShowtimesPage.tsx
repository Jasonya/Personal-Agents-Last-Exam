import { Link, useParams, useSearchParams } from "react-router-dom";
import { theatreTitle } from "../brand.ts";
import { getMovieByRoute, moviePath } from "../data/movies.ts";
import { ratingFor } from "../data/pack3.ts";
import { boardForMovie, movieHasUpcoming } from "../data/showtimes.ts";
import { SHOWTIME_WINDOW_DAYS } from "../data/constants.ts";
import { getTheatre, theatres } from "../data/theatres.ts";
import { useApp } from "../context/AppState.tsx";
import { dateToParam, dateWindow, dayMenuLabel, formatRelease, resolveDateParam } from "../lib/utils.ts";
import { useTitle } from "../lib/useTitle.ts";
import { MovieShowtimeBlock } from "../components/ShowtimeBoard.tsx";
import { RatingBadge } from "../components/MovieCard.tsx";

export function MovieShowtimesPage() {
  const { slugId = "" } = useParams();
  const movie = getMovieByRoute(slugId);
  useTitle(movie ? `${movie.title} Showtimes` : "Showtimes");
  const { currentTheatreId } = useApp();
  const [params, setParams] = useSearchParams();
  const theatre = getTheatre(params.get("theatre") ?? currentTheatreId ?? "burbank-16") ?? theatres[0];
  const day = resolveDateParam(params.get("date"));

  if (!movie || !theatre) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">Showtimes unavailable</h1>
        <Link to="/movies" className="text-[var(--c-link)]">Back to movies</Link>
      </div>
    );
  }

  function setQuery(next: Record<string, string | null>) {
    const draft = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (!value) draft.delete(key);
      else draft.set(key, value);
    }
    setParams(draft);
  }

  const row = boardForMovie(movie, theatre, day);
  const onSale = movieHasUpcoming(movie);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8">
      <p className="text-sm text-white/60">
        <Link to={moviePath(movie)} className="text-[var(--c-link)]">{movie.title}</Link>
      </p>
      <h1 className="mt-2 text-4xl font-bold">{movie.title} Showtimes</h1>
      <p className="mt-2 flex items-center gap-2 text-sm uppercase">
        {movie.runtimeMinutes > 0 ? <span>{movie.runtimeMinutes} min</span> : null} <RatingBadge rating={ratingFor(movie).rating} /> Released {formatRelease(movie.releaseDate)}
      </p>
      <div className="mt-6 flex flex-wrap gap-4">
        <label className="text-sm">
          Theatre
          <select
            aria-label="Theatre"
            className="mt-1 block bg-[#15181b] px-3 py-2"
            value={theatre.id}
            onChange={(event) => setQuery({ theatre: event.target.value })}
          >
            {theatres.filter((item) => item.marketSlug === theatre.marketSlug).map((item) => (
              <option key={item.id} value={item.id}>
                {theatreTitle(item.name)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto" role="group" aria-label="Date">
        {dateWindow().map((date) => {
          const label = dayMenuLabel(date);
          const selected = dayMenuLabel(day) === label;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={selected}
              className={`rounded-full border px-3 py-1 text-sm ${selected ? "border-white bg-white text-black" : "border-white/40"}`}
              onClick={() => setQuery({ date: dateToParam(date) })}
            >
              {label}
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-white/60">Showtimes and prices are generated for this research clone. They are not a live schedule. Matinee prices apply before 4:00 PM where the theatre offers them.</p>
      {!onSale ? (
        <p className="mt-8 text-white/75">
          Tickets are not on sale for the next {SHOWTIME_WINDOW_DAYS} days. Released {formatRelease(movie.releaseDate)}.
        </p>
      ) : (
        <MovieShowtimeBlock
          row={row}
          onTryTomorrow={() => setQuery({ date: "tomorrow" })}
        />
      )}
      <p className="mt-4 text-sm">
        <Link
          to={`/movie-theatres/${theatre.marketSlug}/${theatre.slug}/showtimes?movie=${movie.id}${params.get("date") ? `&date=${params.get("date")}` : ""}`}
          className="text-[var(--c-link)]"
        >
          All movies at {theatreTitle(theatre.name)} ›
        </Link>
      </p>
    </div>
  );
}
