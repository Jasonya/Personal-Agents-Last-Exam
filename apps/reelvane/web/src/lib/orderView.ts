import { brand } from "../brand.ts";
import { getMovie } from "../data/movies.ts";
import { getShowtimeById } from "../data/showtimes.ts";
import { getTheatre } from "../data/theatres.ts";
import type { Order } from "../context/AppState.tsx";

export function orderView(order: Record<string, unknown>): Order {
  const movie = getMovie(String(order.movie_id || ""));
  const theatre = getTheatre(String(order.theatre_id || ""));
  const seats = Array.isArray(order.seats) ? order.seats.map(String) : [];
  const show = getShowtimeById(String(order.showtime_id || ""));
  return {
    id: String(order.id),
    createdAt: String(order.placed_at || ""),
    email: String(order.guest_name || ""),
    showtimeId: String(order.showtime_id || ""),
    movieTitle: movie?.title || String(order.movie_id || "Film"),
    theatreName: theatre ? `${brand.shortName} ${theatre.name}` : String(order.theatre_id || "Theatre"),
    startsAt: show?.startsAt || String(order.placed_at || ""),
    formatName: String(order.format || movie?.formats?.[0] || ""),
    seats,
    tickets: { adult: seats.length || 1, child: 0, senior: 0 },
    food: [],
    ticketCents: Number(order.total_cents || 0),
    feeCents: 0,
    foodCents: 0,
    taxCents: 0,
    totalCents: Number(order.total_cents || 0),
    status: String(order.status || ""),
    ...(typeof order.refund_state === "string" && order.refund_state ? { refundState: order.refund_state } : {}),
    ...(order.member === true ? { member: true } : {}),
  };
}
