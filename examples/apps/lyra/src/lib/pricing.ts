import { brand, type TicketType } from "../brand.ts";
import type { Cart, OrderLine } from "../context/AppState.tsx";
import { menuForTheatre } from "../data/food.ts";
import type { FormatId } from "../data/types.ts";
import { ticketCents } from "./utils.ts";

export interface Quote {
  unit: Record<TicketType, number>;
  ticketCents: number;
  feeCents: number;
  foodCents: number;
  taxCents: number;
  totalCents: number;
  foodLines: OrderLine[];
}

export function quoteCart(cart: Cart, format: FormatId, matinee = false): Quote {
  const unit: Record<TicketType, number> = {
    adult: ticketCents("adult", format, matinee),
    child: ticketCents("child", format, matinee),
    senior: ticketCents("senior", format, matinee),
  };
  const ticketTotal =
    cart.tickets.adult * unit.adult + cart.tickets.child * unit.child + cart.tickets.senior * unit.senior;
  const feeCents = brand.convenienceFeeCents * (cart.tickets.adult + cart.tickets.child + cart.tickets.senior);
  const menu = menuForTheatre(cart.showtimeId.split("~")[0] ?? null);
  const foodLines: OrderLine[] = cart.food
    .filter((line) => line.qty > 0)
    .map((line) => {
      const item = menu.find((item) => item.id === line.itemId);
      return {
        itemId: line.itemId,
        name: item?.name ?? "Item",
        qty: line.qty,
        priceCents: item?.priceCents ?? 0,
      };
    });
  const foodCents = foodLines.reduce((sum, line) => sum + line.priceCents * line.qty, 0);
  const taxCents = Math.round((ticketTotal + feeCents + foodCents) * brand.taxRate);
  return {
    unit,
    ticketCents: ticketTotal,
    feeCents,
    foodCents,
    taxCents,
    totalCents: ticketTotal + feeCents + foodCents + taxCents,
    foodLines,
  };
}
