import { useState } from "react";
import { Link } from "react-router-dom";
import { stubBanners, stubLogos, stubPerkIcons } from "../data/mediaCatalog.ts";
import { brand } from "../brand.ts";
import { paintClass } from "../lib/paint.ts";
import { useTitle } from "../lib/useTitle.ts";
import { pillSolid } from "../components/Modal.tsx";

type TierId = "compare" | "insider" | "go" | "premiere" | "alist";

const tiers: {
  id: TierId;
  name: string;
  color: string;
  ink: string;
  heading: string;
  cta: string;
  href: string;
  perks: string[];
}[] = [
  {
    id: "compare",
    name: "COMPARE ALL TIERS",
    color: "var(--c-compare)",
    ink: "#fff",
    heading: "Compare all tiers",
    cta: "Learn More",
    href: "#compare-table",
    perks: ["Points on every dollar", "Birthday gifts from the first visit", "Tuesday and Wednesday ticket offers"],
  },
  {
    id: "insider",
    name: "INSIDER",
    color: "var(--c-insider)",
    ink: "#062028",
    heading: "Insider",
    cta: "Join Now",
    href: "/join",
    perks: ["20 points per $1 spent", "Rewards good for concessions", "A large popcorn on your birthday"],
  },
  {
    id: "go",
    name: "PREMIERE GO!",
    color: "var(--c-go)",
    ink: "#062018",
    heading: "Premiere Go!",
    cta: "Join Now",
    href: "/join",
    perks: ["40 points per $1 spent", "Rewards for concessions and tickets", "Free size upgrades on popcorn and drinks"],
  },
  {
    id: "premiere",
    name: "PREMIERE",
    color: "var(--c-prem)",
    ink: "#1a1400",
    heading: "Premiere",
    cta: "Join Now",
    href: "/join",
    perks: ["100 points per $1 spent", "Online fees waived on orders of 4 or more tickets", "Popcorn and a fountain drink for your birthday"],
  },
  {
    id: "alist",
    name: "LUMINA",
    color: "var(--c-alist)",
    ink: "#fff",
    heading: "Lumina",
    cta: "Learn More",
    href: "#compare-table",
    perks: ["100 points per $1 spent", "Online ticket fees waived every time", "Reservations included with the tier"],
  },
];

const columns = [
  { id: "insider", label: "INSIDER", color: "var(--c-insider)", ink: "#062028" },
  { id: "go", label: "PREMIERE GO!", color: "var(--c-go)", ink: "#062018" },
  { id: "premiere", label: "PREMIERE", color: "var(--c-prem)", ink: "#1a1400" },
  { id: "alist", label: "LUMINA", color: "var(--c-alist)", ink: "#fff" },
] as const;

type Cell = string | boolean;

const rows: { label: string; note?: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  { label: "Points Per $1 Spent", note: "Earn a $5 Reward for Every 5,000 points", cells: ["20 POINTS", "40 POINTS", "100 POINTS", "100 POINTS"] },
  { label: "Rewards Can Be Redeemed For", cells: ["CONCESSIONS", "CONCESSIONS & TICKETS", "CONCESSIONS & TICKETS", "CONCESSIONS & TICKETS"] },
  { label: "Birthday Gift", cells: ["LARGE POPCORN", "LARGE POPCORN & FOUNTAIN DRINK", "LARGE POPCORN & FOUNTAIN DRINK", "LARGE POPCORN & FOUNTAIN DRINK"] },
  { label: "Waived Online Ticket Fees", cells: ["", "4+ TICKETS", "EVERY TIME", "EVERY TIME"] },
  { label: "50% off Tickets on Tuesdays & Wednesdays*", cells: [true, true, true, true] },
  { label: "FREE Daily Large Popcorn Refill", cells: [true, true, true, true] },
  { label: "Exclusive Offers & Screenings", cells: [true, true, true, true] },
  { label: "Bonus Points Opportunities", cells: [true, true, true, true] },
  { label: "FREE Size Upgrades", note: "On Popcorn & Fountain Drinks", cells: [false, true, true, true] },
];

export function StubsPage() {
  useTitle(`${brand.shortName} ${brand.rewardsName}`);
  const [tab, setTab] = useState<TierId>("compare");
  const [paused, setPaused] = useState(false);
  const active = tiers.find((tier) => tier.id === tab) ?? tiers[0];

  return (
    <div>
      <section className="relative overflow-hidden px-4 py-20 text-center">
        <img src={stubBanners[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/55" />
        <div className="relative">
        <button
          type="button"
          className="absolute right-4 top-4 rounded-full border border-white/40 px-3 py-1 text-xs"
          aria-pressed={paused}
          aria-label={paused ? "Play background" : "Pause background"}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? "Play" : "Pause"}
        </button>
        <p className="text-sm font-bold tracking-[0.3em] text-[var(--c-red)]">{brand.shortName} {brand.rewardsName}</p>
        <h1 className="stroke-title mx-auto mt-4 max-w-4xl text-4xl font-extrabold uppercase leading-tight text-transparent md:text-6xl">
          Perks & Possibilities for Everyone
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-sm text-white/85">
          Movies are better with rewards. Find the {brand.shortName} {brand.rewardsName} tier with perks that work for you.
        </p>
        <p className="mt-8 text-xs font-bold tracking-[0.2em]">SELECT A TAB TO LEARN MORE</p>
        </div>
      </section>
      <div className="flex gap-1 overflow-x-auto bg-black px-2 pt-2" role="tablist" aria-label="Rewards tiers">
        {tiers.map((tier) => (
          <button
            key={tier.id}
            type="button"
            role="tab"
            aria-selected={tab === tier.id}
            className={`min-w-[140px] flex-1 rounded-t-2xl px-2 py-4 text-xs font-extrabold md:text-sm ${paintClass({ background: tier.color, color: tier.ink })}`}
            onClick={() => setTab(tier.id)}
          >
            {tier.name}
          </button>
        ))}
      </div>
      <section className="bg-black px-4 py-10 text-center" aria-label={`${active.heading} details`}>
        {active.id !== "compare" && (
          <img
            src={active.id === "insider" ? stubLogos.insider : active.id === "go" ? stubLogos.go : active.id === "premiere" ? stubLogos.premiere : stubLogos.alist}
            alt=""
            className="mx-auto mb-4 h-28 w-auto object-contain"
          />
        )}
        <h2 className="text-3xl font-bold">{active.heading}</h2>
        <ul className="mx-auto mt-4 max-w-md space-y-2 text-sm text-white/80">
          {active.perks.map((perk) => (
            <li key={perk}>{perk}</li>
          ))}
        </ul>
        <Link to={active.href} className={`${pillSolid} mt-6`}>
          {active.cta}
        </Link>
        <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-4">
          {stubPerkIcons.map((src) => (
            <li key={src} className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 p-2">
              <img src={src} alt="" className="max-h-full max-w-full object-contain" />
            </li>
          ))}
        </ul>
      </section>
      <section className="relative overflow-hidden bg-[#4a1570] px-4 py-16">
        <img src={stubBanners[1] ?? stubBanners[0]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute right-6 top-6 flex h-28 w-28 rotate-6 items-center justify-center rounded-full bg-[#f5c518] text-center text-sm font-extrabold text-black">
          50% OFF
        </div>
        <div className="relative mx-auto max-w-3xl">
          <h2 className="text-4xl font-extrabold uppercase md:text-5xl">Get the 2027 Popcorn Pass</h2>
          <p className="mt-3 max-w-xl text-sm">It's back for another year. Add the pass to your perks for a sample price of $29.99 plus tax and get 50% off a large popcorn every day.</p>
          <Link to="/popcorn-pass" className={`${pillSolid} mt-5`}>Learn More</Link>
        </div>
      </section>
      <section id="compare-table" className="bg-[#2a0848] px-4 py-12">
        <h2 className="text-center text-3xl font-bold">Compare all Tiers of {brand.shortName} {brand.rewardsName}</h2>
        <div className="mx-auto mt-8 max-w-5xl overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-center text-xs md:text-sm">
            <thead>
              <tr>
                <th className="bg-[#1a1030] p-3 text-left">{brand.shortName} {brand.rewardsName} Benefits</th>
                {columns.map((column) => (
                  <th
                    key={column.id}
                    className={`p-3 ${paintClass({
                      background: column.color,
                      color: column.ink,
                      outline: tab === column.id ? "2px solid white" : undefined,
                    })}`}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-white/10">
                  <th className="bg-[#1a1030] p-3 text-left font-semibold">
                    {row.label}
                    {row.note && <span className="mt-1 block text-[10px] font-normal text-white/60">{row.note}</span>}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td key={columns[index].id} className={`bg-[#3a1460] p-3 ${paintClass({ boxShadow: tab === columns[index].id ? "inset 0 0 0 2px white" : undefined })}`}>
                      {typeof cell === "boolean" ? (
                        cell ? <span className={`inline-block h-3 w-3 rounded-full ${paintClass({ background: columns[index].color })}`} aria-label="Included" /> : <span className="sr-only">Not included</span>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
