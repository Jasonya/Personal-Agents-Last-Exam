import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as bridge from "../lib/bridge.ts";
import { setVirtualNow } from "../lib/clock.ts";
import { setReservations } from "../data/seats.ts";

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
}

interface CookiePrefs {
  analytics: boolean;
  marketing: boolean;
}


interface Shopping {
  currentTheatreId: string | null;
  favorites: string[];
  user: User | null;
  promoDismissed: boolean;
  cookieDismissed: boolean;
  cookiePrefs: CookiePrefs;
  cart: Cart | null;
}
interface Snapshot extends Shopping { orders: Order[]; virtualNow: string }
interface AppContextValue extends Snapshot {
  setCurrentTheatre: (id: string) => void;
  toggleFavorite: (id: string) => void;
  dismissPromo: () => void;
  dismissCookie: () => void;
  saveCookiePrefs: (prefs: CookiePrefs) => void;
  signIn: (email: string, password: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  signUp: (account: Account) => Promise<{ ok: true } | { ok: false; error: string }>;
  signOut: () => void;
  setCart: (cart: Cart | null) => void;
  updateCart: (recipe: (cart: Cart) => Cart) => void;
  purchase: (email: string) => Promise<Order>;
  clearCart: () => void;
}
const AppContext = createContext<AppContextValue | null>(null);
function snapshot(receipt: bridge.Receipt): Snapshot {
  setVirtualNow(String(receipt.virtual_now));
  setReservations(receipt.reservations as Record<string, string[]>);
  return { ...(receipt.shopping as Shopping), orders: receipt.orders as Order[], virtualNow: String(receipt.virtual_now) };
}
export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const refreshState = async () => {
    const mark = sequence.current;
    try { const result = await bridge.refresh(); if (mark === sequence.current) { setState(snapshot(result)); setError(""); } }
    catch (err) { setError((err as Error).message); }
  };
  useEffect(() => {
    let active = true;
    bridge.connect().then(result => { if (active) setState(snapshot(result)); }).catch(err => { if (active) setError(err.message); });
    const refresh = () => { if (!bridge.isWriting()) void refreshState(); };
    const timer = setInterval(refresh, 3000);
    window.addEventListener("focus", refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const value = useMemo<AppContextValue | null>(() => {
    if (!state) return null;
    const apply = async (name: string, args: Record<string, unknown>) => {
      const mark = ++sequence.current;
      try { const result = await bridge.write(name, args); if (mark === sequence.current) { setState(snapshot(result)); setError(""); } return result; }
      catch (err) { setError((err as Error).message); await refreshState(); throw err; }
    };
    const patch = (change: Partial<Shopping>) => {
      setState(previous => previous ? { ...previous, ...change } : previous);
      void apply("lyra.shopping.update", { patch: change }).catch(() => {});
    };
    const auth = async (name: string, args: Record<string, unknown>): Promise<{ok:true}|{ok:false;error:string}> => {
      try { await apply(name, args); return {ok:true}; } catch (err) { return {ok:false,error:(err as Error).message}; }
    };
    return { ...state,
      setCurrentTheatre: id => patch({ currentTheatreId: id }),
      toggleFavorite: id => patch({ favorites: state.favorites.includes(id) ? state.favorites.filter(x=>x!==id) : [...state.favorites,id] }),
      dismissPromo: () => patch({ promoDismissed: true }),
      dismissCookie: () => patch({ cookieDismissed: true }),
      saveCookiePrefs: cookiePrefs => patch({ cookiePrefs, cookieDismissed: true }),
      signIn: (email,password) => auth("lyra.account.sign_in", {email,password}),
      signUp: account => auth("lyra.account.join", {...account}),
      signOut: () => { void apply("lyra.account.sign_out", {}).catch(() => {}); },
      setCart: cart => patch({cart}),
      updateCart: recipe => { if (state.cart) patch({cart:recipe(state.cart)}); },
      purchase: async email => (await apply("lyra.checkout.purchase", {email})).order as Order,
      clearCart: () => patch({cart:null}),
    };
  }, [state]);
  if (!value) return <main className="mx-auto max-w-xl p-8"><h1 className="text-2xl font-bold">Lyra Cinemas</h1><p role="status">{error || "Connecting to your cinema…"}</p>{error && <button onClick={() => location.reload()}>Reconnect</button>}</main>;
  return <AppContext.Provider value={value}>{error && <aside role="alert" className="sticky top-0 z-50 bg-red-950 p-3">{error} <button onClick={() => void refreshState()}>Refresh</button></aside>}{children}</AppContext.Provider>;
}
export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
