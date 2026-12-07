import { hashString } from "../lib/utils.ts";
import { catalogFood } from "./catalog/food.ts";
import type { FoodItem } from "./types.ts";

export const foodItems: FoodItem[] = [
  {
    id: "popcorn-lg",
    name: "Classic Popcorn",
    description: "Large bag, freshly popped. Sample menu price.",
    priceCents: 929,
    category: "popcorn",
    hue: 42,
    always: true,
  },
  {
    id: "popcorn-md",
    name: "Medium Popcorn",
    description: "A medium bag for one or two people.",
    priceCents: 819,
    category: "popcorn",
    hue: 36,
  },
  {
    id: "fountain",
    name: "Fountain Drink",
    description: "Large cup with one refill at the fountain.",
    priceCents: 679,
    category: "drinks",
    hue: 200,
  },
  {
    id: "frozen-sip",
    name: "Frozen Cherry Sip",
    description: "A bright frozen drink. Sample item, not a licensed product.",
    priceCents: 649,
    category: "drinks",
    hue: 340,
  },
  {
    id: "nachos",
    name: "Nachos",
    description: "Tortilla chips with warm cheese.",
    priceCents: 849,
    category: "snacks",
    hue: 28,
  },
  {
    id: "hot-dog",
    name: "Hot Dog",
    description: "Grilled hot dog on a bakery bun.",
    priceCents: 729,
    category: "snacks",
    hue: 12,
  },
  {
    id: "candy",
    name: "Candy Pack",
    description: "A shareable box of theatre candy.",
    priceCents: 499,
    category: "candy",
    hue: 320,
  },
  {
    id: "pretzel",
    name: "Pretzel Bites",
    description: "Salted bites with cheese sauce.",
    priceCents: 799,
    category: "snacks",
    hue: 30,
  },
  {
    id: "water",
    name: "Bottled Water",
    description: "Still water in a chilled bottle.",
    priceCents: 479,
    category: "drinks",
    hue: 190,
  },
  {
    id: "kids-combo",
    name: "Kids Combo",
    description: "Small popcorn, a small drink, and a fruit snack.",
    priceCents: 1049,
    category: "combos",
    hue: 80,
  },
];

export const allFood: FoodItem[] = [...foodItems, ...catalogFood];

export function getFood(id: string): FoodItem | undefined {
  return allFood.find((item) => item.id === id);
}

/** House items stay. Other dishes rotate by theatre so each location has its own menu. */
export function menuForTheatre(theatreId: string | null): FoodItem[] {
  const key = theatreId ?? "default";
  return allFood
    .filter((item) => item.always || hashString(`${key}:${item.id}`) % 4 !== 0)
    .map((item) =>
      item.always
        ? item
        : {
            ...item,
            priceCents: item.priceCents + (hashString(`${key}:${item.name}`) % 4) * 25,
          },
    );
}
