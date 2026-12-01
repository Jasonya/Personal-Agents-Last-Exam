import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { brand } from "../brand.ts";
import { CheckoutShell } from "../components/CheckoutShell.tsx";
import { SeatLegend, SeatMap, type ApiSeat } from "../components/SeatMap.tsx";
import { pillSolid } from "../components/Modal.tsx";
import { FakeQr } from "../components/Art.tsx";
import { useApp, type TicketCounts } from "../context/AppState.tsx";
import { paleCall, paleWrite } from "../pale.ts";
import { foodImageFor } from "../data/amcMedia.ts";
import { menuForTheatre } from "../data/food.ts";
import { formatMeta } from "../data/offerings.ts";
import { getMovie } from "../data/movies.ts";
import { getShowtimeById, isBookable } from "../data/showtimes.ts";
import { getTheatre } from "../data/theatres.ts";
import { quoteCart } from "../lib/pricing.ts";
import { money } from "../lib/utils.ts";
import { useTitle } from "../lib/useTitle.ts";
function useShowtime() {
  const { id = "" } = useParams();
  return { id, showtime: getShowtimeById(id) };
}

export function ShowtimeRedirect() {
  const { id = "" } = useParams();
  return <Navigate to={`/showtimes/${id}/tickets`} replace />;
}

function Missing({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-bold">{message}</h1>
      <Link to="/movies" className="mt-4 inline-block text-[var(--c-link)]">Browse movies</Link>
    </div>
  );
}

export function SeatPage() {
  const { showtime } = useShowtime();
  const { cart, setCart } = useApp();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [hideLegend, setHideLegend] = useState(false);
  const [message, setMessage] = useState("No seats selected.");
  const [rows, setRows] = useState<{ label: string; seats: ApiSeat[] }[]>([]);
  const [loadError, setLoadError] = useState("");
  useTitle("Select Seats");
  useEffect(() => {
    if (!showtime) return;
    const id = showtime.id;
    paleCall("reelvane.seats.get", { showtime_id: id }).then((result) => {
      const next = (result.rows as Array<{ label: string; seats: ApiSeat[] }>) || [];
      setRows(next.map((row) => ({
        label: row.label,
        seats: row.seats.map((seat) => ({ id: seat.id, kind: seat.kind || "recliner", taken: Boolean(seat.taken), pair: seat.pair })),
      })));
      setLoadError("");
    }).catch((error: Error) => setLoadError(error.message));
  }, [showtime]);

  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (!isBookable(showtime)) {
    return <Missing message="This showtime is no longer available." />;
  }
  const ticketCount = cart?.showtimeId === showtime.id ? ticketSum(cart.tickets) : 0;
  if (!cart || cart.showtimeId !== showtime.id || ticketCount === 0) {
    return <Navigate to={`/showtimes/${showtime.id}/tickets`} replace />;
  }
  const selected = cart.seats;

  function toggle(seat: ApiSeat) {
    if (!cart || cart.showtimeId !== showtime?.id || seat.taken) return;
    if (seat.kind === "companion" && !cart.seats.includes(seat.id) && seat.pair && !cart.seats.includes(seat.pair)) {
      setMessage("A companion seat can be held only with its wheelchair space.");
      return;
    }
    const has = cart.seats.includes(seat.id);
    if (!has && cart.seats.length >= ticketCount) {
      setMessage(`Choose ${ticketCount} seat${ticketCount === 1 ? "" : "s"} to match your tickets.`);
      return;
    }
    const seats = has ? cart.seats.filter((id) => id !== seat.id) : [...cart.seats, seat.id];
    setMessage(seats.length === ticketCount ? "Seats match your tickets." : `${seats.length} of ${ticketCount} seats selected.`);
    setCart({ ...cart, seats });
  }

  return (
    <CheckoutShell
      step="seats"
      title="Select Seats"
      showtime={showtime}
      footer={
        <>
          <p className="text-sm text-white/70">{selected.length} of {ticketCount} selected</p>
          <button
            type="button"
            className={selected.length !== ticketCount ? "inline-flex items-center justify-center rounded-full bg-neutral-600 px-5 py-2 text-sm font-bold text-white" : pillSolid}
            disabled={selected.length !== ticketCount}
            onClick={() => {
              const types = ticketTypes(cart.tickets, selected);
              paleWrite("reelvane.holds.create", {
                showtime_id: showtime.id,
                seats: selected,
                tickets: types,
              }).then((result) => {
                setCart({ ...cart, seats: selected, holdId: String(result.id) });
                navigate(`/showtimes/${showtime.id}/food`);
              }).catch((error: Error) => setMessage(error.message || "The hold was not saved."));
            }}
          >
            Continue
          </button>
        </>
      }
    >
      <div className="relative bg-[radial-gradient(ellipse_at_top,_#24306a_0%,_#12142b_42%,_#05060c_100%)]">
        <button
          type="button"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10"
          aria-pressed={expanded}
          aria-label={expanded ? "Collapse seat map" : "Expand seat map"}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "–" : "⤢"}
        </button>
        <p className="px-4 pt-4 text-sm" role="alert">{loadError || message}</p>
        {rows.length > 0 && (
          <SeatMap rows={rows} selected={selected} onToggle={toggle} />
        )}
        <aside className={`mx-4 mb-4 max-w-xs bg-[#14141c]/95 p-4 text-sm lg:fixed lg:bottom-24 lg:right-4 ${hideLegend ? "" : ""}`}>
          {hideLegend ? (
            <button type="button" className="text-[var(--c-link)]" onClick={() => setHideLegend(false)}>
              Seat Information
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Seat Information</h2>
                <button type="button" className="text-[var(--c-link)]" onClick={() => setHideLegend(true)}>
                  Hide
                </button>
              </div>
              <SeatLegend />
            </>
          )}
        </aside>
      </div>
    </CheckoutShell>
  );
}

function ticketSum(tickets: TicketCounts): number {
  return tickets.adult + tickets.child + tickets.senior;
}

function ticketTypes(tickets: TicketCounts, seats: string[]) {
  const types = [
    ...Array(tickets.adult).fill("adult"),
    ...Array(tickets.child).fill("child"),
    ...Array(tickets.senior).fill("senior"),
  ];
  return seats.map((seat, index) => ({ seat, type: types[index] || "adult" }));
}

export function TicketsPage() {
  const { showtime } = useShowtime();
  const { cart, setCart } = useApp();
  const navigate = useNavigate();
  useTitle("Tickets");
  useEffect(() => {
    if (!showtime) return;
    if (cart?.showtimeId === showtime.id) return;
    setCart({
      showtimeId: showtime.id,
      seats: [],
      tickets: { adult: 0, child: 0, senior: 0 },
      food: [],
    });
  }, [showtime, cart?.showtimeId, setCart]);
  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (!isBookable(showtime)) return <Missing message="This showtime is no longer available." />;
  if (!cart || cart.showtimeId !== showtime.id) return null;
  const quote = quoteCart(cart, showtime.format, showtime.discount);
  const assigned = ticketSum(cart.tickets);
  const ready = assigned > 0 && assigned <= brand.maxSeats;

  function setCount(key: keyof TicketCounts, next: number) {
    const tickets = { ...cart!.tickets, [key]: Math.max(0, next) };
    if (ticketSum(tickets) > brand.maxSeats) return;
    const seats = cart!.seats.slice(0, ticketSum(tickets));
    setCart({ ...cart!, tickets, seats });
  }

  return (
    <CheckoutShell
      step="tickets"
      title="Tickets"
      showtime={showtime}
      footer={
        <button type="button" className={pillSolid} disabled={!ready} onClick={() => navigate(`/showtimes/${showtime.id}/seats`)}>
          Continue
        </button>
      }
    >
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-xl font-bold">Ticket types</h2>
          <p className="mt-1 text-sm text-white/70">
            Choose how many tickets you need. You will pick the same number of seats next. Prices are generated{showtime.discount ? " and include the matinee reduction" : ""}.
          </p>
          <p className="mt-2 text-sm text-white/60">{assigned} ticket{assigned === 1 ? "" : "s"} selected. Up to {brand.maxSeats}.</p>
          <ul className="mt-4 divide-y divide-white/10">
            {(["adult", "child", "senior"] as const).map((type) => (
              <li key={type} className="flex items-center justify-between py-4">
                <div>
                  <p className="font-semibold capitalize">{type}</p>
                  <p className="text-sm text-white/70">{money(quote.unit[type])}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" className="h-8 w-8 rounded-full border" aria-label={`Decrease ${type}`} disabled={cart.tickets[type] === 0} onClick={() => setCount(type, cart.tickets[type] - 1)}>
                    –
                  </button>
                  <span className="w-6 text-center">{cart.tickets[type]}</span>
                  <button type="button" className="h-8 w-8 rounded-full border" aria-label={`Increase ${type}`} disabled={assigned >= brand.maxSeats} onClick={() => setCount(type, cart.tickets[type] + 1)}>
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-sm text-white/60">Adult prices shown are generated for this format and time of day.</p>
        </div>
        <OrderSummary showtimeId={showtime.id} />
      </div>
    </CheckoutShell>
  );
}

export function FoodStepPage() {
  const { showtime } = useShowtime();
  const { cart, setCart } = useApp();
  const navigate = useNavigate();
  const [showAllFood, setShowAllFood] = useState(false);
  useTitle("Food & Drink");
  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (!cart || cart.showtimeId !== showtime.id || cart.seats.length === 0) {
    return <Navigate to={`/showtimes/${showtime.id}/seats`} replace />;
  }

  function qty(id: string) {
    return cart?.food.find((line) => line.itemId === id)?.qty ?? 0;
  }

  function setQty(id: string, next: number) {
    if (!cart) return;
    const food = cart.food.filter((line) => line.itemId !== id);
    if (next > 0) food.push({ itemId: id, qty: next });
    setCart({ ...cart, food });
  }

  return (
    <CheckoutShell
      step="food"
      title="Food & Drink"
      showtime={showtime}
      footer={
        <button type="button" className={pillSolid} onClick={() => {
          if (!cart.holdId) {
            navigate(`/showtimes/${showtime.id}/guest`);
            return;
          }
          paleWrite("reelvane.checkout.preview", {
            hold_id: cart.holdId,
            lines: cart.food.map((line) => ({ id: line.itemId, qty: line.qty })),
          }).then(() => navigate(`/showtimes/${showtime.id}/guest`)).catch((error: Error) => {
            window.alert(error.message);
          });
        }}>
          Continue
        </button>
      }
    >
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="mb-3 text-sm text-white/70">Menu priced for this theatre. Options are listed under each item.</p>
          <ul className="grid gap-4 sm:grid-cols-2">
          {(showAllFood ? menuForTheatre(showtime.theatreId) : menuForTheatre(showtime.theatreId).slice(0, 12)).map((item) => (
            <li key={item.id} className="bg-[var(--c-card)] p-3">
              <img src={foodImageFor(item.name, item.id)} alt="" className="aspect-video w-full object-cover" />
              <h2 className="mt-2 font-bold">{item.name}</h2>
              <p className="text-sm text-white/70">{item.description}</p>
              {item.options && item.options.length > 0 && (
                <p className="text-xs text-white/50">Options: {item.options.map((option) => option.name).join(", ")}</p>
              )}
              <p className="mt-1 text-sm">{money(item.priceCents)}</p>
              <div className="mt-2 flex items-center gap-3">
                <button type="button" aria-label={`Decrease ${item.name}`} className="h-8 w-8 rounded-full border" disabled={qty(item.id) === 0} onClick={() => setQty(item.id, qty(item.id) - 1)}>–</button>
                <span>{qty(item.id)}</span>
                <button type="button" aria-label={`Increase ${item.name}`} className="h-8 w-8 rounded-full border" onClick={() => setQty(item.id, qty(item.id) + 1)}>+</button>
              </div>
            </li>
          ))}
          </ul>
          {menuForTheatre(showtime.theatreId).length > 12 && (
            <button type="button" className="mt-4 text-sm text-[var(--c-link)]" onClick={() => setShowAllFood((value) => !value)}>
              {showAllFood ? "Show fewer items" : "Show full menu"}
            </button>
          )}
        </div>
        <OrderSummary showtimeId={showtime.id} />
      </div>
    </CheckoutShell>
  );
}

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  card: string;
  expiry: string;
  cvv: string;
  zip: string;
}

function validate(form: FormState, now: Date): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.firstName.trim()) errors.firstName = "Enter a first name.";
  if (!form.lastName.trim()) errors.lastName = "Enter a last name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errors.email = "Enter an email address.";
  if (form.phone.replace(/\D/g, "").length !== 10) errors.phone = "Enter a 10-digit phone number.";
  const card = form.card.replace(/[\s-]/g, "");
  if (!/^\d{15,16}$/.test(card)) errors.card = "Enter a 15 or 16 digit card number. Any test number is accepted.";
  const match = /^(\d{2})\/(\d{2})$/.exec(form.expiry);
  if (!match) errors.expiry = "Use MM/YY.";
  else {
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    const end = new Date(year, month, 0, 23, 59, 59);
    if (month < 1 || month > 12 || end.getTime() < now.getTime()) errors.expiry = "Enter a future expiration date.";
  }
  if (!/^\d{3,4}$/.test(form.cvv)) errors.cvv = "Enter a 3 or 4 digit CVV.";
  if (!/^\d{5}$/.test(form.zip)) errors.zip = "Enter a 5-digit ZIP code.";
  return errors;
}

export function GuestPage() {
  const { showtime } = useShowtime();
  const { cart, user } = useApp();
  const navigate = useNavigate();
  useTitle("Stubs");
  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (!cart || cart.showtimeId !== showtime.id || cart.seats.length === 0) {
    return <Navigate to={`/showtimes/${showtime.id}/seats`} replace />;
  }
  return (
    <CheckoutShell
      step="guest"
      title="Stubs"
      showtime={showtime}
      footer={
        <div className="flex gap-3">
          <button type="button" className={pillSolid} onClick={() => navigate(`/showtimes/${showtime.id}/purchase`)}>
            Continue as guest
          </button>
          <button type="button" className="rounded-full border border-white px-5 py-2 text-sm font-bold" onClick={() => {
            if (!cart.holdId) return;
            paleWrite("reelvane.checkout.preview", { hold_id: cart.holdId, member: true, discount: "member" })
              .then(() => navigate(`/showtimes/${showtime.id}/purchase`))
              .catch((error: Error) => window.alert(error.message));
          }}>
            Continue as member
          </button>
        </div>
      }
    >
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[1.4fr_1fr]">
        <section className="bg-[var(--c-card)] p-6">
          <p className="text-xs font-bold tracking-[0.2em] text-[var(--c-red)]">{brand.shortName} {brand.rewardsName}</p>
          <h2 className="mt-2 text-3xl font-bold">{user ? `Signed in as ${user.firstName}` : "Sign in or continue as a guest"}</h2>
          <p className="mt-3 text-sm text-white/75">
            This sign-in stays on this computer. It does not contact a rewards service, and it does not charge a card.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/sign-in" className="rounded-full border border-white px-5 py-2 text-sm font-bold">Sign in</Link>
            <Link to="/join" className="rounded-full border border-white px-5 py-2 text-sm font-bold">Join</Link>
          </div>
        </section>
        <OrderSummary showtimeId={showtime.id} />
      </div>
    </CheckoutShell>
  );
}

export function PurchasePage() {
  const { showtime } = useShowtime();
  const { cart, user, setOrders, clearCart } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    email: user?.email ?? "",
    phone: "",
    card: "",
    expiry: "",
    cvv: "",
    zip: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [placed, setPlaced] = useState(false);
  useTitle("Purchase");
  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (placed) return null;
  if (!cart || cart.showtimeId !== showtime.id || cart.seats.length === 0) {
    return <Navigate to={`/showtimes/${showtime.id}/seats`} replace />;
  }
  const movie = getMovie(showtime.movieId);
  const theatre = getTheatre(showtime.theatreId);
  const quote = quoteCart(cart, showtime.format, showtime.discount);

  function field(key: keyof FormState, label: string, options?: { autoComplete?: string; inputMode?: "numeric" | "email" | "text" }) {
    return (
      <label className="block text-sm" htmlFor={key}>
        {label}
        <input
          id={key}
          name={key}
          autoComplete={options?.autoComplete}
          inputMode={options?.inputMode}
          value={form[key]}
          aria-invalid={errors[key] ? true : undefined}
          aria-describedby={errors[key] ? `${key}-error` : undefined}
          className="mt-1 w-full border border-white/20 bg-black px-3 py-2"
          onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
        />
        {errors[key] && (
          <span id={`${key}-error`} role="alert" className="mt-1 block text-[var(--c-red)]">
            {errors[key]}
          </span>
        )}
      </label>
    );
  }

  return (
    <CheckoutShell step="purchase" title="Purchase" showtime={showtime}>
      <form
        className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-[1.4fr_1fr]"
        onSubmit={(event) => {
          event.preventDefault();
          const nextErrors = validate(form, new Date());
          setErrors(nextErrors);
          if (Object.keys(nextErrors).length || !movie || !theatre || !cart.holdId) {
            if (!cart.holdId) setErrors((current) => ({ ...current, card: current.card || "Choose seats again so the hold is saved." }));
            return;
          }
          setPlaced(true);
          paleWrite("reelvane.checkout.confirm", {
            hold_id: cart.holdId,
            guest_name: `${form.firstName.trim()} ${form.lastName.trim()}`,
            card: form.card,
          }).then(async (result) => {
            const listed = await paleCall("reelvane.orders.list", {});
            const items = (listed.items as Array<Record<string, unknown>>) || [];
            setOrders(items.map((order) => ({
              id: String(order.id),
              createdAt: String(order.placed_at),
              email: form.email.trim(),
              showtimeId: String(order.showtime_id),
              movieTitle: movie.title,
              theatreName: `${brand.shortName} ${theatre.name}`,
              startsAt: showtime.startsAt,
              formatName: formatMeta[showtime.format].name,
              seats: order.seats as string[],
              tickets: cart.tickets,
              food: quote.foodLines,
              ticketCents: quote.ticketCents,
              feeCents: quote.feeCents,
              foodCents: quote.foodCents,
              taxCents: quote.taxCents,
              totalCents: Number(order.total_cents),
              status: String(order.status || ""),
            })));
            clearCart();
            navigate(`/showtimes/${showtime.id}/confirmation/${String(result.id)}`);
          }).catch((error: Error) => {
            setPlaced(false);
            setErrors({ card: error.message });
          });
        }}
      >
        <div className="space-y-3">
          <p className="rounded bg-[#15181b] p-3 text-sm text-white/80">
            Synthetic card. 4242 4242 4242 4242 is approved. A number ending in 0002 is declined. No card network is contacted.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("firstName", "First name", { autoComplete: "given-name" })}
            {field("lastName", "Last name", { autoComplete: "family-name" })}
          </div>
          {field("email", "Email", { autoComplete: "email", inputMode: "email" })}
          {field("phone", "Phone", { autoComplete: "tel", inputMode: "numeric" })}
          {field("card", "Card number", { autoComplete: "cc-number", inputMode: "numeric" })}
          <div className="grid grid-cols-3 gap-3">
            {field("expiry", "Expiration", { autoComplete: "cc-exp" })}
            {field("cvv", "CVV", { autoComplete: "cc-csc", inputMode: "numeric" })}
            {field("zip", "ZIP code", { autoComplete: "postal-code", inputMode: "numeric" })}
          </div>
          <button type="submit" className={pillSolid}>
            Place Order
          </button>
        </div>
        <OrderSummary showtimeId={showtime.id} />
      </form>
    </CheckoutShell>
  );
}

export function ConfirmationPage() {
  const { showtime } = useShowtime();
  const { orderId = "" } = useParams();
  const { orders } = useApp();
  const order = orders.find((item) => item.id === orderId);
  useTitle(order ? `Order ${order.id}` : "Order");
  if (!showtime) return <Missing message="That showtime could not be found." />;
  if (!order) {
    return <Missing message="That order is not saved in this browser." />;
  }
  return (
    <CheckoutShell step="confirmation" title="Order Confirmation" showtime={showtime}>
      <div className="mx-auto max-w-xl px-4 py-10 text-center">
        <h2 className="text-3xl font-bold">You're all set</h2>
        <p className="mt-2 text-white/70">Generated confirmation. No ticket was issued and no card was charged.</p>
        <div className="mx-auto mt-6 max-w-sm border border-dashed border-white/30 bg-[#111] p-5 text-left">
        <p className="text-sm uppercase tracking-wide text-white/60">Order number</p>
        <p className="text-3xl font-bold">{order.id}</p>
        <FakeQr value={order.id} className="mx-auto mt-4 h-32 w-32" />
        <p className="mt-6 text-lg font-semibold">{order.movieTitle}</p>
        <p className="text-sm text-white/75">{order.theatreName}</p>
        <p className="text-sm text-white/75">{new Date(order.startsAt).toLocaleString()} · {order.formatName}</p>
        <p className="mt-3 text-sm">Seats {order.seats.join(", ")}</p>
        {order.food.length > 0 && (
          <ul className="mt-3 text-sm text-white/75">
            {order.food.map((line) => (
              <li key={line.itemId}>{line.qty} × {line.name}</li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xl font-bold">Total {money(order.totalCents)}</p>
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/account" className={pillSolid}>View My Orders</Link>
          <Link to="/" className="rounded-full border border-white px-5 py-2 text-sm font-bold">Home</Link>
        </div>
      </div>
    </CheckoutShell>
  );
}

function OrderSummary({ showtimeId }: { showtimeId: string }) {
  const { cart } = useApp();
  const showtime = getShowtimeById(showtimeId);
  if (!cart || !showtime || cart.showtimeId !== showtime.id) return null;
  const quote = quoteCart(cart, showtime.format, showtime.discount);
  return (
    <aside className="h-fit bg-[var(--c-card)] p-4 text-sm">
      <h2 className="text-lg font-bold">Order summary</h2>
      <dl className="mt-3 space-y-2">
        <div className="flex justify-between"><dt>Tickets</dt><dd>{money(quote.ticketCents)}</dd></div>
        <div className="flex justify-between"><dt>Convenience fees</dt><dd>{money(quote.feeCents)}</dd></div>
        <div className="flex justify-between"><dt>Food & drink</dt><dd>{money(quote.foodCents)}</dd></div>
        <div className="flex justify-between"><dt>Tax</dt><dd>{money(quote.taxCents)}</dd></div>
        <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold"><dt>Total</dt><dd>{money(quote.totalCents)}</dd></div>
      </dl>
      <p className="mt-3 text-xs text-white/50">Sample amounts for this demo.</p>
    </aside>
  );
}
