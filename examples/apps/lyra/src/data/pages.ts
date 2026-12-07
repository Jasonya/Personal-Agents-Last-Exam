import type { StaticPage } from "./types.ts";

export interface NavLink extends StaticPage {
  label: string;
}

function page(path: string, title: string, summary: string, real = false): NavLink {
  return { path, title, label: title, summary, real };
}

export const footerColumns: { title: string; links: NavLink[] }[] = [
  {
    title: "Our Company",
    links: [
      page("/our-brands", "Our Brands", "Placeholder notes for the house brands in this demo."),
      page("/contact-us", "Contact Us", "A sample contact page. Nothing is submitted to a server."),
      page("/faqs", "FAQs", "Short answers about tickets, refunds, and this local build."),
      page("/corporate-information", "Corporate Information", "A stand-in corporate overview for the footer link."),
      page("/investor-connect", "Lyra Investor Connect", "Sample investor link. No filings are hosted here."),
      page("/investor-relations", "Investor Relations", "Placeholder investor relations copy."),
      page("/media-center", "Media Center", "Press notes for the interface study."),
      page("/careers", "Careers", "Sample careers page. There is no application form."),
      page("/associate-portal", "Associate Portal", "A stub door for the associate portal link."),
      page("/vulnerability-reporting", "Vulnerability Reporting", "How a researcher might describe a disclosure contact."),
      page("/california-collection-notice", "California Collection Notice", "Sample privacy notice text for the footer."),
      page("/privacy-policy", "Lyra Privacy Policy", "Explains that this demo stores preferences only in your browser."),
      page("/terms-of-use", "Lyra Terms of Use", "Sample terms for a local academic interface."),
      page("/stubs-terms", "Lyra Club Terms & Conditions", "Sample rewards terms. No real points are issued."),
      page("/code-of-conduct", "Code of Conduct", "A short conduct note for the footer."),
    ],
  },
  {
    title: "Movies",
    links: [
      page("/movies", "Movies", "Now playing, events, and coming soon.", true),
      page("/movie-theatres", "Theatres", "Search markets and theatres.", true),
      page("/ratings-information", "Ratings Information", "What G, PG, PG-13, R, and NR mean in this demo."),
      page("/imax", "IMAX at Lyra", "How IMAX showtimes are labeled."),
      page("/dolby-cinema", "Dolby Cinema at Lyra", "How Dolby Cinema showtimes are labeled."),
      page("/prime", "PRIME at Lyra", "How PRIME showtimes are labeled."),
      page("/reald-3d", "RealD 3D", "How RealD 3D showtimes are labeled."),
      page("/xl", "XL at Lyra", "How XL auditoriums are labeled."),
      page("/laser", "Laser at Lyra", "How Laser showtimes are labeled."),
    ],
  },
  {
    title: "Programming",
    links: [
      page("/private-theatre-rentals", "Private Theatre Rentals", "Sample copy for renting an auditorium."),
      page("/artisan-films", "Lyra Artisan Films", "Where the gold-framed titles come from in this catalogue."),
      page("/thrills-and-chills", "Lyra Thrills & Chills", "A programming lane for horror and suspense."),
      page("/screen-unseen", "Lyra Screen Unseen", "Secret-screening events in the sample calendar."),
      page("/fan-faves", "Fan Faves", "Titles tagged as audience favorites."),
      page("/international-films", "International Films", "Titles tagged for the international filter."),
      page("/film-festivals", "Film Festivals", "A stub for festival programming."),
      page("/special-events", "Special Events", "Opera, sensory shows, and one-night events."),
      page("/fathom", "Fathom Entertainment", "A stub for event-cinema partnerships."),
      page("/opera", "The Metropolitan Opera", "A stub for opera in cinemas."),
      page("/sensory-friendly", "Sensory Friendly Films", "Quieter shows with the lights left a little up."),
    ],
  },
  {
    title: "More",
    links: [
      page("/circle", "Lyra Club", "Rewards tiers and the comparison table.", true),
      page("/offers", "Offers & Promotions", "Sample offers linked from the home page."),
      page("/group-events", "Group Events", "Group sales placeholder."),
      page("/birthday-parties", "Birthday Parties", "How a birthday booking would be described."),
      page("/gift-cards", "Gift Cards", "The gift-card promo lands here. No card is issued."),
      page("/merchandise", "Movie Merchandise", "Sample merchandise counter."),
      page("/cinema-merchandise", "Lyra Merchandise", "House merchandise placeholder."),
      page("/nfts", "NFTs from Lyra", "A stub so the footer link resolves."),
      page("/mobile-app", "Mobile App", "The app promo explains the sample QR code."),
      page("/scene", "Lyra Scene", "A programming stub."),
      page("/afi", "American Film Institute", "A partner stub. The word American is left intact."),
      page("/assistive-moviegoing", "Assistive Moviegoing", "Captioning, audio description, and wheelchair seats."),
      page("/photosensitivity", "Photosensitivity Notice", "A note about flashing light in sample trailers."),
      page("/request-refund", "Request Refund", "Explains that demo orders are not charged and need no refund."),
    ],
  },
];

export const utilityLinks: NavLink[] = [
  page("/group-events", "Group Events", "Group sales placeholder."),
  page("/merchandise", "Merchandise", "Sample merchandise counter."),
  page("/gift-cards", "Gift Cards", "The gift-card promo lands here. No card is issued."),
  page("/offers", "Offers", "Sample offers linked from the home page."),
  page("/discounts", "Discounts", "Matinee and membership discount notes."),
  page("/on-demand", "On Demand", "A stub for at-home viewing. Nothing streams from here."),
];

export const moreMenuLinks: NavLink[] = [
  page("/gift-cards", "Gift Cards", "Gift cards."),
  page("/offers", "Offers & Promotions", "Offers."),
  page("/circle", "Lyra Club", "Rewards.", true),
  page("/food-and-drink", "Food & Drinks", "Menus.", true),
  page("/group-events", "Group Events", "Groups."),
  page("/mobile-app", "Mobile App", "App."),
  page("/discounts", "Discounts", "Discounts."),
  page("/on-demand", "On Demand", "On demand."),
];

export const socialLinks: NavLink[] = [
  page("/social/facebook", "Facebook", "Sample social destination."),
  page("/social/instagram", "Instagram", "Sample social destination."),
  page("/social/x", "X", "Sample social destination."),
  page("/social/tiktok", "TikTok", "Sample social destination."),
  page("/social/youtube", "YouTube", "Sample social destination."),
];

export const extraPages: NavLink[] = [
  page("/popcorn-pass", "Popcorn Pass", "A yearly popcorn pass, described for the rewards page."),
];

export function allStaticPages(): NavLink[] {
  const map = new Map<string, NavLink>();
  for (const column of footerColumns) {
    for (const link of column.links) {
      if (!link.real && !map.has(link.path)) map.set(link.path, link);
    }
  }
  for (const link of [...utilityLinks, ...socialLinks, ...extraPages]) {
    if (!link.real && !map.has(link.path)) map.set(link.path, link);
  }
  return [...map.values()];
}

export function getStaticPage(path: string): NavLink | undefined {
  return allStaticPages().find((page) => page.path === path);
}
