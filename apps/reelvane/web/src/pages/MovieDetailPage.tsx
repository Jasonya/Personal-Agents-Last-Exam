import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { foodImages, homePromos, stubBanners } from "../data/amcMedia.ts";
import { brand } from "../brand.ts";
import { getMovieByRoute, moviePath } from "../data/movies.ts";
import { ratingFor, trailerFor } from "../data/pack3.ts";
import { compactRating, formatRelease, formatRuntime } from "../lib/utils.ts";
import { useTitle } from "../lib/useTitle.ts";
import { Modal, pillOutline, pillSolid } from "../components/Modal.tsx";
import { RatingBadge } from "../components/MovieCard.tsx";
import { TrailerBody } from "../components/SiteChrome.tsx";

export function MovieDetailPage() {
  const { slugId = "" } = useParams();
  const movie = getMovieByRoute(slugId);
  useTitle(movie?.title ?? "Movie");
  const [trailer, setTrailer] = useState(false);
  const [still, setStill] = useState<number | null>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const node = document.getElementById("movie-hero");
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [slugId]);

  if (!movie) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-3xl font-bold">Movie not found</h1>
        <Link to="/movies" className="mt-4 inline-block text-[var(--c-link)]">
          Back to movies
        </Link>
      </div>
    );
  }

  const tickets = `${moviePath(movie)}/showtimes`;
  const genre = movie.genres[0]?.toUpperCase() ?? "";
  const backdrop = movie.hero || movie.stills?.[0];
  const typeTile = !backdrop && movie.posterStyle === "type";
  const runtimeLabel = formatRuntime(movie.runtimeMinutes);
  const shown = ratingFor(movie);
  const clip = trailerFor(movie);

  return (
    <article>
      <section id="movie-hero" className={typeTile ? "bg-black px-4 py-10 text-center" : "relative h-[290px] overflow-hidden xl:h-[420px]"}>
        {backdrop ? (
          <img src={backdrop} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : typeTile ? (
          <img src={movie.poster} alt="" className="mx-auto h-[460px] w-auto max-w-full" />
        ) : (
          <img src={movie.poster} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-md" />
        )}
        {!typeTile && <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/20" />}
        <h1 className={typeTile ? "mt-6 text-4xl font-extrabold tracking-wide md:text-5xl" : "absolute left-1/2 top-[28%] -translate-x-1/2 text-center text-4xl font-extrabold tracking-wide md:text-6xl"}>
          {movie.title}
        </h1>
        <div className={typeTile ? "mt-5 flex justify-center gap-3" : "absolute inset-x-0 bottom-6 flex justify-center gap-3"}>
          <Link to={tickets} aria-label={`Get Tickets for ${movie.title}`} className={pillSolid}>
            Get Tickets
          </Link>
          {clip ? (
            <button type="button" className={pillOutline} onClick={() => setTrailer(true)}>
              Watch Trailer
            </button>
          ) : null}
        </div>
      </section>
      <p className="mx-4 my-4 rounded-md bg-gradient-to-r from-[#1565e0] via-[#3f51b5] to-[#7b1fa2] px-4 py-3 text-center text-sm font-bold uppercase tracking-wide">
        {[runtimeLabel, shown.rating, formatRelease(movie.releaseDate), genre].filter(Boolean).join(" | ")}
      </p>
      {shown.unconfirmed ? (
        <p className="mb-2 text-center text-xs text-white/60">{shown.note}</p>
      ) : null}
      {movie.amcUrl ? (
        <p className="mb-2 text-center text-sm">
          <a href={movie.amcUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--c-link)]">
            Full details on AMC
          </a>
        </p>
      ) : null}
      {stuck && (
        <div className="sticky z-30 border-y border-white/10 bg-black/95" style={{ top: "var(--header-h)" }}>
          <div className="mx-auto flex max-w-[1100px] items-center gap-4 px-4 py-2">
            <p className="font-bold">{movie.title}</p>
            <p className="text-xs uppercase text-white/70">
              {[runtimeLabel, compactRating(shown.rating)].filter(Boolean).join(" | ")}
            </p>
            <RatingBadge rating={shown.rating} />
            <Link to={tickets} aria-label={`Get Tickets for ${movie.title}`} className={`${pillSolid} ml-auto`}>
              Get Tickets
            </Link>
          </div>
        </div>
      )}
      <div className="mx-auto max-w-[1100px] px-4 py-8">
        <section className="grid gap-8 md:grid-cols-[2fr_1fr]">
          {movie.synopsis ? (
            <div>
              <h2 className="text-2xl font-bold">Synopsis</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85">{movie.synopsis}</p>
            </div>
          ) : null}
          {movie.cast.length > 0 || movie.director ? (
            <div>
              {movie.cast.length > 0 && (
                <>
                  <h2 className="text-2xl font-bold">Cast</h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {movie.cast.map((person) => (
                      <li key={person.name}>
                        <span className="font-semibold">{person.name}</span>
                        {person.role && person.role !== "Cast" ? <span className="text-white/60"> · {person.role}</span> : null}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {movie.director ? <p className="mt-3 text-sm text-white/70">Directed by {movie.director}</p> : null}
            </div>
          ) : null}
        </section>
      </div>
      {(movie.stills ?? []).slice(0, 2).map((src, index) => (
        <section key={src} className="relative overflow-hidden">
          <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
          <div className={`relative mx-auto grid max-w-[1100px] items-center gap-6 px-4 py-12 md:grid-cols-2 ${index % 2 ? "" : "md:[&>*:first-child]:order-2"}`}>
            <div>
              <h2 className="text-3xl font-bold">{index === 0 ? "Now playing" : "From the film"}</h2>
              <p className="mt-3 text-sm text-white/85">{movie.synopsis || `${movie.title} is scheduled in this local catalogue.`}</p>
              <Link to={tickets} className={`${pillSolid} mt-5`}>Get Tickets</Link>
            </div>
            <img src={src} alt="" className="h-52 w-full object-cover" />
          </div>
        </section>
      ))}
      <section className="mx-auto grid max-w-[1100px] gap-4 px-4 py-10 md:grid-cols-3">
        {[
          ["Sensory Friendly", "Quieter lights and sound for this title's event screenings.", "/sensory-friendly", foodImages[4]],
          ["A-List", `See how ${brand.rewardsName} tiers change the checkout.`, "/amcstubs", stubBanners[0]],
          ["Birthday", "Add a party note to a group booking.", "/birthday-parties", homePromos[0]],
        ].map(([title, body, href, image]) => (
          <article key={title} className="overflow-hidden bg-[var(--c-card)]">
            <img src={image} alt="" className="aspect-video w-full object-cover object-top" />
            <div className="p-5">
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="mt-2 text-sm text-white/75">{body}</p>
              <Link to={href} className="mt-3 inline-block text-sm text-[var(--c-link)]">
                Learn more
              </Link>
            </div>
          </article>
        ))}
      </section>
      {(movie.stills ?? []).length > 0 && (
        <section className="mx-auto max-w-[1100px] px-4 pb-10">
          <h2 className="text-2xl font-bold">Still Images</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {(movie.stills ?? []).map((src, index) => (
              <li key={src}>
                <button type="button" className="block w-full" aria-label={`Still image ${index + 1} from ${movie.title}`} onClick={() => setStill(index)}>
                  <img src={src} alt="" className="aspect-video w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {trailer && (
        <Modal title={`Trailer: ${movie.title}`} onClose={() => setTrailer(false)}>
          <TrailerBody title={movie.title} youtubeId={clip?.youtubeId} />
        </Modal>
      )}
      {still !== null && (
        <Modal title={`${movie.title} still ${still + 1}`} onClose={() => setStill(null)}>
          <img src={(movie.stills ?? [])[still] ?? movie.poster} alt="" className="aspect-video w-full object-cover" />
        </Modal>
      )}
    </article>
  );
}
