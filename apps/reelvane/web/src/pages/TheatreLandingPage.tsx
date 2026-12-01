import { Link, useParams } from "react-router-dom";
import { theatreTitle } from "../brand.ts";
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
  const lead = ["72478", "79564", "84204", "77249", "85176", "82739", "83726", "81938"];
  const playing = movies
    .filter((movie) => movie.status === "now-playing")
    .slice()
    .sort((a, b) => {
      const rank = (id: string) => {
        const index = lead.indexOf(id);
        return index < 0 ? lead.length : index;
      };
      return rank(a.id) - rank(b.id);
    })
    .slice(0, 8);
  return (
    <div>
      <section className="relative flex h-[500px] items-center overflow-hidden">
        <img src="/amc/generated/theatre-exterior.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[center_60%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
        <div className="relative mx-auto w-full max-w-[1248px] px-4">
          <p className="max-w-xl text-xs text-white/80">Reserved seating · recliner auditoriums · {market.name}, {market.stateCode}</p>
          <h1 className="mt-2 text-4xl font-black tracking-[-0.03em] md:text-5xl">{theatreTitle(theatre.name)}</h1>
          <p className="mt-2 text-lg">Featuring heated signature recliners</p>
          <p className="mt-1 text-sm text-white/80">{theatre.address}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link to={`/movie-theatres/${market.slug}/${theatre.slug}/showtimes`} className={pillSolid}>Get Tickets</Link>
            <Link to="/food-and-drink" className={pillSolid}>Order Food & Drinks</Link>
          </div>
        </div>
      </section>
      <section className="bg-[#1a1464] py-8">
        <div className="mx-auto flex max-w-[1248px] items-end justify-between px-4">
          <h2 className="text-3xl font-black">Movies at this Theatre</h2>
          <p className="text-sm text-white/80">See it · Today</p>
        </div>
        <ul className="mt-6 flex gap-4 overflow-x-auto px-4">
          {playing.map((movie) => (
            <li key={movie.id} className="w-[220px] shrink-0"><MovieCard movie={movie} /></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
