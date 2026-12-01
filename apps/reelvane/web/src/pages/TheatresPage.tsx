import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { brand, theatreTitle } from "../brand.ts";
import { directoryMarkets } from "../data/directoryMarkets.ts";
import { getMarket, markets, theatres } from "../data/theatres.ts";
import { useTitle } from "../lib/useTitle.ts";

export function TheatresPage() {
  useTitle("Find a Theatre");
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"markets" | "states">("markets");
  const [note, setNote] = useState("");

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
    <div className="mx-auto max-w-[1248px] px-4 pb-8 pt-6">
      <h1 className="text-[2.25rem] font-black tracking-[-0.03em]">Find a Theatre</h1>
      <label className="relative mt-5 block" htmlFor="theatre-search">
        <span className="sr-only">City, state, or theatre name</span>
        <input
          id="theatre-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by City, Zip or Theatre"
          className="h-14 w-full rounded-md bg-[#2a2a2a] px-4 pr-12 text-base"
        />
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-white/70" aria-hidden="true">⌕</span>
      </label>
      <button
        type="button"
        className="mt-3 inline-flex items-center gap-2 text-sm text-[var(--c-link)]"
        onClick={() => {
          setNote("Using a sample location: Los Angeles.");
          navigate("/movie-theatres/los-angeles");
        }}
      >
        <span aria-hidden="true">⌖</span> Use Current Location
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
      <section className="mt-8" aria-labelledby="all-theatres">
        <div className="flex items-end justify-between border-b border-white">
          <h2 id="all-theatres" className="text-[1.75rem] font-black tracking-[-0.03em]">All Theatres</h2>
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
            <ul className="mt-4 columns-2 gap-x-8 sm:columns-4">
              {directoryMarkets.map((market) => (
                <li key={market.slug} className="mb-2 break-inside-avoid">
                  <Link to={getMarket(market.slug) ? `/movie-theatres/${market.slug}` : "/movie-theatres"} className="text-sm text-[var(--c-link)]">
                    {market.name} ›
                  </Link>
                </li>
              ))}
            </ul>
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
