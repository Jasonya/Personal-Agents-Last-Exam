import { hashString } from "../lib/utils.ts";

export type HeroCta = {
  label: string;
  href: string;
  /** AMC draws the second action, and the genre-quiz action, as a white pill. */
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
 * www.amctheatres.com returned Cloudflare's block page (not bypassed). Copy,
 * CTA targets, and Cloudinary public ids are from the 2026-11-29 Wayback
 * capture of that homepage (20261129021856). The same seven headlines appear
 * in a same-day public index of the live page. Visible "AMC" is replaced at
 * render time. CTA hrefs are in-app routes: there is no /sign-up/a-list or
 * /bonus-points page, and the genre quiz is an external site.
 */
export const homeHero: HomeHeroSlide[] = [
  {
    image: "/amc/assets/home/hero/vnp0a1rhe4rvfekcef9u.jpg",
    mobileImage: "/amc/assets/home/hero/uu1aooka4mtrift28fmt.jpg",
    headline: "Meet Our Family of Offers",
    subtext: "Order the Circle of Trust Snack Pack and The Focktail when you see FOCKER IN-LAW, now playing. See it by 12/6 to receive gifts from Shutterfly.",
    cta: { label: "Get Tickets", href: "/movies/focker-in-law-79564/showtimes" },
    secondaryCta: { label: "See All Offers", href: "/movies/focker-in-law-79564", tone: "white" },
  },
  {
    image: "/amc/assets/home/hero/qcqhsua88tuqfbwt2ogz.jpg",
    mobileImage: "/amc/assets/home/hero/ogockrnkwfrwji1wyaov.jpg",
    headline: "Magical Offers Await",
    subtext: "See Disney’s HEXED, now playing. Enter the world of witches with enchanting offers waiting to be discovered.",
    cta: { label: "Get Tickets", href: "/movies/disney-s-hexed-72478/showtimes" },
    secondaryCta: { label: "See All Offers", href: "/movies/disney-s-hexed-72478", tone: "white" },
  },
  {
    image: "/amc/assets/home/hero/icyd1p327wmtg1ql2l9n.jpg",
    mobileImage: "/amc/assets/home/hero/wzimetpbdduhpz6utmtp.jpg",
    headline: "Unwrap A-List for Just 99¢",
    subtext: "Naughty or nice, you deserve more movies. Save up to $29 on your first month of AMC Stubs A-List and enjoy up to 4 movies a week this holiday season.",
    cta: { label: "Join Now", href: "/amcstubs" },
  },
  {
    image: "/amc/assets/home/hero/df5ut8vvrp3xizrdcwfy.jpg",
    mobileImage: "/amc/assets/home/hero/f6ma4f4rbfxxdta7et5l.jpg",
    kicker: "AMC ARTISAN FILMS",
    headline: "The Fairytale Is Over",
    subtext: "Get tickets to see THE FURTHER MIS-ADVENTURES OF CLIFF BOOTH in IMAX at AMC, now playing.",
    cta: { label: "Get Tickets", href: "/movies/the-further-mis-adventures-of-cliff-booth-84204/showtimes" },
  },
  {
    image: "/amc/assets/home/hero/uqbte5nvh1oazcw1q6yb.jpg",
    mobileImage: "/amc/assets/home/hero/u2mazoleeq6sxi0pxnde.jpg",
    kicker: "AMC ARTISAN FILMS",
    headline: "Welcome to the Family",
    subtext: "Welcome to the family. CLUB KID, the heart-stealing debut from writer-director-star Jordan Firstman is now playing.",
    cta: { label: "Get Tickets", href: "/movies/club-kid-84493/showtimes" },
  },
  {
    image: "/amc/assets/home/hero/diqctkdvv33cjqjohksp.jpg",
    mobileImage: "/amc/assets/home/hero/lhx83vb8tloqgsokan0l.jpg",
    kicker: "AMC STUBS MEMBER EXCLUSIVE",
    headline: "All Debts Are Paid in Bonus Points",
    subtext: "Register and get tickets now to see PAPER TIGER by 11/29 and earn 500 AMC Stubs® bonus points.",
    cta: { label: "Register Now", href: "/amcstubs" },
    secondaryCta: { label: "Get Tickets", href: "/movies/paper-tiger-84308/showtimes", tone: "white" },
  },
  {
    image: "/amc/assets/home/hero/qoxsfdxjxsy5alqtwjv9.jpg",
    mobileImage: "/amc/assets/home/hero/y8ffedkqqv78ce5sgmom.jpg",
    headline: "Game On, Movie Buffs!",
    subtext: "Play the game, pick your favorite movie genres, and discover your next must-see movie at AMC Theatres this holiday season. Complete the game to score 100 AMC Stubs Bonus Points!",
    cta: { label: "Play Now", href: "/movies", tone: "white" },
  },
];
export const homePromos = [
  "/amc/assets/home/promos/lgxpatd7zmosmn6fwr5k.jpg",
  "/amc/assets/home/promos/rwdrps89jj17t9eotdrt.jpg",
  "/amc/assets/home/promos/itmuq98cd1aj5izgrmzj.jpg",
  "/amc/assets/home/promos/druswlxbebtgwjgw51we.jpg",
  "/amc/assets/home/promos/hv4sdtl45bdzojscj4ix.jpg",
  "/amc/assets/home/promos/gnle3zujoik48du0pyaf.jpg",
  "/amc/assets/home/promos/xd6gyktpppxooxnac1ez.jpg"
];
export const appImages = [
  "/amc/assets/home/app/store-icon.png",
  "/amc/assets/home/app/app-lp-web.png",
  "/amc/assets/home/app/Desktop_Mock_2027.png"
];
export const foodImages = [
  "/amc/assets/food/uin2jmzuv4tpginfttbu.jpg",
  "/amc/assets/food/tp5tw3jmghyazjctxxzk.jpg",
  "/amc/assets/food/vmzdqbyu0nauxyzkeg2d.jpg",
  "/amc/assets/food/c8spkqtvniziz7tah5zg.jpg",
  "/amc/assets/food/sjserk3egrytijdtntbk.jpg",
  "/amc/assets/food/mhzufii2h3jg17sbaszg.jpg",
  "/amc/assets/food/s6az85dokbjuzca84i7j.jpg",
  "/amc/assets/food/kay03j3cipa9lkohhrh7.png",
  "/amc/assets/food/tshvkpqyhjnbxh4gsydu.jpg",
  "/amc/assets/food/lahclwr4w2lfpffu0coe.jpg",
  "/amc/assets/food/p9p4u7411sfmedl5yf6w.png",
  "/amc/assets/food/s5grayurnzlf8jzgbuvm.jpg",
  "/amc/assets/food/znofq19dzvhkvamwzpw2.jpg",
  "/amc/assets/food/t175ppvmerppdgpejjsy.jpg",
  "/amc/assets/food/vs8jgkaymvcbwdifmwze.jpg",
  "/amc/assets/food/qj5ztj8csse9p4i3xdbl.jpg",
  "/amc/assets/food/wx7qd2m1kduwctouaox9.jpg"
];
export const stubImages = [
  "/amc/assets/stubs/WaivedOnlineTicketFee_icons_RGB_(1).png",
  "/amc/assets/stubs/FreeSizeUpgrades_PopcornDrink_icon_RGB_(1).png",
  "/amc/assets/stubs/3D_See4Movies_RGB.png",
  "/amc/assets/stubs/Logo_AMCStubsPREMGO_Vertical_WhiteText_RGB_(2).png",
  "/amc/assets/stubs/Logo_AMCStubsALIST_Vertical_WhiteText_RGB.png",
  "/amc/assets/stubs/popcornrefill_icon_RGB_sm25_(1).png",
  "/amc/assets/stubs/3D_5DollarReward_Faster_RGB.png",
  "/amc/assets/stubs/Logo_AMCStubsINS_Vertical_BlackText_RGB.png",
  "/amc/assets/stubs/3D_WaivedOnlineTicketFees_RGB.png",
  "/amc/assets/stubs/Logo_AMCStubsPRE_Vertical_BlackText_RGB.png",
  "/amc/assets/stubs/WaivedOnlineTicketFee_icons_RGB_(1)_2.png",
  "/amc/assets/stubs/3D_5DollarReward_RGB_shadow.png",
  "/amc/assets/stubs/3D_WatchInAnyFormat_RGB.png",
  "/amc/assets/stubs/Birthday_LargePopcornLargeDrink_icon_RGB_(1).png",
  "/amc/assets/stubs/3D_HalfOffTuesAndWed_RGB.png",
  "/amc/assets/stubs/cbuzz1vf1xhjh4qjxxqe.png",
  "/amc/assets/stubs/fvqqgttw3sflt0xvkc47.png",
  "/amc/assets/stubs/x3eu6hrwbsz0qqutltaq.png",
  "/amc/assets/stubs/sbsbycfjptrvw4xjztpz.png",
  "/amc/assets/stubs/zijsgtyml9rrkgvswlyl.jpg",
  "/amc/assets/stubs/yz7rvcgxnp6udqyju4fh.jpg",
  "/amc/assets/stubs/xvyxudxhzht4ann0njya.jpg",
  "/amc/assets/stubs/zz1usvxhmzaydo1cr5un.jpg"
];
export const premiumFiles = {
  "biulfolessnzf7yjvadb.png": "/amc/assets/premium/biulfolessnzf7yjvadb.png",
  "h6zndovuffn4hansukn0.png": "/amc/assets/premium/h6zndovuffn4hansukn0.png",
  "zlcbdigrpphs69jgigxu.png": "/amc/assets/premium/zlcbdigrpphs69jgigxu.png",
  "pmeuqwr83psohzynerkb.png": "/amc/assets/premium/pmeuqwr83psohzynerkb.png",
  "xzfoh8web4aen2vah3dd.png": "/amc/assets/premium/xzfoh8web4aen2vah3dd.png",
  "gcl29mr8zbjonca8rm4w.png": "/amc/assets/premium/gcl29mr8zbjonca8rm4w.png",
  "kbzjcvpqbeqvdb6vdwgl.png": "/amc/assets/premium/kbzjcvpqbeqvdb6vdwgl.png",
  "certified-fresh.png": "/amc/assets/premium/certified-fresh.png",
  "IMAX_with_Laser_at_AMC_logo_2019_wt_red.png": "/amc/assets/premium/IMAX_with_Laser_at_AMC_logo_2019_wt_red.png",
  "Dolby_SM.png": "/amc/assets/premium/Dolby_SM.png",
  "RealD_SM.png": "/amc/assets/premium/RealD_SM.png",
  "audience-fresh.png": "/amc/assets/premium/audience-fresh.png",
  "screenx-at-amc.png": "/amc/assets/premium/screenx-at-amc.png",
  "laser-at-amc.png": "/amc/assets/premium/laser-at-amc.png",
  "PRIMELogo.png": "/amc/assets/premium/PRIMELogo.png",
  "xl-at-amc.png": "/amc/assets/premium/xl-at-amc.png"
} as const;
export const theatreImages = [
  "/amc/assets/theatres/the-grove-14/127481.jpg",
  "/amc/assets/theatres/the-grove-14/139103.jpg",
  "/amc/assets/theatres/the-grove-14/iodncejizbejtpm26ses.jpg",
  "/amc/assets/theatres/the-grove-14/cfmeeu8zl0df53qviti3.jpg",
  "/amc/assets/theatres/the-grove-14/148054.jpg",
  "/amc/assets/theatres/the-grove-14/dzufvdxj6zou4j8bl2np.jpg",
  "/amc/assets/theatres/the-grove-14/138997.jpg",
  "/amc/assets/theatres/the-grove-14/vpsji8khjbxrwpzj5xb5.jpg",
  "/amc/assets/theatres/the-grove-14/yejosgt7pvsm1qjndurj.jpg"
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
  prime: "/formats/prime-at-amc.svg",
  "prime-3d": "/formats/prime-at-amc.svg",
  "reald-3d": "/formats/reald-3d.svg",
  screenx: "/formats/screenx.svg",
  laser: "/formats/laser-at-amc.svg",
  "4dx": "/formats/4dx.svg",
};

export function formatLogo(format: string): string | undefined {
  return formatLogos[format];
}

export const stubLogos = {
  insider: "/amc/assets/stubs/Logo_AMCStubsINS_Vertical_BlackText_RGB.png",
  go: "/amc/assets/stubs/Logo_AMCStubsPREMGO_Vertical_WhiteText_RGB_(2).png",
  premiere: "/amc/assets/stubs/Logo_AMCStubsPRE_Vertical_BlackText_RGB.png",
  alist: "/amc/assets/stubs/Logo_AMCStubsALIST_Vertical_WhiteText_RGB.png",
};

export const stubBanners = stubImages.filter((file) => file.endsWith(".jpg"));
export const stubPerkIcons = stubImages.filter((file) => file.endsWith(".png") && !file.includes("/Logo_"));

export const criticsIcon = premiumFiles["certified-fresh.png"];
export const audienceIcon = premiumFiles["audience-fresh.png"];
