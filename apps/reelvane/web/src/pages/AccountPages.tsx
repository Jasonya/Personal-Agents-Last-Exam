import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { paleCall, paleWrite } from "../pale.ts";
import { brand } from "../brand.ts";
import { useApp } from "../context/AppState.tsx";
import { money } from "../lib/utils.ts";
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
    setOrders(items.map((order) => ({
      id: String(order.id),
      createdAt: String(order.placed_at || ""),
      email: String(order.guest_name || ""),
      showtimeId: String(order.showtime_id || ""),
      movieTitle: String(order.movie_id || ""),
      theatreName: String(order.theatre_id || ""),
      startsAt: String(order.placed_at || ""),
      formatName: String(order.format || ""),
      seats: (order.seats as string[]) || [],
      tickets: { adult: Array.isArray(order.seats) ? order.seats.length : 1, child: 0, senior: 0 },
      food: [],
      ticketCents: Number(order.total_cents || 0),
      feeCents: 0,
      foodCents: 0,
      taxCents: 0,
      totalCents: Number(order.total_cents || 0),
      status: String(order.status || ""),
    })));
  }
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
              <div className="mt-2 flex gap-3 text-sm">
                <button type="button" className="text-[var(--c-link)]" onClick={() => paleWrite("reelvane.cancel", { id: order.id }).then(refresh).catch((error: Error) => window.alert(error.message))}>Cancel</button>
                <button type="button" className="text-[var(--c-link)]" onClick={() => paleWrite("reelvane.orders.refund", { order_id: order.id }).then(refresh).catch((error: Error) => window.alert(error.message))}>Request refund</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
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
