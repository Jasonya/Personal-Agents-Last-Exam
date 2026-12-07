import { hashString } from "../lib/utils.ts";

export type HeroCta = {
  label: string;
  href: string;
  /** Lyra draws the second action, and the genre-quiz action, as a white pill. */
  tone?: "white";
};

export type HomeHeroSlide = {
  image: string;
  mobileImage?: string;
  kicker?: string;
  headline: string;
  subtext: string;
  cta: HeroCta;
  secondaryCta?: HeroCta;
};

/**
 * Homepage hero, retrieved 2026-12-01.
 * lyra.example returned Cloudflare's block page (not bypassed). Copy,
 * CTA targets, and Cloudinary public ids are from the 2026-11-29 Wayback
 * capture of that homepage (20261129021856). The same seven headlines appear
 * in a same-day public index of the live page. Visible "Lyra" is replaced at
 * render time. CTA hrefs are in-app routes: there is no /sign-up/a-list or
 * /bonus-points page, and the genre quiz is an external site.
 */
export const homeHero: HomeHeroSlide[] = [
  {
    image: "/media/assets/home/hero/vnp0a1rhe4rvfekcef9u.jpg",
    mobileImage: "/media/assets/home/hero/uu1aooka4mtrift28fmt.jpg",
    headline: "Meet Our Family of Offers",
    subtext: "Order the Circle of Trust Snack Pack and The Focktail when you see FOCKER IN-LAW, now playing. See it by 12/6 to receive gifts from Shutterfly.",
    cta: { label: "Get Tickets", href: "/movies/focker-in-law-79564/showtimes" },
    secondaryCta: { label: "See All Offers", href: "/movies/focker-in-law-79564", tone: "white" },
  },
  {
    image: "/media/assets/home/hero/qcqhsua88tuqfbwt2ogz.jpg",
    mobileImage: "/media/assets/home/hero/ogockrnkwfrwji1wyaov.jpg",
    headline: "Magical Offers Await",
    subtext: "See Disney’s HEXED, now playing. Enter the world of witches with enchanting offers waiting to be discovered.",
    cta: { label: "Get Tickets", href: "/movies/disney-s-hexed-72478/showtimes" },
    secondaryCta: { label: "See All Offers", href: "/movies/disney-s-hexed-72478", tone: "white" },
  },
  {
    image: "/media/assets/home/hero/icyd1p327wmtg1ql2l9n.jpg",
    mobileImage: "/media/assets/home/hero/wzimetpbdduhpz6utmtp.jpg",
    headline: "Unwrap Lumina for Just 99¢",
    subtext: "Naughty or nice, you deserve more movies. Save up to $29 on your first month of Lyra Club Lumina and enjoy up to 4 movies a week this holiday season.",
    cta: { label: "Join Now", href: "/circle" },
  },
  {
    image: "/media/assets/home/hero/df5ut8vvrp3xizrdcwfy.jpg",
    mobileImage: "/media/assets/home/hero/f6ma4f4rbfxxdta7et5l.jpg",
    kicker: "Lyra ARTISAN FILMS",
    headline: "The Fairytale Is Over",
    subtext: "Get tickets to see THE FURTHER MIS-ADVENTURES OF CLIFF BOOTH in IMAX at Lyra, now playing.",
    cta: { label: "Get Tickets", href: "/movies/the-further-mis-adventures-of-cliff-booth-84204/showtimes" },
  },
  {
    image: "/media/assets/home/hero/uqbte5nvh1oazcw1q6yb.jpg",
    mobileImage: "/media/assets/home/hero/u2mazoleeq6sxi0pxnde.jpg",
    kicker: "Lyra ARTISAN FILMS",
    headline: "Welcome to the Family",
    subtext: "Welcome to the family. CLUB KID, the heart-stealing debut from writer-director-star Jordan Firstman is now playing.",
    cta: { label: "Get Tickets", href: "/movies/club-kid-84493/showtimes" },
  },
  {
    image: "/media/assets/home/hero/diqctkdvv33cjqjohksp.jpg",
    mobileImage: "/media/assets/home/hero/lhx83vb8tloqgsokan0l.jpg",
    kicker: "LYRA CLUB MEMBER EXCLUSIVE",
    headline: "All Debts Are Paid in Bonus Points",
    subtext: "Register and get tickets now to see PAPER TIGER by 11/29 and earn 500 Lyra Club® bonus points.",
    cta: { label: "Register Now", href: "/circle" },
    secondaryCta: { label: "Get Tickets", href: "/movies/paper-tiger-84308/showtimes", tone: "white" },
  },
  {
    image: "/media/assets/home/hero/qoxsfdxjxsy5alqtwjv9.jpg",
    mobileImage: "/media/assets/home/hero/y8ffedkqqv78ce5sgmom.jpg",
    headline: "Game On, Movie Buffs!",
    subtext: "Play the game, pick your favorite movie genres, and discover your next must-see movie at Lyra Cinemas this holiday season. Complete the game to score 100 Lyra Club Bonus Points!",
    cta: { label: "Play Now", href: "/movies", tone: "white" },
  },
];
export const homePromos = [
  "/media/assets/home/promos/lgxpatd7zmosmn6fwr5k.jpg",
  "/media/assets/home/promos/rwdrps89jj17t9eotdrt.jpg",
  "/media/assets/home/promos/itmuq98cd1aj5izgrmzj.jpg",
  "/media/assets/home/promos/druswlxbebtgwjgw51we.jpg",
  "/media/assets/home/promos/hv4sdtl45bdzojscj4ix.jpg",
  "/media/assets/home/promos/gnle3zujoik48du0pyaf.jpg",
  "/media/assets/home/promos/xd6gyktpppxooxnac1ez.jpg"
];
export const appImages = [
  "/media/assets/home/app/store-icon.png",
  "/media/assets/home/app/app-lp-web.png",
  "/media/assets/home/app/Desktop_Mock_2027.png"
];
export const foodImages = [
  "/media/assets/food/uin2jmzuv4tpginfttbu.jpg",
  "/media/assets/food/tp5tw3jmghyazjctxxzk.jpg",
  "/media/assets/food/vmzdqbyu0nauxyzkeg2d.jpg",
  "/media/assets/food/c8spkqtvniziz7tah5zg.jpg",
  "/media/assets/food/sjserk3egrytijdtntbk.jpg",
  "/media/assets/food/mhzufii2h3jg17sbaszg.jpg",
  "/media/assets/food/s6az85dokbjuzca84i7j.jpg",
  "/media/assets/food/kay03j3cipa9lkohhrh7.png",
  "/media/assets/food/tshvkpqyhjnbxh4gsydu.jpg",
  "/media/assets/food/lahclwr4w2lfpffu0coe.jpg",
  "/media/assets/food/p9p4u7411sfmedl5yf6w.png",
  "/media/assets/food/s5grayurnzlf8jzgbuvm.jpg",
  "/media/assets/food/znofq19dzvhkvamwzpw2.jpg",
  "/media/assets/food/t175ppvmerppdgpejjsy.jpg",
  "/media/assets/food/vs8jgkaymvcbwdifmwze.jpg",
  "/media/assets/food/qj5ztj8csse9p4i3xdbl.jpg",
  "/media/assets/food/wx7qd2m1kduwctouaox9.jpg"
];
export const stubImages = [
  "/media/assets/stubs/WaivedOnlineTicketFee_icons_RGB_(1).png",
  "/media/assets/stubs/FreeSizeUpgrades_PopcornDrink_icon_RGB_(1).png",
  "/media/assets/stubs/3D_See4Movies_RGB.png",
  "/media/assets/stubs/Logo_LYRAStubsPREMGO_Vertical_WhiteText_RGB_(2).png",
  "/media/assets/stubs/Logo_LYRAStubsALIST_Vertical_WhiteText_RGB.png",
  "/media/assets/stubs/popcornrefill_icon_RGB_sm25_(1).png",
  "/media/assets/stubs/3D_5DollarReward_Faster_RGB.png",
  "/media/assets/stubs/Logo_LYRAStubsINS_Vertical_BlackText_RGB.png",
  "/media/assets/stubs/3D_WaivedOnlineTicketFees_RGB.png",
  "/media/assets/stubs/Logo_LYRAStubsPRE_Vertical_BlackText_RGB.png",
  "/media/assets/stubs/WaivedOnlineTicketFee_icons_RGB_(1)_2.png",
  "/media/assets/stubs/3D_5DollarReward_RGB_shadow.png",
  "/media/assets/stubs/3D_WatchInAnyFormat_RGB.png",
  "/media/assets/stubs/Birthday_LargePopcornLargeDrink_icon_RGB_(1).png",
  "/media/assets/stubs/3D_HalfOffTuesAndWed_RGB.png",
  "/media/assets/stubs/cbuzz1vf1xhjh4qjxxqe.png",
  "/media/assets/stubs/fvqqgttw3sflt0xvkc47.png",
  "/media/assets/stubs/x3eu6hrwbsz0qqutltaq.png",
  "/media/assets/stubs/sbsbycfjptrvw4xjztpz.png",
  "/media/assets/stubs/zijsgtyml9rrkgvswlyl.jpg",
  "/media/assets/stubs/yz7rvcgxnp6udqyju4fh.jpg",
  "/media/assets/stubs/xvyxudxhzht4ann0njya.jpg",
  "/media/assets/stubs/zz1usvxhmzaydo1cr5un.jpg"
];
export const premiumFiles = {
  "biulfolessnzf7yjvadb.png": "/media/assets/premium/biulfolessnzf7yjvadb.png",
  "h6zndovuffn4hansukn0.png": "/media/assets/premium/h6zndovuffn4hansukn0.png",
  "zlcbdigrpphs69jgigxu.png": "/media/assets/premium/zlcbdigrpphs69jgigxu.png",
  "pmeuqwr83psohzynerkb.png": "/media/assets/premium/pmeuqwr83psohzynerkb.png",
  "xzfoh8web4aen2vah3dd.png": "/media/assets/premium/xzfoh8web4aen2vah3dd.png",
  "gcl29mr8zbjonca8rm4w.png": "/media/assets/premium/gcl29mr8zbjonca8rm4w.png",
  "kbzjcvpqbeqvdb6vdwgl.png": "/media/assets/premium/kbzjcvpqbeqvdb6vdwgl.png",
  "certified-fresh.png": "/media/assets/premium/certified-fresh.png",
  "IMAX_with_Laser_at_LYRA_logo_2019_wt_red.png": "/media/assets/premium/IMAX_with_Laser_at_LYRA_logo_2019_wt_red.png",
  "Dolby_SM.png": "/media/assets/premium/Dolby_SM.png",
  "RealD_SM.png": "/media/assets/premium/RealD_SM.png",
  "audience-fresh.png": "/media/assets/premium/audience-fresh.png",
  "screenx-at-lyra.png": "/media/assets/premium/screenx-at-lyra.png",
  "laser-at-lyra.png": "/media/assets/premium/laser-at-lyra.png",
  "PRIMELogo.png": "/media/assets/premium/PRIMELogo.png",
  "xl-at-lyra.png": "/media/assets/premium/xl-at-lyra.png"
} as const;
export const theatreImages = [
  "/media/assets/theatres/the-grove-14/127481.jpg",
  "/media/assets/theatres/the-grove-14/139103.jpg",
  "/media/assets/theatres/the-grove-14/iodncejizbejtpm26ses.jpg",
  "/media/assets/theatres/the-grove-14/cfmeeu8zl0df53qviti3.jpg",
  "/media/assets/theatres/the-grove-14/148054.jpg",
  "/media/assets/theatres/the-grove-14/dzufvdxj6zou4j8bl2np.jpg",
  "/media/assets/theatres/the-grove-14/138997.jpg",
  "/media/assets/theatres/the-grove-14/vpsji8khjbxrwpzj5xb5.jpg",
  "/media/assets/theatres/the-grove-14/yejosgt7pvsm1qjndurj.jpg"
];

export function foodImageFor(name: string, id: string): string {
  const n = name.toLowerCase();
  const rules: Array<[RegExp, number]> = [
    [/popcorn|kettle/, 0],
    [/ice|frozen|slush|sip/, 1],
    [/pretzel/, 2],
    [/cookie/, 3],
    [/slider|burger|sandwich|nugget|chicken/, 4],
    [/nacho/, 5],
    [/pizza|quesadilla|mac/, 6],
    [/drink|fountain|soda|lemonade|coffee|water|juice/, 7],
    [/candy|chocolate|gummy|mint|caramel|sour/, 8],
    [/hot dog|fries/, 9],
    [/beer|wine|ale|seltzer|lager/, 10],
    [/combo|tray/, 11],
  ];
  for (const [pattern, index] of rules) {
    if (pattern.test(n)) return foodImages[index % foodImages.length]!;
  }
  return foodImages[hashString(id) % foodImages.length]!;
}

export function theatreImage(id: string): string {
  return theatreImages[hashString(id) % theatreImages.length]!;
}

const formatLogos: Record<string, string> = {
  dolby: "/formats/dolby-cinema.svg",
  "dolby-3d": "/formats/dolby-cinema.svg",
  imax: "/formats/imax-blue.svg",
  "imax-3d": "/formats/imax-blue.svg",
  prime: "/formats/prime-at-lyra.svg",
  "prime-3d": "/formats/prime-at-lyra.svg",
  "reald-3d": "/formats/reald-3d.svg",
  screenx: "/formats/screenx.svg",
  laser: "/formats/laser-at-lyra.svg",
  "4dx": "/formats/4dx.svg",
};

export function formatLogo(format: string): string | undefined {
  return formatLogos[format];
}

export const stubLogos = {
  insider: "/lyra-logo.svg",
  go: "/lyra-logo.svg",
  premiere: "/lyra-logo.svg",
  alist: "/lyra-logo.svg",
};

export const stubBanners = stubImages.filter((file) => file.endsWith(".jpg"));
export const stubPerkIcons = stubImages.filter((file) => file.endsWith(".png") && !file.includes("/Logo_"));

export const criticsIcon = premiumFiles["certified-fresh.png"];
export const audienceIcon = premiumFiles["audience-fresh.png"];
