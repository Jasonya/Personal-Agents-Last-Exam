import { useState } from "react";
import { Link } from "react-router-dom";
import { formatLogo } from "../data/mediaCatalog.ts";
import { ratingFor } from "../data/pack3.ts";
import { brand } from "../brand.ts";
import type { BoardRow } from "../data/showtimes.ts";
import { formatMeta } from "../data/offerings.ts";
import { getTheatre } from "../data/theatres.ts";
import type { Movie, Showtime } from "../data/types.ts";
import { formatRuntime, formatTimeLower, money, ticketCents } from "../lib/utils.ts";
import { InfoIcon } from "./Icons.tsx";
import { MovieArt } from "./Poster.tsx";
import { RatingBadge, RatingInfo } from "./MovieCard.tsx";

function groupsFor(showtimes: Showtime[]) {
  const map = new Map<string, Showtime[]>();
  for (const show of showtimes) {
    const list = map.get(show.auditoriumId) ?? [];
    list.push(show);
    map.set(show.auditoriumId, list);
  }
  return [...map.entries()];
}

export function MovieShowtimeBlock({
  row,
  onTryTomorrow,
}: {
  row: BoardRow;
  onTryTomorrow?: () => void;
}) {
  const theatre = getTheatre(row.showtimes[0]?.theatreId ?? "");
  const [tip, setTip] = useState<string | null>(null);
  const groups = groupsFor(row.showtimes);
  return (
    <article id={`showtime-movie-${row.movie.id}`} className="border-b-8 border-[#2a2a2a] py-6">
      <div className="flex gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full">
          <MovieArt movie={row.movie} className="h-full w-full" />
        </div>
        <div>
          <h2 className="text-lg font-bold">
            <Link to={`/movies/${row.movie.slug}-${row.movie.id}`}>{row.movie.title}</Link>
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-1 text-xs uppercase">
            {formatRuntime(row.movie.runtimeMinutes) ? <span>{formatRuntime(row.movie.runtimeMinutes)}</span> : null}
            <RatingInfo rating={ratingFor(row.movie).rating} note={ratingFor(row.movie).note} />
            <span aria-hidden="true">|</span>
            <RatingBadge rating={ratingFor(row.movie).rating} />
          </p>
        </div>
      </div>
      {row.showtimes.length === 0 ? (
        <p className="mt-4 text-sm text-white/70">
          {row.emptyToday ? (
            <>
              No remaining showtimes today –{" "}
              <button type="button" className="text-[var(--c-link)]" onClick={onTryTomorrow}>
                Try Tomorrow ›
              </button>
            </>
          ) : (
            "No showtimes on this date."
          )}
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map(([auditoriumId, times]) => {
            const format = times[0]?.format ?? "standard";
            const meta = formatMeta[format];
            const auditorium = theatre?.auditoriums.find((item) => item.id === auditoriumId);
            const heading = meta.tagline
              ? `${meta.name.toUpperCase()} AT ${brand.shortName} ${meta.tagline}`
              : meta.name.toUpperCase();
            return (
              <section key={auditoriumId} aria-label={meta.name}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-bold uppercase">
                    {heading}{" "}
                    <button
                      type="button"
                      className="inline-flex align-middle"
                      aria-label={`About ${meta.name}`}
                      aria-expanded={tip === auditoriumId}
                      onClick={() => setTip((current) => (current === auditoriumId ? null : auditoriumId))}
                    >
                      <InfoIcon className="h-4 w-4" />
                    </button>
                  </h3>
                  {formatLogo(format) ? (
                    <img src={formatLogo(format)} alt="" className="h-8 w-auto max-w-[140px] bg-white px-1.5 py-0.5 object-contain" />
                  ) : meta.logo ? (
                    <span className="shrink-0 text-sm font-black tracking-widest text-white/80">{meta.logo}</span>
                  ) : null}
                </div>
                {tip === auditoriumId && (
                  <p className="mt-1 text-xs text-white/70">Sample format description for {meta.name}. Prices in this demo are not a quote from a theatre.</p>
                )}
                <p className="mt-1 text-xs text-white/60">{auditorium?.amenities.join(" · ")}</p>
                <ul className="mt-3 flex flex-wrap gap-3">
                  {times.map((show) => {
                    const label = formatTimeLower(new Date(show.startsAt));
                    return (
                      <li key={show.id} className="text-center">
                        <Link
                          to={`/showtimes/${show.id}/tickets`}
                          aria-label={`${label} ${meta.name}`}
                          className="inline-flex h-6 min-w-[66px] items-center justify-center rounded-full border-[1.5px] border-white px-2 text-[12px] leading-none hover:bg-white hover:text-black"
                        >
                          {label}
                        </Link>
                        <span className="mt-1 block text-[10px] text-white/80">{money(ticketCents("adult", show.format, show.discount))}</span>
                        <span className="block text-[9px] uppercase tracking-wide text-white/40">Generated</span>
                        {show.discount && (
                          <span className="mt-1 block text-[9px] tracking-wide text-white/60">Matinee</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function filterBoard(rows: BoardRow[], movieId: string | null, offering: string | null): BoardRow[] {
  return rows
    .filter((row) => !movieId || row.movie.id === movieId)
    .map((row) => {
      if (!offering) return row;
      const showtimes = row.showtimes.filter((show) => {
        if (offering === "premium") {
          return ["dolby", "dolby-3d", "imax", "imax-3d", "prime", "prime-3d", "reald-3d", "laser", "4dx", "xl", "gxl", "gdx", "screenx", "bigd", "open-caption"].includes(show.format);
        }
        return show.format === offering || row.movie.offerings.includes(offering);
      });
      return { ...row, showtimes };
    })
    .filter((row) => row.showtimes.length > 0 || (!offering && !movieId));
}

export function movieFromRow(row: BoardRow): Movie {
  return row.movie;
}
