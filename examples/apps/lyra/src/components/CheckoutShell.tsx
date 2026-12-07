import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { theatreTitle } from "../brand.ts";
import { formatMeta } from "../data/offerings.ts";
import { getMovie } from "../data/movies.ts";
import { ratingFor } from "../data/pack3.ts";
import { getTheatre } from "../data/theatres.ts";
import type { Showtime } from "../data/types.ts";
import { dateToParam, formatLongDate, formatRuntime, formatTimeUpper } from "../lib/utils.ts";
import { MovieArt } from "./Poster.tsx";
import { CloseIcon } from "./Icons.tsx";
import { RewardsBanner } from "./SiteChrome.tsx";

const steps = [
  { id: "tickets", label: "TICKETS" },
  { id: "seats", label: "SEATS" },
  { id: "food", label: "FOOD & DRINK" },
  { id: "guest", label: "CIRCLE" },
  { id: "purchase", label: "PAYMENT" },
  { id: "confirmation", label: "CONFIRMATION" },
] as const;

export type CheckoutStep = (typeof steps)[number]["id"];

export function CheckoutShell({
  step,
  title,
  showtime,
  children,
  footer,
}: {
  step: CheckoutStep;
  title: string;
  showtime: Showtime;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const navigate = useNavigate();
  const movie = getMovie(showtime.movieId);
  const theatre = getTheatre(showtime.theatreId);
  const auditorium = theatre?.auditoriums.find((item) => item.id === showtime.auditoriumId);
  const when = new Date(showtime.startsAt);
  const meta = formatMeta[showtime.format];
  const index = steps.findIndex((item) => item.id === step);
  const dateParam = dateToParam(when);
  const back =
    step === "tickets"
      ? `/movie-theatres/${theatre?.marketSlug}/${theatre?.slug}/showtimes${dateParam ? `?date=${dateParam}` : ""}`
      : step === "seats"
        ? `/showtimes/${showtime.id}/tickets`
        : step === "food"
          ? `/showtimes/${showtime.id}/seats`
          : step === "guest"
            ? `/showtimes/${showtime.id}/food`
            : step === "purchase"
              ? `/showtimes/${showtime.id}/guest`
              : "/";

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-40 bg-black/95">
        <div className="grid grid-cols-[40px_1fr_40px] items-center px-3 py-3">
          <button type="button" aria-label="Back" className="text-xl" onClick={() => navigate(back)}>
            ‹
          </button>
          <h1 className="text-center text-base font-semibold">{title}</h1>
          <Link to="/" aria-label="Close and go home" className="justify-self-end">
            <CloseIcon className="h-5 w-5" />
          </Link>
        </div>
        <ol className="flex justify-center gap-3 overflow-x-auto px-3 pb-3 text-[11px] tracking-wide" aria-label="Checkout steps">
          {steps.map((item, itemIndex) => {
            const current = item.id === step;
            const done = itemIndex < index && step !== "confirmation";
            const href = done ? `/showtimes/${showtime.id}/${item.id === "food" ? "food" : item.id}` : null;
            const content = (
              <span className={current ? "border-b-2 border-[var(--c-red)] pb-1 font-bold" : "text-white/50"}>
                {itemIndex + 1} {item.label}
              </span>
            );
            return (
              <li key={item.id}>
                {href ? <Link to={href}>{content}</Link> : content}
              </li>
            );
          })}
        </ol>
      </header>
      {movie && theatre && (
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <div className="h-14 w-14 overflow-hidden rounded-full">
            <MovieArt movie={movie} className="h-full w-full" />
          </div>
          <div>
            <p className="text-2xl font-bold">{movie.title}</p>
            <p className="text-[11px] uppercase tracking-wide text-white/70">
              {[theatreTitle(theatre.name), formatLongDate(when), formatTimeUpper(when), formatRuntime(movie.runtimeMinutes), ratingFor(movie).rating, meta.name, auditorium?.amenities.join(" | ")].filter(Boolean).join(" | ")}
            </p>
          </div>
        </div>
      )}
      <RewardsBanner />
      <div className="pb-28">{children}</div>
      {footer && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/95">
          <div className="mx-auto flex max-w-5xl items-center justify-end gap-4 px-4 py-3">{footer}</div>
        </div>
      )}
    </div>
  );
}
