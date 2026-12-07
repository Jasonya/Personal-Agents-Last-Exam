import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { theatreImage } from "../data/mediaCatalog.ts";
import { brand, theatreTitle } from "../brand.ts";
import { useApp } from "../context/AppState.tsx";
import { getMarket, markets, theatreHasOffering, theatresInMarket } from "../data/theatres.ts";
import { PremiumFilter } from "../components/Filters.tsx";
import { StarIcon } from "../components/Icons.tsx";
import { useTitle } from "../lib/useTitle.ts";

export function MarketPage() {
  const { market: marketSlug = "" } = useParams();
  const market = getMarket(marketSlug);
  useTitle(market ? `${brand.shortName} Theatres in ${market.name}` : "Theatres");
  const { currentTheatreId, setCurrentTheatre, favorites, toggleFavorite } = useApp();
  const [offering, setOffering] = useState<string | null>(null);
  const [tab, setTab] = useState<"markets" | "states">("markets");
  const theatres = theatresInMarket(marketSlug).filter((theatre) => !offering || theatreHasOffering(theatre, offering));

  if (!market) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">Market not found</h1>
        <Link to="/movie-theatres" className="text-[var(--c-link)]">All theatres</Link>
      </div>
    );
  }

  const states = [...new Set(markets.map((item) => item.state))].sort();

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8">
      <h1 className="text-4xl font-bold">{brand.shortName} Theatres in {market.name}</h1>
      <p className="mt-2 max-w-3xl text-sm text-white/60">Names, cities, and street addresses come from the public theatres sitemap. Screen formats are generated from the screen count in each name. They are not an official amenity list.</p>
      <div className="mt-4">
        <PremiumFilter value={offering} onChange={setOffering} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="h-[28rem] overflow-y-auto pr-2" aria-label={`${market.name} theatre list`}>
          {theatres.length === 0 && (
            <p className="text-sm text-white/70">
              {theatresInMarket(marketSlug).length === 0
                ? "No theatres in this demo market yet. Phase 2 can add them to the data file."
                : "No theatres match this filter."}
            </p>
          )}
          <ol className="space-y-4">
            {theatres.map((theatre, index) => {
              const current = currentTheatreId === theatre.id;
              const favorite = favorites.includes(theatre.id);
              return (
                <li key={theatre.id} className="border-b border-white/15 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <img src={theatreImage(theatre.id)} alt="" className="mb-3 h-28 w-full object-cover" />
                      <p className="text-xs text-white/40">{index + 1}</p>
                      <button
                        type="button"
                        className="text-xs font-bold tracking-wide text-[var(--c-link)]"
                        aria-pressed={current}
                        aria-label={current ? `${theatreTitle(theatre.name)} is the current theatre` : `Make ${theatreTitle(theatre.name)} the current theatre`}
                        onClick={() => setCurrentTheatre(theatre.id)}
                      >
                        {current ? "CURRENT" : "MAKE CURRENT"}
                      </button>
                      <h2 className="text-xl font-bold">{theatreTitle(theatre.name)}</h2>
                      <a href="#map" className="text-sm text-white/80">
                        {theatre.address} ›
                      </a>
                      <p className="mt-2 text-[11px] uppercase tracking-wide text-white/60">{theatre.featureTags.join(" | ")}</p>
                      <p className="mt-2 flex gap-4 text-sm">
                        <Link to={`/movie-theatres/${market.slug}/${theatre.slug}/showtimes`} className="text-[var(--c-link)]">
                          Showtimes ›
                        </Link>
                        <a href="#map" className="text-[var(--c-link)]">
                          Directions ›
                        </a>
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={favorite}
                      aria-label={favorite ? `Remove ${theatreTitle(theatre.name)} from favourites` : `Save ${theatreTitle(theatre.name)} as a favourite`}
                      className="text-[var(--c-link)]"
                      onClick={() => toggleFavorite(theatre.id)}
                    >
                      <StarIcon className="h-6 w-6" filled={favorite} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <aside id="map" className="min-h-80 bg-[#10141a] p-4" aria-label="Map placeholder">
          <h2 className="text-lg font-bold">Map</h2>
          <p className="mt-1 text-sm text-white/70">Map placeholder. Pins are approximate and no live map is loaded.</p>
          <img src={theatreImage(market.slug)} alt="" className="mt-4 h-56 w-full object-cover" />
          <svg viewBox="0 0 320 220" className="mt-4 w-full" role="img" aria-label={`Sample pins for ${market.name}`}>
            <rect width="320" height="220" fill="#1c2430" />
            {theatres.map((theatre, index) => {
              const x = 48 + (index % 3) * 90;
              const y = 48 + Math.floor(index / 3) * 64;
              return (
                <g key={theatre.id}>
                  <circle cx={x} cy={y} r="8" fill="#E31837" />
                  <text x={x + 14} y={y + 4} fill="#fff" fontSize="12">
                    {theatre.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </aside>
      </div>
      <section className="mt-12">
        <div className="flex items-end justify-between border-b border-white">
          <h2 className="text-2xl font-bold">All Theatres</h2>
          <div role="tablist" aria-label="Theatre directory">
            {(["markets", "states"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                className={`ml-4 pb-2 text-sm ${tab === item ? "border-b-2 border-white" : "text-white/70"}`}
                onClick={() => setTab(item)}
              >
                {item === "markets" ? "Markets" : "States"}
              </button>
            ))}
          </div>
        </div>
        {tab === "markets" ? (
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {markets.map((item) => (
              <li key={item.slug}>
                <Link to={`/movie-theatres/${item.slug}`} className="text-sm text-[var(--c-link)]">
                  {item.name}, {item.stateCode} ›
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          states.map((state) => (
            <div key={state} className="mt-4">
              <h3 className="font-bold">{state}</h3>
              <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {markets.filter((item) => item.state === state).map((item) => (
                  <li key={item.slug}>
                    <Link to={`/movie-theatres/${item.slug}`} className="text-sm text-[var(--c-link)]">{item.name} ›</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
