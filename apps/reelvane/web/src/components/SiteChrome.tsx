import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { brand, brandify, theatreTitle } from "../brand.ts";
import { useApp } from "../context/AppState.tsx";
import { movies, moviePath } from "../data/movies.ts";
import { footerColumns, moreMenuLinks, socialLinks, utilityLinks } from "../data/pages.ts";
import { getTheatre, theatres } from "../data/theatres.ts";
import { Dropdown, MenuLink } from "./Filters.tsx";
import {
  CloseIcon,
  FacebookIcon,
  InstagramIcon,
  PinIcon,
  SearchIcon,
  TicketIcon,
  TikTokIcon,
  UserIcon,
  XIcon,
  YouTubeIcon,
} from "./Icons.tsx";
import { Modal } from "./Modal.tsx";

function Wordmark() {
  const parts = brand.name.split(" ");
  return (
    <span className="inline-flex flex-col leading-none text-[var(--c-red)]">
      <span className="text-[22px] font-extrabold tracking-tight">{parts[0]}</span>
      <span className="text-[9px] font-semibold tracking-[0.28em]">{parts.slice(1).join(" ") || "THEATRES"}</span>
    </span>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 1) return [];
    const movieHits = movies
      .filter((movie) => movie.title.toLowerCase().includes(needle) || movie.genres.some((genre) => genre.toLowerCase().includes(needle)))
      .slice(0, 6)
      .map((movie) => ({ href: moviePath(movie), label: movie.title, kind: "Movie" }));
    const theatreHits = theatres
      .filter((theatre) => {
        const hay = `${theatreTitle(theatre.name)} ${theatre.city} ${theatre.zip} ${theatre.address}`.toLowerCase();
        return hay.includes(needle);
      })
      .slice(0, 6)
      .map((theatre) => ({
        href: `/movie-theatres/${theatre.marketSlug}/${theatre.slug}/showtimes`,
        label: `${theatreTitle(theatre.name)} · ${theatre.city}`,
        kind: "Theatre",
      }));
    return [...movieHits, ...theatreHits];
  }, [query]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  useEffect(() => {
    setActive(0);
  }, [query]);

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <div className="flex h-8 items-center rounded-md bg-[#3a3f45] px-3">
        <input
          role="searchbox"
          aria-label="Search movies and theatres"
          aria-controls={listId}
          aria-expanded={open && results.length > 0}
          aria-autocomplete="list"
          placeholder="Search"
          value={query}
          autoComplete="off"
          className="w-full bg-transparent py-0 text-sm outline-none placeholder:text-white/50"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && results[active]) {
              event.preventDefault();
              navigate(results[active].href);
              setQuery("");
              setOpen(false);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        <SearchIcon className="h-4 w-4 shrink-0 text-white/70" />
      </div>
      {open && query.trim() && (
        <div id={listId} role="listbox" aria-label="Search results" className="absolute z-50 mt-2 w-72 overflow-hidden bg-[#15181b] text-sm shadow-xl">
          {results.length === 0 && <p className="px-3 py-3 text-white/70">No matches</p>}
          {results.map((result, index) => (
            <Link
              key={result.href}
              to={result.href}
              role="option"
              aria-selected={index === active}
              className={`block px-3 py-2 ${index === active ? "bg-white/10" : ""}`}
              onClick={() => {
                setQuery("");
                setOpen(false);
              }}
            >
              <span className="block text-[10px] uppercase tracking-wide text-[var(--c-link)]">{result.kind}</span>
              {result.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Header() {
  const { currentTheatreId, user, signOut } = useApp();
  const theatre = currentTheatreId ? getTheatre(currentTheatreId) : undefined;
  const showtimesHref = theatre ? `/movie-theatres/${theatre.marketSlug}/${theatre.slug}/showtimes` : "/movie-theatres";
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  return (
    <header className="bg-black">
      <div className="mx-auto flex h-[72px] max-w-[1248px] items-center gap-5 px-4">
        <button
          type="button"
          className="lg:hidden"
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          onClick={() => setMobileOpen((value) => !value)}
        >
          {mobileOpen ? <CloseIcon className="h-6 w-6" /> : <span className="text-xl leading-none">☰</span>}
        </button>
        <Link to="/" aria-label={`${brand.name} home`} className="shrink-0">
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-5 text-[15px] lg:flex">
          <Link to="/movies">See a Movie</Link>
          <Link to="/movie-theatres">Find a Theatre</Link>
          <Link to="/food-and-drink">Food & Drinks</Link>
          <Dropdown label={<span>More</span>}>
            {moreMenuLinks.map((link) => (
              <MenuLink key={link.path + link.label} to={link.path}>
                {brandify(link.label)}
              </MenuLink>
            ))}
          </Dropdown>
        </nav>
        <div className="ml-auto hidden items-center gap-4 md:flex">
          <SearchBox className="w-[240px]" />
          <Link to={showtimesHref} className="inline-flex items-center gap-1 text-sm">
            <TicketIcon className="h-5 w-5" />
            <span className="hidden xl:inline">Showtimes</span>
          </Link>
          {user ? (
            <Link to="/account" className="inline-flex items-center gap-1 text-sm">
              <UserIcon className="h-5 w-5" />
              {user.firstName}
            </Link>
          ) : (
            <Link to="/sign-in" className="inline-flex items-center gap-1 text-sm">
              <UserIcon className="h-5 w-5" />
              Sign In
            </Link>
          )}
          {user ? (
            <button type="button" className="text-sm" onClick={signOut}>
              Sign Out
            </button>
          ) : (
            <Dropdown label={<span>Join Now</span>} align="right">
              <MenuLink to="/join">Join {brand.rewardsName}</MenuLink>
              <MenuLink to="/amcstubs">Join A-List</MenuLink>
              <MenuLink to="/sign-in">Sign In</MenuLink>
            </Dropdown>
          )}
        </div>
        <Link to={user ? "/account" : "/sign-in"} className="ml-auto md:hidden" aria-label={user ? "Account" : "Sign In"}>
          <UserIcon className="h-6 w-6" />
        </Link>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex h-9 max-w-[1248px] items-center gap-4 px-4 text-xs">
          <p className="inline-flex min-w-0 items-center gap-1">
            <PinIcon className="h-4 w-4 shrink-0 text-[var(--c-link)]" />
            {theatre ? (
              <>
                <Link to={`/movie-theatres/${theatre.marketSlug}`} className="truncate text-[var(--c-link)]">
                  {theatreTitle(theatre.name)}
                </Link>
                <span aria-hidden="true">·</span>
                <Link to={showtimesHref} className="shrink-0 text-[var(--c-link)]">
                  Get Tickets ›
                </Link>
              </>
            ) : (
              <Link to="/movie-theatres" className="text-[var(--c-link)]">
                Find a Theatre Near You
              </Link>
            )}
          </p>
          <nav aria-label="Utility" className="ml-auto hidden items-center gap-4 text-white/80 lg:flex">
            {utilityLinks.map((link) => (
              <Link key={link.path + link.label} to={link.path}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      {mobileOpen && (
        <div id="mobile-menu" className="border-t border-white/10 px-4 py-4 lg:hidden">
          <SearchBox />
          <nav aria-label="Mobile" className="mt-4 grid gap-3 text-base">
            <Link to="/movies">See a Movie</Link>
            <Link to="/movie-theatres">Find a Theatre</Link>
            <Link to="/food-and-drink">Food & Drinks</Link>
            <Link to={showtimesHref}>Showtimes</Link>
            <Link to="/sign-in">Sign In</Link>
            <Link to="/join">Join Now</Link>
            {utilityLinks.map((link) => (
              <Link key={link.path} to={link.path}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}

const socialIcons = [FacebookIcon, InstagramIcon, XIcon, TikTokIcon, YouTubeIcon];

function Footer() {
  return (
    <footer className="mt-16 bg-[var(--c-card)]">
      <div className="mx-auto max-w-[1100px] px-4 py-10">
        <ul className="mb-8 flex justify-center gap-3">
          {socialLinks.map((link, index) => {
            const Icon = socialIcons[index] ?? FacebookIcon;
            return (
              <li key={link.path}>
                <Link
                  to={link.path}
                  aria-label={link.title}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/40"
                >
                  <Icon className="h-4 w-4" />
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {footerColumns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="mb-3 text-sm font-bold">{column.title}</h2>
              <ul className="space-y-2 text-sm text-white/75">
                {column.links.map((link) => (
                  <li key={link.path + link.label}>
                    <Link to={link.path} className="hover:text-white hover:underline">
                      {brandify(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 border-t border-white/10 pt-8 text-center">
          <Wordmark />
          <p className="mt-4 text-xs text-white/60">© {new Date().getFullYear()} {brand.name}. Local academic demo.</p>
        </div>
      </div>
    </footer>
  );
}

function PromoBar() {
  const { promoDismissed, dismissPromo } = useApp();
  if (promoDismissed) return null;
  return (
    <div className="relative bg-[#e51937] px-10 py-3 text-center text-sm" role="region" aria-label="Site notification">
      <p>
        11/30 ONLY: Buy $50 in online{" "}
        <Link to="/gift-cards" className="font-bold text-white underline">
          {brand.name} gift cards
        </Link>{" "}
        and get a $10 bonus card.
      </p>
      <button
        type="button"
        className="absolute right-3 top-1/2 -translate-y-1/2"
        aria-label="Dismiss promotion"
        onClick={dismissPromo}
      >
        <CloseIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

function CookieBanner() {
  const { cookieDismissed, cookiePrefs, dismissCookie, saveCookiePrefs } = useApp();
  const [open, setOpen] = useState(false);
  const [analytics, setAnalytics] = useState(cookiePrefs.analytics);
  const [marketing, setMarketing] = useState(cookiePrefs.marketing);
  if (cookieDismissed && !open) return null;
  return (
    <>
      {!cookieDismissed && (
        <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#15181b]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start gap-3 md:flex-row md:items-center">
            <p className="flex-1 text-xs leading-relaxed text-white/90">
              We store cookies and similar data in this browser to remember your theatre, cart, and preferences for this local demo.
              Nothing is sent to a server. Read the{" "}
              <Link to="/privacy-policy" className="text-[var(--c-link)] underline">
                Privacy Policy
              </Link>{" "}
              |{" "}
              <Link to="/terms-of-use" className="text-[var(--c-link)] underline">
                Terms and Conditions
              </Link>
              .
            </p>
            <button type="button" className="rounded-full border border-white px-4 py-2 text-sm" onClick={() => setOpen(true)}>
              Manage Preferences
            </button>
            <button type="button" aria-label="Dismiss cookie notice" onClick={dismissCookie}>
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
      {open && (
        <Modal title="Cookie preferences" onClose={() => setOpen(false)}>
          <fieldset className="space-y-3 text-sm">
            <legend className="mb-2 font-semibold">Choose what this browser remembers</legend>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked disabled /> Essential (always on)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} /> Analytics
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} /> Marketing
            </label>
          </fieldset>
          <button
            type="button"
            className="mt-4 rounded-full bg-[var(--c-red)] px-5 py-2 text-sm font-bold"
            onClick={() => {
              saveCookiePrefs({ analytics, marketing });
              setOpen(false);
            }}
          >
            Save preferences
          </button>
        </Modal>
      )}
    </>
  );
}

export function SiteLayout() {
  const headerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = headerRef.current;
    if (!element) return;
    const apply = () => {
      document.documentElement.style.setProperty("--header-h", `${element.offsetHeight}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <div ref={headerRef} className="sticky top-0 z-50">
        <PromoBar />
        <Header />
      </div>
      <main id="content">
        <Outlet />
      </main>
      <Footer />
      <CookieBanner />
    </>
  );
}

export function RewardsBanner() {
  const { user } = useApp();
  return (
    <div className="bg-[var(--c-banner)] px-4 py-2 text-center text-sm">
      {user ? (
        <p>You're earning sample points on this visit, {user.firstName}.</p>
      ) : (
        <p>
          Join for FREE and start earning points towards $5 Rewards.{" "}
          <Link to="/sign-in" className="underline">
            Sign In
          </Link>{" "}
          or{" "}
          <Link to="/join" className="underline">
            Join
          </Link>
        </p>
      )}
    </div>
  );
}

export function TrailerBody({ title, poster, stills }: { title: string; poster?: string; stills?: string[]; youtubeId?: string }) {
  const frames = (stills && stills.length > 0 ? stills : poster ? [poster] : []).slice(0, 8);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const timer = window.setInterval(() => setFrame((index) => (index + 1) % frames.length), 1100);
    return () => window.clearInterval(timer);
  }, [playing, frames.length]);
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-[0.16em] text-white/60">In-app still sequence. No outside video is loaded.</p>
      <button type="button" className="relative block aspect-video w-full overflow-hidden bg-[#120818]" onClick={() => setPlaying((value) => !value)} aria-pressed={playing}>
        {frames[frame] ? <img src={frames[frame]} alt="" className="h-full w-full object-cover" /> : <span className="absolute inset-0 grid place-items-center text-2xl font-bold">{title}</span>}
        <span className="absolute inset-0 grid place-items-center">
          <span className="rounded-full bg-black/70 px-5 py-2 text-sm font-bold">{playing ? "Pause" : "Play"} · {title}</span>
        </span>
      </button>
    </div>
  );
}
