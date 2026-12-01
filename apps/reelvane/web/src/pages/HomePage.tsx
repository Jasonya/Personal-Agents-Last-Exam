import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { brand, brandify } from "../brand.ts";
import { appImages, homeHero, homePromos } from "../data/amcMedia.ts";
import { isEventListing, movies } from "../data/movies.ts";
import type { MovieStatus } from "../data/types.ts";
import { useTitle } from "../lib/useTitle.ts";
import { MovieCard } from "../components/MovieCard.tsx";

const tabs: { id: MovieStatus; label: string }[] = [
  { id: "now-playing", label: "Now Playing" },
  { id: "event", label: "Events" },
  { id: "coming-soon", label: "Coming Soon" },
];

export function HomePage() {
  useTitle("");
  const opening = Math.max(0, homeHero.findIndex((item) => item.headline.startsWith("Join the Magical Journey")));
  const [slide, setSlide] = useState(opening);
  const [paused, setPaused] = useState(true);
  const [tab, setTab] = useState<MovieStatus>("now-playing");
  const scroller = useRef<HTMLDivElement>(null);
  const slides = homeHero;

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setSlide((index) => (index + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const lead = ["82739", "84204", "72478", "79564", "77249"];
  const visible = movies
    .filter((movie) => (tab === "event" ? isEventListing(movie) : movie.status === tab))
    .slice()
    .sort((a, b) => {
      const rank = (id: string) => {
        const index = lead.indexOf(id);
        return index < 0 ? lead.length : index;
      };
      return rank(a.id) - rank(b.id);
    })
    .slice(0, 16);

  return (
    <div>
      <section aria-roledescription="carousel" aria-label="Promotions" className="relative overflow-hidden bg-black text-white">
        <div className="overflow-hidden">
          <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${slide * 100}%)` }}>
            {slides.map((item, index) => (
              <article key={item.image} className="relative h-[450px] w-full shrink-0" aria-hidden={index !== slide} inert={index !== slide}>
                <img src={item.image} alt="" className="absolute inset-0 hidden h-full w-full object-cover object-right md:block" />
                <img src={item.mobileImage ?? item.image} alt="" className="absolute inset-0 h-full w-full object-cover md:hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-black via-black/55 to-transparent" />
                <div className="relative mx-auto flex h-full w-full max-w-[1248px] items-end px-4 pb-16">
                  <div className="grid w-full gap-2 md:w-[60%]">
                    {item.kicker ? <p className="text-sm font-semibold uppercase tracking-wide">{brandify(item.kicker)}</p> : null}
                    <h2 className="text-balance text-[2.25rem] font-black leading-[1.25] tracking-[-0.03em]">{brandify(item.headline)}</h2>
                    <p className="max-w-xl text-base leading-normal text-white/90">{brandify(item.subtext)}</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      <Link
                        to={item.cta.href}
                        className={item.cta.tone === "white"
                          ? "inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-bold text-black md:text-base"
                          : "inline-flex h-12 items-center rounded-full bg-[var(--c-red)] px-6 text-sm font-bold text-white md:text-base"}
                      >
                        {item.cta.label}
                      </Link>
                      {item.secondaryCta ? (
                        <Link to={item.secondaryCta.href} className="inline-flex h-12 items-center rounded-full px-6 text-sm font-bold text-white ring-2 ring-white md:text-base">
                          {item.secondaryCta.label}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
          <button type="button" className="pointer-events-auto px-2 text-2xl" aria-label="Previous slide" onClick={() => setSlide((index) => (index - 1 + slides.length) % slides.length)}>
            ‹
          </button>
          <div className="pointer-events-auto flex gap-2">
            {slides.map((item, index) => (
              <button
                key={item.image}
                type="button"
                aria-label={`Show slide ${index + 1}`}
                aria-current={index === slide}
                className={`h-2.5 w-2.5 rounded-full ${index === slide ? "bg-white" : "border border-white"}`}
                onClick={() => setSlide(index)}
              />
            ))}
          </div>
          <button type="button" className="pointer-events-auto px-2 text-2xl" aria-label="Next slide" onClick={() => setSlide((index) => (index + 1) % slides.length)}>
            ›
          </button>
        </div>
        <button
          type="button"
          className="absolute bottom-2 right-4 z-10 rounded-full bg-black/60 p-2"
          aria-pressed={paused}
          aria-label={paused ? "Play carousel" : "Pause carousel"}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? "▶" : "❚❚"}
        </button>
      </section>

      <section className="mx-auto max-w-[1248px] px-4" aria-labelledby="movies-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-white pb-2 pt-8">
          <h2 id="movies-heading" className="text-[2.25rem] font-black leading-[1.25] tracking-[-0.03em]">
            Movies at {brand.shortName}
          </h2>
          <div role="tablist" aria-label="Movie lists" className="flex items-center gap-3 text-base font-semibold">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? "underline decoration-2 underline-offset-8" : "text-white/80"}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="relative min-h-[420px] py-8">
        <button
          type="button"
          aria-label="Previous movies"
          className="absolute left-0 top-1/3 z-10 hidden rounded bg-[#3a3a3a] p-4 text-2xl md:block"
          onClick={() => scroller.current?.scrollBy({ left: -720, behavior: "smooth" })}
        >
          ‹
        </button>
        <div ref={scroller} className="no-scrollbar flex gap-[5px] overflow-x-auto">
          {visible.map((movie) => (
            <div key={movie.id} className="w-[358px] shrink-0 px-10">
              <MovieCard movie={movie} />
            </div>
          ))}
        </div>
        <button
          type="button"
          aria-label="Next movies"
          className="absolute right-0 top-1/3 z-10 hidden rounded bg-[#3a3a3a] p-4 text-2xl md:block"
          onClick={() => scroller.current?.scrollBy({ left: 720, behavior: "smooth" })}
        >
          ›
        </button>
      </div>
      <section className="bg-[#1b2730]" aria-label="Mobile app">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-8 sm:flex-row">
          <Link to="/mobile-app" className="shrink-0 bg-white p-2">
            <img src={appImages[1]} alt="QR code to download the app" className="h-28 w-28" />
          </Link>
          <Link to="/mobile-app" className="shrink-0">
            <img src={appImages[0]} alt="App icon" className="h-24 w-24 object-contain" />
          </Link>
          <div>
            <p className="text-lg font-bold">Going to the movies is easier with the app.</p>
            <p className="mt-1 text-sm text-white/75">Scan the code or open the app page. Showtimes, food, and tickets stay on this device.</p>
          </div>
        </div>
        <Link to="/popcorn-pass" className="mx-auto block max-w-5xl px-4 pb-8">
          <img src={appImages[2]} alt="Popcorn Pass" className="w-full object-contain" />
        </Link>
      </section>

      <div className="mx-auto grid max-w-[1200px] gap-4 px-4 py-8 md:grid-cols-2">
        {homePromos.map((src, index) => (
          <Link key={src} to={index % 2 === 0 ? "/offers" : "/food-and-drink"} className="block overflow-hidden">
            <img src={src} alt={`Promotion ${index + 1}`} className="h-56 w-full object-cover" />
          </Link>
        ))}
      </div>
      <p className="mx-auto max-w-[1100px] px-4 py-8 text-center">
        <Link to="/offers" className="text-[var(--c-link)]">
          See More Offers & Promotions
        </Link>
      </p>
    </div>
  );
}
