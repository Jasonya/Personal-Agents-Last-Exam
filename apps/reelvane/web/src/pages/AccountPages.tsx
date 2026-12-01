import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { paleCall, paleWrite } from "../pale.ts";
import { orderView } from "../lib/orderView.ts";
import { getTheatre } from "../data/theatres.ts";
import { rawShowtimes } from "../data/showtimes.ts";
import { appNow, money } from "../lib/utils.ts";
import type { Order } from "../context/AppState.tsx";
import { brand } from "../brand.ts";
import { useApp } from "../context/AppState.tsx";
import { useTitle } from "../lib/useTitle.ts";
import { pillSolid } from "../components/Modal.tsx";

export function SignInPage() {
  useTitle("Sign In");
  const { signIn } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = signIn(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/account");
  }

  return (
    <AuthCard title="Sign In">
      <form className="space-y-3" onSubmit={onSubmit}>
        {error && <p role="alert" className="text-sm text-[var(--c-red)]">{error}</p>}
        <label className="block text-sm" htmlFor="email">
          Email
          <input id="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <label className="block text-sm" htmlFor="password">
          Password
          <input id="password" type="password" required minLength={4} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <button type="submit" className={pillSolid}>Sign In</button>
      </form>
      <p className="mt-4 text-sm text-white/70">
        New here? <Link to="/join" className="text-[var(--c-link)]">Join Now</Link>
      </p>
    </AuthCard>
  );
}

export function JoinPage() {
  useTitle("Join Now");
  const { signUp } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [error, setError] = useState("");

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (form.password.length < 4) {
      setError("Use at least 4 characters. This password stays in this browser only.");
      return;
    }
    const result = signUp(form);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/account");
  }

  return (
    <AuthCard title={`Join ${brand.rewardsName}`}>
      <p className="mb-3 text-sm text-white/70">Demo only. The account is stored in this browser, not on a server.</p>
      <form className="space-y-3" onSubmit={onSubmit}>
        {error && <p role="alert" className="text-sm text-[var(--c-red)]">{error}</p>}
        <label className="block text-sm" htmlFor="first-name">First name
          <input id="first-name" required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <label className="block text-sm" htmlFor="last-name">Last name
          <input id="last-name" required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <label className="block text-sm" htmlFor="join-email">Email
          <input id="join-email" type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <label className="block text-sm" htmlFor="join-password">Password
          <input id="join-password" type="password" required minLength={4} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 w-full border border-white/20 bg-black px-3 py-2" />
        </label>
        <button type="submit" className={pillSolid}>Create Account</button>
      </form>
      <p className="mt-4 text-sm">
        Already joined? <Link to="/sign-in" className="text-[var(--c-link)]">Sign In</Link>
      </p>
    </AuthCard>
  );
}

export function AccountPage() {
  useTitle("My Account");
  const { user, orders, signOut, setOrders } = useApp();
  async function refresh() {
    const listed = await paleCall("reelvane.orders.list", {});
    const items = (listed.items as Array<Record<string, unknown>>) || [];
    setOrders(items.map((order) => orderView(order)));
  }
  useEffect(() => {
    const onFocus = () => { refresh().catch(() => undefined); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-bold">My Account</h1>
      {user ? (
        <p className="mt-3 text-white/80">
          Signed in as {user.firstName} {user.lastName} ({user.email}).{" "}
          <button type="button" className="text-[var(--c-link)]" onClick={signOut}>Sign out</button>
        </p>
      ) : (
        <p className="mt-3 text-white/80">
          You are browsing as a guest. Orders placed in this browser still appear below.{" "}
          <Link to="/sign-in" className="text-[var(--c-link)]">Sign in</Link>
        </p>
      )}
      <h2 className="mt-8 text-2xl font-bold">My Orders</h2>
      {orders.length === 0 ? (
        <p className="mt-3 text-sm text-white/70">You don't have any orders in this browser yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/10">
          {orders.map((order) => (
            <li key={order.id} className="py-4">
              <Link to={`/showtimes/${order.showtimeId}/confirmation/${order.id}`} className="font-bold text-[var(--c-link)]">
                {order.id}
              </Link>
              <p className="text-sm">{order.movieTitle} · {order.theatreName}</p>
              <p className="text-sm text-white/70">Seats {order.seats.join(", ")} · {money(order.totalCents)}{order.status ? ` · ${order.status}` : ""}</p>
              {!["cancelled", "refunded", "used"].includes(order.status || "") && (
                <div className="mt-2 flex flex-wrap gap-3 text-sm">
                  <button type="button" className="text-[var(--c-link)]" onClick={() => paleWrite("reelvane.cancel", { id: order.id }).then(refresh).catch((error: Error) => window.alert(error.message))}>Cancel</button>
                  <button type="button" className="text-[var(--c-link)]" onClick={() => paleWrite("reelvane.orders.refund", { order_id: order.id }).then(refresh).catch((error: Error) => window.alert(error.message))}>Request refund</button>
                  <ExchangePanel order={order} onDone={() => refresh().catch(() => undefined)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExchangePanel({ order, onDone }: { order: Order; onDone: () => void }) {
  const theatre = getTheatre(order.showtimeId.split("~")[0] || "");
  const [showId, setShowId] = useState("");
  const [seatId, setSeatId] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const shows = theatre ? rawShowtimes(theatre, appNow()).filter((show) => show.movieId === order.showtimeId.split("~")[1] && show.id !== order.showtimeId).slice(0, 8) : [];
  const chosen = shows.find((show) => show.id === showId);
  const premium = chosen && /imax|dolby|4dx|screenx|prime|laser/i.test(chosen.format) ? 500 : 0;
  const nextCents = chosen ? ((chosen.discount ? 1200 : 1699) + premium) * Math.max(1, order.seats.length) : order.totalCents;
  if (!open) {
    return <button type="button" className="text-[var(--c-link)]" onClick={() => setOpen(true)}>Exchange</button>;
  }
  return (
    <form className="mt-3 w-full space-y-2 text-sm" onSubmit={(event) => {
      event.preventDefault();
      paleWrite("reelvane.orders.exchange", { order_id: order.id, showtime_id: showId, seats: [seatId] }).then((result) => {
        const previous = Number(result.previous_cents ?? order.totalCents);
        const total = Number(result.total_cents ?? nextCents);
        setMessage(`Exchanged. Price difference ${money(total - previous)}.`);
        onDone();
      }).catch((error: Error) => setMessage(error.message));
    }}>
      <label className="block">Showtime
        <select className="mt-1 w-full bg-black" value={showId} onChange={(event) => { setShowId(event.target.value); setSeatId(""); paleCall("reelvane.seats.get", { showtime_id: event.target.value }).then((result) => {
          const rows = (result.rows as Array<{ seats: Array<{ id: string; taken?: boolean }> }>) || [];
          const openSeat = rows.flatMap((row) => row.seats).find((seat) => !seat.taken);
          if (openSeat) setSeatId(openSeat.id);
        }).catch((error: Error) => setMessage(error.message)); }}>
          <option value="">Choose a showtime</option>
          {shows.map((show) => <option key={show.id} value={show.id}>{show.format} {show.startsAt.slice(11, 16)}</option>)}
        </select>
      </label>
      <p>Price difference {money(nextCents - order.totalCents)} (estimate before the exchange).</p>
      <div className="flex gap-3">
        <button type="submit" className="text-[var(--c-link)]" disabled={!showId || !seatId}>Exchange seats</button>
        <button type="button" className="text-[var(--c-link)]" onClick={() => paleWrite("reelvane.orders.exchange", { order_id: order.id, showtime_id: "missing-show", seats: order.seats }).then(() => setMessage("That showtime was accepted.")).catch((error: Error) => setMessage(error.message))}>Try an unknown showtime</button>
      </div>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}

function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold">{title}</h1>
      <div className="mt-6 bg-[#15181b] p-5">{children}</div>
    </div>
  );
}
