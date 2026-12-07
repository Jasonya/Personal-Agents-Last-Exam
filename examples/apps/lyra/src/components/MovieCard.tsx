import { useState } from "react";
import { Link } from "react-router-dom";
import { moviePath } from "../data/movies.ts";
import { ratingFor, trailerFor } from "../data/pack3.ts";
import type { Movie } from "../data/types.ts";
import { paintClass } from "../lib/paint.ts";
import { compactRating, formatRelease, formatRuntime, ratingBlurb } from "../lib/utils.ts";
import { InfoIcon } from "./Icons.tsx";
import { Modal, pillSolid } from "./Modal.tsx";
import { MovieArt } from "./Poster.tsx";
import { TrailerBody } from "./SiteChrome.tsx";

export function RatingBadge({ rating }: { rating: string }) {
  const tone =
    rating === "R" ? "#c62828" : rating === "PG" ? "#00897b" : rating === "G" ? "#2e7d32" : "#1565c0";
  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${paintClass({ background: tone })}`}
    >
      {compactRating(rating)}
    </span>
  );
}

export function RatingInfo({ rating, note }: { rating: string; note?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="inline-flex"
        aria-expanded={open}
        aria-label={`About the ${rating} rating`}
        onClick={() => setOpen((value) => !value)}
      >
        <InfoIcon className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span role="tooltip" className="absolute left-0 top-6 z-20 w-56 bg-[#15181b] p-2 text-left text-xs normal-case text-white shadow-lg">
          {ratingBlurb(rating)}
          {note ? ` ${note}` : ""}
        </span>
      )}
    </span>
  );
}

export function MovieCard({ movie }: { movie: Movie }) {
  const path = moviePath(movie);
  const shown = ratingFor(movie);
  const trailer = trailerFor(movie);
  const [trailerOpen, setTrailerOpen] = useState(false);
  return (
    <article className="flex h-full flex-col">
      <Link to={path} aria-label={`${movie.title} details`} className="block">
        <div className={movie.goldFrame ? "border-[3px] border-[var(--c-gold)]" : undefined}>
          <div className="relative aspect-[2/3] overflow-hidden bg-black">
            <MovieArt movie={movie} className="absolute inset-0 h-full w-full" />
            {!movie.poster && (
              <>
                <p aria-hidden="true" className="absolute inset-x-2 bottom-2 text-sm font-extrabold leading-tight">
                  {movie.title}
                </p>
                <span aria-hidden="true" className="absolute left-2 top-2 text-[10px] font-semibold tracking-widest text-white/70">
                  SAMPLE
                </span>
              </>
            )}
          </div>
        </div>
      </Link>
      <h3 className="mt-2 text-sm font-bold leading-tight">
        <Link to={path}>{movie.title}</Link>
      </h3>
      <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] uppercase">
        {formatRuntime(movie.runtimeMinutes) ? <span>{formatRuntime(movie.runtimeMinutes)}</span> : null}
        <RatingInfo rating={shown.rating} note={shown.note} />
        <span aria-hidden="true">|</span>
        <RatingBadge rating={shown.rating} />
        {shown.unconfirmed ? <span className="normal-case text-white/50">unconfirmed</span> : null}
      </p>
      <p className="mt-1 text-[11px] text-[var(--c-muted)]">Released {formatRelease(movie.releaseDate)}</p>
      <Link to={`${path}/showtimes`} aria-label={`Get Tickets for ${movie.title}`} className={`${pillSolid} mt-3 w-full`}>
        Get Tickets
      </Link>
      {trailer ? (
        <button type="button" className="mt-2 text-sm text-[var(--c-link)]" onClick={() => setTrailerOpen(true)}>
          Trailer
        </button>
      ) : null}
      {trailerOpen && trailer ? (
        <Modal title={trailer.videoTitle} onClose={() => setTrailerOpen(false)}>
          <TrailerBody title={movie.title} youtubeId={trailer.youtubeId} />
        </Modal>
      ) : null}
    </article>
  );
}
