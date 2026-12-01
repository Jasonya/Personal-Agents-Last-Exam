import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { brand, theatreTitle } from "../brand.ts";
import { getMarket, markets, theatres } from "../data/theatres.ts";
import { useTitle } from "../lib/useTitle.ts";

export function TheatresPage() {
  useTitle("Find a Theatre");
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"markets" | "states">("markets");
  const [note, setNote] = useState("");
  const [showAllMarkets, setShowAllMarkets] = useState(false);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return theatres.filter((theatre) => {
      const market = getMarket(theatre.marketSlug);
      const hay = `${theatreTitle(theatre.name)} ${theatre.city} ${theatre.zip} ${theatre.address} ${market?.name ?? ""}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [query]);

  const states = [...new Set(markets.map((market) => market.state))].sort();

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8">
      <h1 className="text-4xl font-bold">Find a Theatre</h1>
      <p className="mt-2 max-w-3xl text-sm text-white/60">Locations are the public theatre list. Formats shown on each theatre are generated from its screen count.</p>
      <label className="mt-6 block text-sm" htmlFor="theatre-search">
        City, state, or theatre name
        <input
          id="theatre-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try Chicago or 60601"
          className="mt-2 w-full border border-white/20 bg-black px-4 py-3 text-base"
        />
      </label>
      <button
        type="button"
        className="mt-3 text-sm text-[var(--c-link)]"
        onClick={() => {
          setNote("Using a sample location: Los Angeles.");
          navigate("/movie-theatres/los-angeles");
        }}
      >
        Use Current Location
      </button>
      {note && <p className="mt-2 text-sm text-white/70">{note}</p>}
      {query.trim() && (
        <ul className="mt-4 divide-y divide-white/10">
          {matches.length === 0 && <li className="py-3 text-sm text-white/70">No theatres match that search.</li>}
          {matches.map((theatre) => (
            <li key={theatre.id} className="py-3">
              <Link to={`/movie-theatres/${theatre.marketSlug}/${theatre.slug}`} className="font-semibold text-[var(--c-link)]">
                {theatreTitle(theatre.name)}
              </Link>
              <p className="text-sm text-white/70">{theatre.address}</p>
            </li>
          ))}
        </ul>
      )}
      <section className="mt-10" aria-labelledby="all-theatres">
        <div className="flex items-end justify-between border-b border-white">
          <h2 id="all-theatres" className="text-2xl font-bold">All Theatres</h2>
          <div role="tablist" aria-label="Theatre directory">
            {(["markets", "states"] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                className={`ml-4 pb-2 text-sm ${tab === item ? "border-b-2 border-white font-bold" : "text-white/70"}`}
                onClick={() => setTab(item)}
              >
                {item === "markets" ? "Markets" : "States"}
              </button>
            ))}
          </div>
        </div>
        {tab === "markets" ? (
          <>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
              {(showAllMarkets ? [...markets].sort((a, b) => a.name.localeCompare(b.name)) : [...markets].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 48)).map((market) => (
                <li key={market.slug}>
                  <Link to={`/movie-theatres/${market.slug}`} className="text-sm text-[var(--c-link)]">
                    {market.name}, {market.stateCode} ›
                  </Link>
                </li>
              ))}
            </ul>
            {markets.length > 48 && (
              <button type="button" className="mt-4 text-sm text-[var(--c-link)]" onClick={() => setShowAllMarkets((value) => !value)}>
                {showAllMarkets ? "Show fewer markets" : `Show all ${markets.length} markets`}
              </button>
            )}
          </>
        ) : (
          <div className="mt-4 space-y-6">
            {states.map((state) => (
              <section key={state}>
                <h3 className="font-bold">{state}</h3>
                <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {markets
                    .filter((market) => market.state === state)
                    .map((market) => (
                      <li key={market.slug}>
                        <Link to={`/movie-theatres/${market.slug}`} className="text-sm text-[var(--c-link)]">
                          {market.name} ›
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
      <p className="sr-only">{brand.name}</p>
    </div>
  );
}
