import { Link, useLocation } from "react-router-dom";
import { homePromos, stubBanners } from "../data/mediaCatalog.ts";
import { brand, brandify } from "../brand.ts";
import { getStaticPage } from "../data/pages.ts";
import { useTitle } from "../lib/useTitle.ts";

export function StaticPage() {
  const { pathname } = useLocation();
  const page = getStaticPage(pathname);
  useTitle(page ? brandify(page.title) : "Not found");
  if (!page) return <NotFound />;
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-xs uppercase tracking-[0.2em] text-[var(--c-link)]">{brand.name}</p>
      <h1 className="mt-2 text-4xl font-bold">{brandify(page.title)}</h1>
      <p className="mt-4 text-white/85">{brandify(page.summary)}</p>
      <p className="mt-4 text-sm text-white/65">
        This is a local placeholder page in the research build so the link resolves. No external service is contacted.
      </p>
      {(pathname === "/gift-cards" || pathname === "/offers" || pathname === "/popcorn-pass") && (
        <ul className="mt-6 grid gap-3">
          {(pathname === "/popcorn-pass" ? stubBanners : homePromos).map((src) => (
            <li key={src}>
              <img src={src} alt="" className="w-full object-cover" />
            </li>
          ))}
        </ul>
      )}
      <Link to="/" className="mt-8 inline-block text-[var(--c-link)]">
        Back to Home
      </Link>
    </article>
  );
}

export function NotFound() {
  useTitle("Page not found");
  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-3xl font-bold">We can't find that page</h1>
      <p className="mt-3 text-white/70">The link may be mistyped. Try a movie, a theatre, or head home.</p>
      <Link to="/" className="mt-6 inline-block text-[var(--c-link)]">
        Back to Home
      </Link>
    </div>
  );
}
