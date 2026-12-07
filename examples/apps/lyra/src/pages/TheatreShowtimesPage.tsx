import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { theatreTitle } from "../brand.ts";
import { offerings } from "../data/offerings.ts";
import { getMovie, movies } from "../data/movies.ts";
import { boardForTheatre } from "../data/showtimes.ts";
import { getMarket, getTheatre, theatres } from "../data/theatres.ts";
import { brandify } from "../brand.ts";
import { dateToParam, dateWindow, dayMenuLabel, formatRuntime, resolveDateParam } from "../lib/utils.ts";
import { useTitle } from "../lib/useTitle.ts";
import { audienceIcon, criticsIcon, theatreImage } from "../data/mediaCatalog.ts";
import { ratingFor, trailerFor } from "../data/pack3.ts";
import { MovieArt } from "../components/Poster.tsx";
import { CalendarIcon, CloseIcon, PinIcon, PlayIcon } from "../components/Icons.tsx";
import { Modal } from "../components/Modal.tsx";
import { filterBoard, MovieShowtimeBlock } from "../components/ShowtimeBoard.tsx";
import { RewardsBanner, TrailerBody } from "../components/SiteChrome.tsx";
import { useApp } from "../context/AppState.tsx";
import type { Movie } from "../data/types.ts";

export function TheatreShowtimesPage() {
  const { virtualNow } = useApp();
  const now = useMemo(() => new Date(virtualNow), [virtualNow]);
  const { market: marketSlug = "", theatre: theatreSlug = "" } = useParams();
  const theatre = getTheatre(theatreSlug);
  const market = getMarket(marketSlug);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const movieId = params.get("movie");
  const offering = params.get("premium");
  const [activeId, setActiveId] = useState<string | null>(movieId);
  const [trailer, setTrailer] = useState<Movie | null>(null);
  useTitle(theatre ? `${theatreTitle(theatre.name)} Showtimes` : "Showtimes");

  const dateKey = params.get("date") ?? "";
  const rows = useMemo(
    () => (theatre ? filterBoard(boardForTheatre(theatre, resolveDateParam(dateKey, now), now), movieId, offering) : []),
    [theatre, dateKey, movieId, offering, now],
  );
  const [page, setPage] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [dateKey, movieId, offering, theatre?.id]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = rows.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const active = pageRows.find((row) => row.movie.id === activeId)?.movie ?? pageRows[0]?.movie ?? rows[0]?.movie ?? getMovie(movieId ?? "");

  useEffect(() => {
    const nodes = pageRows.map((row) => document.getElementById(`showtime-movie-${row.movie.id}`)).filter((node): node is HTMLElement => !!node);
    if (nodes.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visible?.target.id.replace("showtime-movie-", "");
        if (id) setActiveId(id);
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0.2, 0.5] },
    );
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [pageRows.map((row) => row.movie.id).join("|"), dateKey, offering, movieId]);

  if (!theatre || !market || theatre.marketSlug !== market.slug) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Theatre not found</h1>
        <Link to="/movie-theatres" className="text-[var(--c-link)]">Find a theatre</Link>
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

  const nearby = theatres.filter((item) => item.marketSlug === theatre.marketSlug);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="sticky top-0 z-40 bg-black">
        <div className="grid grid-cols-[40px_1fr_40px] items-center px-3 py-3">
          <button type="button" aria-label="Back" onClick={() => navigate(`/movie-theatres/${market.slug}`)}>‹</button>
          <h1 className="text-center font-semibold">Showtimes</h1>
          <Link to="/" aria-label="Close showtimes" className="justify-self-end"><CloseIcon className="h-5 w-5" /></Link>
        </div>
        <div className="flex flex-wrap gap-2 border-y border-white/10 px-3 py-2 text-sm">
          <label className="inline-flex items-center gap-1">
            <PinIcon className="h-4 w-4" />
            <select
              aria-label="Theatre"
              className="bg-black"
              value={theatre.id}
              onChange={(event) => {
                if (event.target.value === "__change") {
                  navigate("/movie-theatres");
                  return;
                }
                const next = getTheatre(event.target.value);
                if (!next) return;
                navigate(`/movie-theatres/${next.marketSlug}/${next.slug}/showtimes?${params.toString()}`);
              }}
            >
              {nearby.map((item) => (
                <option key={item.id} value={item.id}>{theatreTitle(item.name)}</option>
              ))}
              <option value="__change">Change Location…</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-1">
            <CalendarIcon className="h-4 w-4" />
            <select
              aria-label="Date"
              className="bg-black"
              value={params.get("date") ?? ""}
              onChange={(event) => setQuery({ date: event.target.value || null })}
            >
              {dateWindow(now).map((date) => {
                const value = dateToParam(date, now) ?? "";
                return (
                  <option key={date.toISOString()} value={value}>
                    {dayMenuLabel(date, now)}
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            <select aria-label="Movie" className="bg-black" value={movieId ?? ""} onChange={(event) => setQuery({ movie: event.target.value || null })}>
              <option value="">All Movies</option>
              {movies.map((movie) => (
                <option key={movie.id} value={movie.id}>{movie.title}</option>
              ))}
            </select>
          </label>
          <label>
            <select aria-label="Premium Offerings" className="bg-black" value={offering ?? ""} onChange={(event) => setQuery({ premium: event.target.value || null })}>
              <option value="">Premium Offerings</option>
              {offerings.map((item) => (
                <option key={item.id} value={item.id}>{brandify(item.label)}</option>
              ))}
            </select>
          </label>
        </div>
        <RewardsBanner />
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <img src={theatreImage(theatre.id)} alt="" className="mt-4 h-40 w-full object-cover" />
          <p className="py-3 text-sm text-white/70">Movies start 25-30 minutes after showtime. Showtimes and prices are generated for this research clone. They are not a live schedule.</p>
          {rows.length === 0 && <p className="text-sm text-white/70">No showtimes match these filters.</p>}
          {pageRows.map((row) => (
            <MovieShowtimeBlock key={row.movie.id} row={row} onTryTomorrow={() => setQuery({ date: "tomorrow" })} />
          ))}
          {pageCount > 1 && (
            <nav className="flex items-center justify-center gap-4 py-4 text-sm" aria-label="Showtime pages">
              <button type="button" disabled={safePage <= 0} onClick={() => setPage(safePage - 1)}>Previous page</button>
              <span>Page {safePage + 1} of {pageCount}</span>
              <button type="button" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next page</button>
            </nav>
          )}
        </div>
        <aside className="hidden lg:block" aria-label="Selected movie">
          <div className="sticky top-36">
            {active && (
              <div>
                <button type="button" className="relative block w-full" aria-label={`Play trailer for ${active.title}`} onClick={() => setTrailer(active)}>
                  <MovieArt movie={active} seed={`${active.id}-trailer`} className="aspect-video w-full" />
                  <PlayIcon className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2" />
                </button>
                <h2 className="mt-3 text-xl font-bold">{active.title}</h2>
                <p className="text-sm">{[formatRuntime(active.runtimeMinutes), ratingFor(active).rating].filter(Boolean).join(" | ")}</p>
                <Link to={`/movies/${active.slug}-${active.id}`} className="mt-2 inline-block text-sm text-[var(--c-link)]">
                  Movie Info ›
                </Link>
                <div className="mt-4 flex gap-4 text-sm">
                  <p className="inline-flex items-center gap-2"><img src={criticsIcon} alt="" className="h-6 w-6 object-contain" /><span className="font-bold">{active.criticsScore ?? "—"}%</span> <span className="text-white/60">Critics</span></p>
                  <p className="inline-flex items-center gap-2"><img src={audienceIcon} alt="" className="h-6 w-6 object-contain" /><span className="font-bold">{active.audienceScore ?? "—"}%</span> <span className="text-white/60">Audience</span></p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
      {trailer && (
        <Modal title={`Trailer: ${trailer.title}`} onClose={() => setTrailer(null)}>
          <TrailerBody title={trailer.title} youtubeId={trailerFor(trailer)?.youtubeId} />
        </Modal>
      )}
    </div>
  );
}
