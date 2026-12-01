import { Link, useSearchParams } from "react-router-dom";
import { brand, brandify } from "../brand.ts";
import { isEventListing, movies } from "../data/movies.ts";
import type { Movie, MovieList, MovieStatus } from "../data/types.ts";
import { PremiumFilter, Dropdown } from "../components/Filters.tsx";
import { MovieCard } from "../components/MovieCard.tsx";
import { movieMatchesList, movieMatchesOffering } from "../lib/filters.ts";
import { useTitle } from "../lib/useTitle.ts";

const lists: { id: MovieList; label: string }[] = [
  { id: "featured", label: "Featured Movies" },
  { id: "artisan", label: "Artisan Films" },
  { id: "sensory", label: "Sensory Friendly Films" },
];

const tabs: { id: MovieStatus; label: string; param: string }[] = [
  { id: "now-playing", label: "Now Playing", param: "now-playing" },
  { id: "event", label: "Events", param: "events" },
  { id: "coming-soon", label: "Coming Soon", param: "coming-soon" },
];

function tabFromParam(value: string | null): MovieStatus {
  if (value === "events") return "event";
  if (value === "coming-soon") return "coming-soon";
  return "now-playing";
}

function listFromParam(value: string | null): MovieList {
  if (value === "artisan" || value === "sensory") return value;
  return "featured";
}

function sortFromParam(value: string | null): "featured" | "release" | "title" {
  if (value === "release" || value === "title") return value;
  return "featured";
}

function sortMovies(rows: Movie[], sort: "featured" | "release" | "title", tab: MovieStatus): Movie[] {
  if (sort === "featured") return rows;
  const copy = [...rows];
  if (sort === "title") {
    copy.sort((a, b) => a.title.localeCompare(b.title) || a.releaseDate.localeCompare(b.releaseDate));
    return copy;
  }
  const direction = tab === "coming-soon" ? 1 : -1;
  copy.sort((a, b) => a.releaseDate.localeCompare(b.releaseDate) * direction || a.title.localeCompare(b.title));
  return copy;
}

export function MoviesPage() {
  useTitle(`Movies at ${brand.shortName}`);
  const [params, setParams] = useSearchParams();
  const tab = tabFromParam(params.get("tab"));
  const list = listFromParam(params.get("list"));
  const offering = params.get("offering");
  const sort = sortFromParam(params.get("sort"));
  const query = (params.get("q") ?? "").trim().toLowerCase();
  const parsedPage = Number(params.get("p") ?? "1");
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
  const listLabel = lists.find((item) => item.id === list)?.label ?? "Featured Movies";

  function update(next: Record<string, string | null>) {
    const draft = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (!value) draft.delete(key);
      else draft.set(key, value);
    }
    setParams(draft);
  }

  const shown = sortMovies(
    movies.filter(
      (movie) =>
        (tab === "event" ? isEventListing(movie) : movie.status === tab) &&
        movieMatchesList(movie, list) &&
        movieMatchesOffering(movie, offering) &&
        (!query || `${movie.title} ${movie.slug}`.toLowerCase().includes(query)),
    ),
    sort,
    tab,
  );
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const safePage = Math.min(requestedPage, pageCount);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8">
      <h1 className="text-4xl font-bold">Movies at {brand.shortName}</h1>
      <label className="mt-4 block text-sm" htmlFor="movie-search">
        Search movies
        <input
          id="movie-search"
          value={params.get("q") ?? ""}
          placeholder="Search by title"
          className="mt-1 w-full max-w-md border border-white/20 bg-black px-3 py-2"
          onChange={(event) => update({ q: event.target.value.trim() ? event.target.value : null, p: null })}
        />
      </label>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-b border-white">
        <h2 className="text-2xl font-bold">
          <Dropdown
            label={<span>{listLabel}</span>}
          >
            {lists.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className="block w-full px-4 py-2 text-left hover:bg-white/10"
                onClick={() => update({ list: item.id === "featured" ? null : item.id, p: null })}
              >
                {item.label}
              </button>
            ))}
          </Dropdown>
        </h2>
        <div role="tablist" aria-label="Movie lists" className="flex gap-4 text-sm">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`pb-2 ${tab === item.id ? "border-b-2 border-white font-bold" : "text-white/70"}`}
              onClick={() => update({ tab: item.param === "now-playing" ? null : item.param, p: null })}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <PremiumFilter value={offering} onChange={(id) => update({ offering: id, p: null })} />
        <label className="text-sm">
          Sort
          <select
            aria-label="Sort movies"
            className="ml-2 bg-black py-1"
            value={sort}
            onChange={(event) => update({ sort: event.target.value === "featured" ? null : event.target.value, p: null })}
          >
            <option value="featured">Featured</option>
            <option value="release">Release date</option>
            <option value="title">A–Z</option>
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="mt-10 text-white/70">
          {offering === "private-rentals" ? (
            <>
              Private theatre rentals are arranged by location.{" "}
              <Link to="/movie-theatres" className="text-[var(--c-link)]">
                Find a theatre
              </Link>
              .
            </>
          ) : (
            query ? `No movies match “${params.get("q") ?? ""}”.` : "No movies match these filters."
          )}
        </p>
      ) : (
        <>
          <p className="mt-6 text-sm text-white/70">
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, shown.length)} of {shown.length}
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-[10px] sm:grid-cols-3 lg:grid-cols-5">
            {shown.slice((safePage - 1) * pageSize, safePage * pageSize).map((movie) => (
              <li key={movie.id}>
                <MovieCard movie={movie} />
              </li>
            ))}
          </ul>
          <nav className="mt-6 flex items-center justify-center gap-4 text-sm" aria-label="Movie pages">
            <button type="button" disabled={safePage <= 1} onClick={() => update({ p: safePage <= 2 ? null : String(safePage - 1) })}>
              Previous page
            </button>
            <span>
              Page {safePage} of {pageCount}
            </span>
            <button type="button" disabled={safePage >= pageCount} onClick={() => update({ p: String(safePage + 1) })}>
              Next page
            </button>
          </nav>
        </>
      )}
      <p className="sr-only">{brandify("Movies grid")}</p>
    </div>
  );
}
