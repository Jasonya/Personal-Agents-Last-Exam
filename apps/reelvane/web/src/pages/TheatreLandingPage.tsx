import { Link, useParams } from "react-router-dom";
import { brand, theatreTitle } from "../brand.ts";
import { MovieCard } from "../components/MovieCard.tsx";
import { movies } from "../data/movies.ts";
import { getMarket, getTheatre } from "../data/theatres.ts";
import { useTitle } from "../lib/useTitle.ts";
import { pillSolid } from "../components/Modal.tsx";

export function TheatreLandingPage() {
  const { market: marketSlug = "", theatre: theatreSlug = "" } = useParams();
  const theatre = getTheatre(theatreSlug);
  const market = getMarket(marketSlug);
  useTitle(theatre ? theatreTitle(theatre.name) : "Theatre");
  if (!theatre || !market || theatre.marketSlug !== market.slug) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold">Theatre not found</h1>
        <Link to="/movie-theatres" className="text-[var(--c-link)]">Find a theatre</Link>
      </div>
    );
  }
  const playing = movies.filter((movie) => movie.status === "now-playing").slice(0, 8);
  return (
    <div>
      <section className="bg-gradient-to-br from-[#1a1208] via-[#3a2410] to-black px-4 py-16">
        <div className="mx-auto grid max-w-[1100px] items-center gap-8 md:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/60">{market.name}, {market.stateCode}</p>
            <h1 className="mt-2 text-4xl font-bold md:text-5xl">{theatreTitle(theatre.name)}</h1>
            <p className="mt-3 max-w-xl text-sm text-white/80">{theatre.address}</p>
            <p className="mt-2 text-sm text-white/60">{theatre.auditoriums.length} auditoriums · reserved seating</p>
            <Link to={`/movie-theatres/${market.slug}/${theatre.slug}/showtimes`} className={`${pillSolid} mt-6`}>Get Tickets</Link>
          </div>
          <svg viewBox="0 0 480 280" className="w-full" role="img" aria-label="Theatre exterior">
            <rect width="480" height="280" rx="16" fill="#120c08" />
            <rect x="40" y="70" width="400" height="160" fill="#2a2118" />
            <rect x="70" y="100" width="90" height="70" fill="#6ec8ff" />
            <rect x="180" y="100" width="120" height="90" fill="#101820" />
            <text x="240" y="152" textAnchor="middle" fill="#f5e6c8" fontSize="18" fontWeight="700">{brand.shortName}</text>
            <rect x="320" y="100" width="90" height="70" fill="#6ec8ff" />
            <rect x="150" y="190" width="180" height="40" fill="#5a4030" />
          </svg>
        </div>
      </section>
      <section className="mx-auto max-w-[1100px] px-4 py-10">
        <h2 className="text-2xl font-bold">Now playing</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {playing.map((movie) => (
            <li key={movie.id}><MovieCard movie={movie} /></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
