import { Link } from "react-router-dom";
import { foodImages } from "../data/amcMedia.ts";
import { brand } from "../brand.ts";
import { useTitle } from "../lib/useTitle.ts";
import { pillOutline, pillSolid } from "../components/Modal.tsx";

const anchors = [
  ["explore-menus", "Explore Menus"],
  ["collectibles", "Collectibles"],
  ["cinema-bar", brand.barName],
  ["special-offers", "Special Offers"],
] as const;

export function FoodPage() {
  useTitle(`Food & Drinks at ${brand.shortName}`);
  return (
    <div>
      <section id="top" className="relative flex h-[450px] items-center">
        <img src="/amc/assets/food/qj5ztj8csse9p4i3xdbl.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[center_45%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent" />
        <div className="relative mx-auto w-full max-w-[1248px] px-4">
          <h1 className="max-w-xl text-4xl font-black tracking-[-0.03em] md:text-5xl">Food & Drinks at {brand.shortName}</h1>
          <p className="mt-3 max-w-md text-sm text-white/90">
            {brand.shortName} goes far beyond classic concessions like popcorn and fountain drinks to give you an absolutely appetizing experience.
          </p>
          <a href="#explore-menus" className={`${pillSolid} mt-5`}>Order Now</a>
        </div>
      </section>
      <nav aria-label="Food sections" className="sticky z-30 bg-black py-4 text-center text-sm" style={{ top: "var(--header-h)" }}>
        {anchors.map(([id, label], index) => (
          <span key={id}>
            {index > 0 && <span aria-hidden="true"> | </span>}
            <a href={`#${id}`} className="hover:underline">{label}</a>
          </span>
        ))}
      </nav>
      <section id="explore-menus" className="relative py-14">
        <img src="/amc/assets/food/lahclwr4w2lfpffu0coe.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/45" />
        <div className="relative mx-auto max-w-[1100px] px-4">
          <h2 className="text-center text-3xl font-bold">Explore Menus</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["concessions", `${brand.shortName} Concessions`, "Great variety, superior quality, made-to-order snacks just for you.", "/amc/assets/food/s6az85dokbjuzca84i7j.jpg"],
              ["dine-in", `${brand.shortName} DINE-IN`, "It's a movie theatre and restaurant rolled into one.", "/amc/assets/food/t175ppvmerppdgpejjsy.jpg"],
              ["classic", `${brand.shortName} CLASSIC`, "Enjoy freshly crafted cuisine for the big screen.", "/amc/assets/food/uin2jmzuv4tpginfttbu.jpg"],
            ].map(([id, title, body, image]) => (
              <li key={String(id)} id={String(id)} className="bg-black/70">
                {image ? <img src={String(image)} alt="" className="aspect-video w-full object-cover object-top" /> : <div className="grid aspect-video place-items-center bg-[#241018] text-sm font-bold">In-seat dining</div>}
                <div className="p-4">
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-sm text-white/75">{body}</p>
                  <a href={`#${id}-detail`} className={`${pillOutline} mt-4`}>Learn More</a>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="space-y-16 py-10">
        {[
          ["concessions-detail", "Concessions", "Popcorn, nachos, pretzels, and a kids combo are in the checkout menu."],
          ["dine-in-detail", "Dine-In", "In-seat dining is described here. This demo adds snacks during checkout instead of a live kitchen order."],
          ["classic-detail", "Classic Concessions", "Large popcorn and a fountain drink remain the house pairing."],
        ].map(([id, title, body]) => (
          <section key={id} id={id} className="mx-auto max-w-3xl px-4 text-center">
            <h2 className="text-2xl font-bold">{title}</h2>
            <p className="mt-2 text-sm text-white/75">{body}</p>
            <a href="#top" className="mt-4 inline-block text-[var(--c-link)]">Back to Top</a>
          </section>
        ))}
      </div>
      <section id="collectibles" className="bg-[#10141a] py-14 text-center">
        <img src={foodImages[5]} alt="" className="mx-auto mb-6 h-56 w-full max-w-4xl object-cover" />
        <h2 className="text-3xl font-bold">Collectibles</h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-white/75">Cups, popcorn tins, and pins tied to current titles. Nothing is sold from this page.</p>
        <a href="#top" className="mt-4 inline-block text-[var(--c-link)]">Back to Top</a>
      </section>
      <section id="cinema-bar" className="mx-auto max-w-5xl px-4 py-14 text-center">
        <img src={foodImages[6]} alt="" className="mb-4 h-64 w-full object-cover" />
        <img src={foodImages[7]} alt="" className="mb-6 h-48 w-full object-cover" />
        <h2 className="text-3xl font-bold">{brand.barName}</h2>
        <p className="mt-3 text-sm text-white/75">A full bar menu for auditoriums that serve it. Ages and IDs would be checked in a real theatre. This page only describes the section.</p>
        <a href="#top" className="mt-4 inline-block text-[var(--c-link)]">Back to Top</a>
      </section>
      <section id="special-offers" className="bg-[#1a0a14] py-14">
        <h2 className="text-center text-3xl font-bold">Special Offers</h2>
        <ul className="mx-auto mt-8 grid max-w-[1100px] gap-4 px-4 sm:grid-cols-2 lg:grid-cols-5">
          {foodImages.slice(0, 10).map((src, index) => (
            <li key={src}>
              <Link to="/offers" className="block">
                <img src={src} alt={`Special offer ${index + 1}`} className="aspect-square w-full object-cover object-top" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-center">
          <a href="#top" className="text-[var(--c-link)]">Back to Top</a>
        </p>
      </section>
    </div>
  );
}
