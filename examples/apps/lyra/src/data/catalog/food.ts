import type { FoodItem } from "../types.ts";

export const catalogFood = [
  {
    "id": "popcorn-kids",
    "name": "Kids Popcorn",
    "description": "A small bag for one child.",
    "priceCents": 629,
    "category": "popcorn",
    "hue": 12,
    "options": [
      {
        "id": "butter",
        "name": "Butter",
        "priceCents": 0
      },
      {
        "id": "no-butter",
        "name": "No butter",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "popcorn-sm",
    "name": "Small Popcorn",
    "description": "A short bag, popped to order.",
    "priceCents": 719,
    "category": "popcorn",
    "hue": 40,
    "options": [
      {
        "id": "butter",
        "name": "Butter",
        "priceCents": 0
      },
      {
        "id": "light-butter",
        "name": "Light butter",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "popcorn-xl",
    "name": "Extra Large Popcorn",
    "description": "A tub meant for sharing.",
    "priceCents": 1099,
    "category": "popcorn",
    "hue": 68,
    "options": [
      {
        "id": "butter",
        "name": "Butter",
        "priceCents": 0
      },
      {
        "id": "caramel-drizzle",
        "name": "Caramel drizzle",
        "priceCents": 100
      }
    ]
  },
  {
    "id": "fountain-sm",
    "name": "Small Fountain Drink",
    "description": "One size down from the house cup.",
    "priceCents": 549,
    "category": "drinks",
    "hue": 96,
    "options": [
      {
        "id": "cola",
        "name": "Cola",
        "priceCents": 0
      },
      {
        "id": "lemon-lime",
        "name": "Lemon-lime",
        "priceCents": 0
      },
      {
        "id": "iced-tea",
        "name": "Iced tea",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "fountain-md",
    "name": "Medium Fountain Drink",
    "description": "A mid-size fountain pour.",
    "priceCents": 619,
    "category": "drinks",
    "hue": 124,
    "options": [
      {
        "id": "cola",
        "name": "Cola",
        "priceCents": 0
      },
      {
        "id": "lemon-lime",
        "name": "Lemon-lime",
        "priceCents": 0
      },
      {
        "id": "iced-tea",
        "name": "Iced tea",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "sparkling",
    "name": "Sparkling Water",
    "description": "Chilled sparkling water in a can.",
    "priceCents": 459,
    "category": "drinks",
    "hue": 152,
    "options": []
  },
  {
    "id": "coffee",
    "name": "Lobby Coffee",
    "description": "A hot cup from the lobby urn.",
    "priceCents": 399,
    "category": "drinks",
    "hue": 180,
    "options": [
      {
        "id": "regular",
        "name": "Regular",
        "priceCents": 0
      },
      {
        "id": "decaf",
        "name": "Decaf",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "frozen-lime",
    "name": "Frozen Lime Sip",
    "description": "A tart frozen drink, sample recipe.",
    "priceCents": 649,
    "category": "drinks",
    "hue": 208,
    "options": [
      {
        "id": "lime",
        "name": "Lime",
        "priceCents": 0
      },
      {
        "id": "cherry",
        "name": "Cherry",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "lemonade",
    "name": "Fresh Lemonade",
    "description": "House lemonade over ice.",
    "priceCents": 529,
    "category": "drinks",
    "hue": 236,
    "options": []
  },
  {
    "id": "candy-choco",
    "name": "Chocolate Bites",
    "description": "A shareable box of chocolate pieces.",
    "priceCents": 499,
    "category": "candy",
    "hue": 264,
    "options": []
  },
  {
    "id": "candy-sour",
    "name": "Sour Strips",
    "description": "Tart candy strips.",
    "priceCents": 479,
    "category": "candy",
    "hue": 292,
    "options": []
  },
  {
    "id": "candy-gummy",
    "name": "Gummy Mix",
    "description": "A mixed box of gummies.",
    "priceCents": 469,
    "category": "candy",
    "hue": 320,
    "options": []
  },
  {
    "id": "candy-mint",
    "name": "Mint Drops",
    "description": "Cool mints for the quiet scenes.",
    "priceCents": 399,
    "category": "candy",
    "hue": 348,
    "options": []
  },
  {
    "id": "candy-caramel",
    "name": "Caramel Squares",
    "description": "Soft caramel squares.",
    "priceCents": 489,
    "category": "candy",
    "hue": 16,
    "options": []
  },
  {
    "id": "nachos-lg",
    "name": "Large Nachos",
    "description": "A bigger tray with warm cheese.",
    "priceCents": 949,
    "category": "snacks",
    "hue": 44,
    "options": [
      {
        "id": "cheese",
        "name": "Cheese",
        "priceCents": 0
      },
      {
        "id": "cheese-and-jalape-os",
        "name": "Cheese and jalapeños",
        "priceCents": 100
      }
    ]
  },
  {
    "id": "pretzel-soft",
    "name": "Soft Pretzel",
    "description": "One salted pretzel.",
    "priceCents": 649,
    "category": "snacks",
    "hue": 72,
    "options": [
      {
        "id": "salt",
        "name": "Salt",
        "priceCents": 0
      },
      {
        "id": "cinnamon",
        "name": "Cinnamon",
        "priceCents": 100
      }
    ]
  },
  {
    "id": "nuggets",
    "name": "Crispy Nuggets",
    "description": "A basket of crispy nuggets.",
    "priceCents": 899,
    "category": "hot-food",
    "hue": 100,
    "options": [
      {
        "id": "plain",
        "name": "Plain",
        "priceCents": 0
      },
      {
        "id": "buffalo",
        "name": "Buffalo",
        "priceCents": 100
      }
    ]
  },
  {
    "id": "pizza",
    "name": "Personal Pizza",
    "description": "A personal cheese pizza.",
    "priceCents": 999,
    "category": "hot-food",
    "hue": 128,
    "options": [
      {
        "id": "cheese",
        "name": "Cheese",
        "priceCents": 0
      },
      {
        "id": "pepperoni",
        "name": "Pepperoni",
        "priceCents": 100
      }
    ]
  },
  {
    "id": "burger",
    "name": "Lobby Burger",
    "description": "A small grilled burger and pickle.",
    "priceCents": 1099,
    "category": "hot-food",
    "hue": 156,
    "options": []
  },
  {
    "id": "quesadilla",
    "name": "Cheese Quesadilla",
    "description": "A folded tortilla with melted cheese.",
    "priceCents": 849,
    "category": "hot-food",
    "hue": 184,
    "options": []
  },
  {
    "id": "mozzarella",
    "name": "Mozzarella Sticks",
    "description": "Fried cheese sticks with sauce.",
    "priceCents": 799,
    "category": "hot-food",
    "hue": 212,
    "options": []
  },
  {
    "id": "fries",
    "name": "Seasoned Fries",
    "description": "A carton of seasoned fries.",
    "priceCents": 599,
    "category": "hot-food",
    "hue": 240,
    "options": []
  },
  {
    "id": "chicken-sandwich",
    "name": "Crispy Chicken Sandwich",
    "description": "Crispy chicken on a toasted bun.",
    "priceCents": 1149,
    "category": "hot-food",
    "hue": 268,
    "options": []
  },
  {
    "id": "mac",
    "name": "Mac and Cheese Cup",
    "description": "A hot cup of macaroni and cheese.",
    "priceCents": 699,
    "category": "hot-food",
    "hue": 296,
    "options": []
  },
  {
    "id": "beer",
    "name": "House Lager",
    "description": "A draft lager for guests 21 and over. Sample listing only.",
    "priceCents": 899,
    "category": "alcohol",
    "hue": 324,
    "options": []
  },
  {
    "id": "ipa",
    "name": "Citrus Ale",
    "description": "A light ale. Service follows local law. Sample listing only.",
    "priceCents": 949,
    "category": "alcohol",
    "hue": 352,
    "options": []
  },
  {
    "id": "wine-red",
    "name": "Red Wine Pour",
    "description": "A small pour of house red. Sample listing only.",
    "priceCents": 1099,
    "category": "alcohol",
    "hue": 20,
    "options": []
  },
  {
    "id": "wine-white",
    "name": "White Wine Pour",
    "description": "A small pour of house white. Sample listing only.",
    "priceCents": 1099,
    "category": "alcohol",
    "hue": 48,
    "options": []
  },
  {
    "id": "seltzer",
    "name": "Spiked Seltzer",
    "description": "A canned seltzer. Sample listing only.",
    "priceCents": 849,
    "category": "alcohol",
    "hue": 76,
    "options": [
      {
        "id": "lime",
        "name": "Lime",
        "priceCents": 0
      },
      {
        "id": "berry",
        "name": "Berry",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "combo-classic",
    "name": "Classic Combo",
    "description": "Large popcorn and a large drink.",
    "priceCents": 1549,
    "category": "combos",
    "hue": 104,
    "options": [
      {
        "id": "butter-popcorn",
        "name": "Butter popcorn",
        "priceCents": 0
      },
      {
        "id": "plain-popcorn",
        "name": "Plain popcorn",
        "priceCents": 0
      }
    ]
  },
  {
    "id": "combo-family",
    "name": "Family Combo",
    "description": "Two popcorns and two drinks.",
    "priceCents": 2499,
    "category": "combos",
    "hue": 132,
    "options": []
  },
  {
    "id": "combo-kids",
    "name": "Kids Tray",
    "description": "Kids popcorn, a small drink, and a fruit snack.",
    "priceCents": 1149,
    "category": "combos",
    "hue": 160,
    "options": []
  },
  {
    "id": "combo-hot",
    "name": "Hot Combo",
    "description": "Nuggets, fries, and a medium drink.",
    "priceCents": 1699,
    "category": "combos",
    "hue": 188,
    "options": []
  },
  {
    "id": "combo-date",
    "name": "Date Night Combo",
    "description": "A popcorn to share and two drinks.",
    "priceCents": 1899,
    "category": "combos",
    "hue": 216,
    "options": []
  },
  {
    "id": "combo-premium",
    "name": "Premium Combo",
    "description": "Extra large popcorn, two drinks, and a candy.",
    "priceCents": 2199,
    "category": "combos",
    "hue": 244,
    "options": []
  }
] as FoodItem[];
