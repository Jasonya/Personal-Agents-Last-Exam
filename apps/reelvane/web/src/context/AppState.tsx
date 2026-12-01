import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface User {
  firstName: string;
  lastName: string;
  email: string;
}

interface Account extends User {
  password: string;
}

export interface CartFood {
  itemId: string;
  qty: number;
}

export interface TicketCounts {
  adult: number;
  child: number;
  senior: number;
}

export interface Cart {
  showtimeId: string;
  seats: string[];
  tickets: TicketCounts;
  food: CartFood[];
  holdId?: string;
}

export interface OrderLine {
  itemId: string;
  name: string;
  qty: number;
  priceCents: number;
}

export interface Order {
  id: string;
  createdAt: string;
  email: string;
  showtimeId: string;
  movieTitle: string;
  theatreName: string;
  startsAt: string;
  formatName: string;
  seats: string[];
  tickets: TicketCounts;
  food: OrderLine[];
  ticketCents: number;
  feeCents: number;
  foodCents: number;
  taxCents: number;
  totalCents: number;
  status?: string;
  refundState?: string;
  member?: boolean;
}

interface CookiePrefs {
  analytics: boolean;
  marketing: boolean;
}

interface Persisted {
  v: 1;
  currentTheatreId: string | null;
  favorites: string[];
  user: User | null;
  accounts: Account[];
  orders: Order[];
  promoDismissed: boolean;
  cookieDismissed: boolean;
  cookiePrefs: CookiePrefs;
  cart: Cart | null;
}

const KEY = "cinema-demo-v1";

function empty(): Persisted {
  return {
    v: 1,
    currentTheatreId: null,
    favorites: [],
    user: null,
    accounts: [],
    orders: [],
    promoDismissed: false,
    cookieDismissed: false,
    cookiePrefs: { analytics: false, marketing: false },
    cart: null,
  };
}

function load(): Persisted {
  try {
    const seeded = (window as unknown as { __PALE_ORDERS__?: Persisted["orders"] }).__PALE_ORDERS__;
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) as Persisted : empty();
    const base = parsed.v === 1 ? { ...empty(), ...parsed, cookiePrefs: { ...empty().cookiePrefs, ...parsed.cookiePrefs } } : empty();
    return seeded?.length ? { ...base, orders: seeded } : base;
  } catch {
    return empty();
  }
}

interface AppContextValue {
  currentTheatreId: string | null;
  favorites: string[];
  user: User | null;
  orders: Order[];
  promoDismissed: boolean;
  cookieDismissed: boolean;
  cookiePrefs: CookiePrefs;
  cart: Cart | null;
  setCurrentTheatre: (id: string) => void;
  toggleFavorite: (id: string) => void;
  dismissPromo: () => void;
  dismissCookie: () => void;
  saveCookiePrefs: (prefs: CookiePrefs) => void;
  signIn: (email: string, password: string) => { ok: true } | { ok: false; error: string };
  signUp: (account: Account) => { ok: true } | { ok: false; error: string };
  signOut: () => void;
  setCart: (cart: Cart | null | ((cart: Cart | null) => Cart | null)) => void;
  updateCart: (recipe: (cart: Cart) => Cart) => void;
  addOrder: (order: Order) => void;
  setOrders: (orders: Order[]) => void;
  clearCart: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => load());

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  const value = useMemo<AppContextValue>(() => {
    return {
      currentTheatreId: state.currentTheatreId,
      favorites: state.favorites,
      user: state.user,
      orders: state.orders,
      promoDismissed: state.promoDismissed,
      cookieDismissed: state.cookieDismissed,
      cookiePrefs: state.cookiePrefs,
      cart: state.cart,
      setCurrentTheatre: (id) => setState((prev) => ({ ...prev, currentTheatreId: id })),
      toggleFavorite: (id) =>
        setState((prev) => ({
          ...prev,
          favorites: prev.favorites.includes(id)
            ? prev.favorites.filter((item) => item !== id)
            : [...prev.favorites, id],
        })),
      dismissPromo: () => setState((prev) => ({ ...prev, promoDismissed: true })),
      dismissCookie: () => setState((prev) => ({ ...prev, cookieDismissed: true })),
      saveCookiePrefs: (prefs) =>
        setState((prev) => ({ ...prev, cookiePrefs: prefs, cookieDismissed: true })),
      signIn: (email, password) => {
        const account = state.accounts.find((item) => item.email.toLowerCase() === email.toLowerCase());
        if (!account || account.password !== password) {
          return { ok: false, error: "We don't recognize that email and password." };
        }
        const user = { firstName: account.firstName, lastName: account.lastName, email: account.email };
        setState((prev) => ({ ...prev, user }));
        return { ok: true };
      },
      signUp: (account) => {
        if (state.accounts.some((item) => item.email.toLowerCase() === account.email.toLowerCase())) {
          return { ok: false, error: "An account with that email is already saved in this browser." };
        }
        const user = { firstName: account.firstName, lastName: account.lastName, email: account.email };
        setState((prev) => ({ ...prev, accounts: [...prev.accounts, account], user }));
        return { ok: true };
      },
      signOut: () => setState((prev) => ({ ...prev, user: null })),
      setCart: (cart) => setState((prev) => ({ ...prev, cart: typeof cart === "function" ? cart(prev.cart) : cart })),
      updateCart: (recipe) =>
        setState((prev) => (prev.cart ? { ...prev, cart: recipe(prev.cart) } : prev)),
      addOrder: (order) => setState((prev) => ({ ...prev, orders: [order, ...prev.orders], cart: null })),
      setOrders: (orders) => setState((prev) => ({ ...prev, orders })),
      clearCart: () => setState((prev) => ({ ...prev, cart: null })),
    };
  }, [state]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
