export interface TierPerk {
  label: string;
  note?: string;
  /** One cell per tier: Insider, Premiere Go, Premiere, Lumina. */
  cells: [string | boolean, string | boolean, string | boolean, string | boolean];
}

export interface RewardsTier {
  id: "insider" | "go" | "premiere" | "alist";
  name: string;
  color: string;
  pointsPerDollar: number;
  feeWaiver: string;
  birthday: string;
  perks: string[];
}

export const tiers: RewardsTier[] = [
  {
    id: "insider",
    name: "Insider",
    color: "#2ec4e6",
    pointsPerDollar: 20,
    feeWaiver: "Fees apply",
    birthday: "Large popcorn",
    perks: ["20 points per $1", "Rewards for concessions", "Birthday popcorn", "Tuesday and Wednesday offers"],
  },
  {
    id: "go",
    name: "Premiere Go!",
    color: "#3ddc97",
    pointsPerDollar: 40,
    feeWaiver: "4+ tickets",
    birthday: "Large popcorn and a fountain drink",
    perks: ["40 points per $1", "Rewards for concessions and tickets", "Free size upgrades", "Birthday popcorn and a drink"],
  },
  {
    id: "premiere",
    name: "Premiere",
    color: "#f0c14a",
    pointsPerDollar: 100,
    feeWaiver: "Every time",
    birthday: "Large popcorn and a fountain drink",
    perks: ["100 points per $1", "Online fees waived every time", "Free size upgrades", "Exclusive screenings"],
  },
  {
    id: "alist",
    name: "Lumina",
    color: "#8e1528",
    pointsPerDollar: 100,
    feeWaiver: "Every time",
    birthday: "Large popcorn and a fountain drink",
    perks: ["100 points per $1", "Fees waived on every order", "Reservations included with the tier", "All Premiere perks"],
  },
];

export const tierComparison: TierPerk[] = [
  { label: "Points Per $1 Spent", note: "Earn a $5 reward for every 5,000 points", cells: ["20 POINTS", "40 POINTS", "100 POINTS", "100 POINTS"] },
  { label: "Rewards Can Be Redeemed For", cells: ["CONCESSIONS", "CONCESSIONS & TICKETS", "CONCESSIONS & TICKETS", "CONCESSIONS & TICKETS"] },
  { label: "Birthday Gift", cells: ["LARGE POPCORN", "LARGE POPCORN & FOUNTAIN DRINK", "LARGE POPCORN & FOUNTAIN DRINK", "LARGE POPCORN & FOUNTAIN DRINK"] },
  { label: "Waived Online Ticket Fees", cells: ["", "4+ TICKETS", "EVERY TIME", "EVERY TIME"] },
  { label: "50% off Tickets on Tuesdays & Wednesdays", cells: [true, true, true, true] },
  { label: "FREE Daily Large Popcorn Refill", cells: [true, true, true, true] },
  { label: "Exclusive Offers & Screenings", cells: [true, true, true, true] },
  { label: "Bonus Points Opportunities", cells: [true, true, true, true] },
  { label: "FREE Size Upgrades", note: "On popcorn and fountain drinks", cells: [false, true, true, true] },
  { label: "Multiple Reservations", cells: [false, false, false, true] },
];
