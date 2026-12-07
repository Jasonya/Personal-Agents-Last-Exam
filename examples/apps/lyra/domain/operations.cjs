'use strict';
const catalog = require('./catalog.cjs');
const {fail} = require('./domain-utils.cjs');
function showing(id) {
  const show = catalog.getShowtimeById(id);
  if (!show) fail('not_found', 'Showtime not found.');
  return show;
}
function seatsFor(show) {
  const theatre = catalog.getTheatre(show.theatreId);
  const auditorium = theatre.auditoriums.find(a => a.id === show.auditoriumId);
  return catalog.seatRows(auditorium.layout, `${theatre.id}:${auditorium.id}`).flatMap(row => row.seats);
}
function available(data, show) {
  const held = new Set(data.holds.filter(h => h.showtime_id === show.id && h.status !== 'released').flatMap(h => h.seat_ids));
  const initial = seatsFor(show).filter(seat => !catalog.isSeedSeatOccupied(show.id, seat));
  const permitted = data.inventory[show.id]?.open_seats;
  return initial.filter(seat => !held.has(seat.id) && (!permitted || permitted.includes(seat.id)));
}
function reservations(data) {
  const out = {};
  for (const id of new Set([...Object.keys(data.inventory), ...data.holds.map(h => h.showtime_id)])) {
    const show = showing(id), open = new Set(available(data, show).map(s => s.id));
    out[id] = seatsFor(show).filter(s => !open.has(s.id)).map(s => s.id);
  }
  return out;
}
function publicState(ctx, data) {
  return {shopping: data.shopping, orders: data.orders, virtual_now: ctx.virtual_now, reservations: reservations(data)};
}
function describe(data, show) {
  return {...show, movie_id: show.movieId, theatre: catalog.getTheatre(show.theatreId).name,
    starts_at: show.startsAt, seats_open: available(data, show).length,
    available_seats: available(data, show).map(s => s.id)};
}
function checkCart(data, cart, complete = false) {
  const show = showing(cart.showtimeId);
  const count = Object.values(cart.tickets).reduce((a,b) => a+b, 0);
  if (count > catalog.brand.maxSeats || cart.seats.length > count || new Set(cart.seats).size !== cart.seats.length) fail('invalid_arguments', 'Ticket and seat counts do not match.');
  const seats = new Set(seatsFor(show).map(s => s.id));
  if (cart.seats.some(id => !seats.has(id))) fail('invalid_arguments', 'Seat does not exist in this auditorium.');
  const menu = catalog.menuForTheatre(show.theatreId);
  if (new Set(cart.food.map(f=>f.itemId)).size !== cart.food.length || cart.food.some(f=>!menu.some(m=>m.id===f.itemId))) fail('invalid_arguments', 'Choose an item on this theatre menu.');
  if (complete) {
    if (count < 1 || count !== cart.seats.length) fail('invalid_arguments', 'Choose one seat for each ticket.');
    if (!catalog.isBookable(show)) fail('invalid_state', 'This showtime is no longer available.');
    const open = new Set(available(data, show).map(s => s.id));
    if (cart.seats.some(id => !open.has(id))) fail('invalid_state', 'A selected seat is no longer available. Choose your seats again.');
  }
  return {show, quote: catalog.quoteCart(cart, show.format, show.discount)};
}
function createHold(ctx, data, cart) {
  const {show, quote} = checkCart(data, cart, true);
  let n = 1; while (data.holds.some(h=>h.id===`hold-${n}`)) n++;
  const hold = {id:`hold-${n}`,showtime_id:show.id,seats:cart.seats.length,seat_ids:[...cart.seats],
    amount_cents:quote.totalCents,status:'held',created_at:ctx.virtual_now,cart:structuredClone(cart)};
  data.holds.push(hold);
  return hold;
}
function confirm(ctx, data, hold, email) {
  if (hold.status !== 'held') fail('invalid_state', 'Only an active hold can be purchased.');
  const show = showing(hold.showtime_id);
  if (!catalog.isBookable(show)) fail('invalid_state', 'This showtime is no longer available.');
  const quote = catalog.quoteCart(hold.cart, show.format, show.discount);
  const order = {id:`CT-${hold.id.slice(5)}`,createdAt:ctx.virtual_now,email,
    showtimeId:show.id,movieTitle:catalog.getMovie(show.movieId).title,
    theatreName:`${catalog.brand.shortName} ${catalog.getTheatre(show.theatreId).name}`,
    startsAt:show.startsAt,formatName:catalog.formatMeta[show.format].name,seats:[...hold.seat_ids],
    tickets:hold.cart.tickets,food:quote.foodLines,ticketCents:quote.ticketCents,feeCents:quote.feeCents,
    foodCents:quote.foodCents,taxCents:quote.taxCents,totalCents:quote.totalCents};
  hold.status='purchased'; data.orders.unshift(order); data.shopping.cart=null;
  return order;
}
function handleTool(ctx, data, name, args) {
  catalog.setVirtualNow(ctx.virtual_now);
  ctx.log?.(`${name}.started`, {});
  let result;
  if (name==='lyra.movies.list') result={movies:catalog.movies.filter(m=>!args.query||m.title.toLowerCase().includes(args.query.toLowerCase()))};
  else if (name==='lyra.movies.get') {const movie=catalog.getMovie(args.id);if(!movie)fail('not_found','Movie not found.');result={movie};}
  else if (name==='lyra.showtimes.list') {
    const theatre=catalog.getTheatre(args.theatre_id||data.shopping.currentTheatreId||'burbank-16');
    if(!theatre)fail('not_found','Theatre not found.');
    const day=args.date?catalog.parseYmd(args.date):catalog.virtualNow();
    if(args.date&&catalog.formatYmd(day)!==args.date)fail('invalid_arguments','Choose a valid calendar date.');
    result={showtimes:catalog.rawShowtimes(theatre,day).filter(s=>(!args.movie_id||s.movieId===args.movie_id)&&(!args.format||s.format===args.format)).map(s=>describe(data,s))};
  } else if (name==='lyra.showtimes.get') result={showtime:describe(data,showing(args.id))};
  else if (name==='lyra.shopping.get') result=publicState(ctx,data);
  else if (name==='lyra.shopping.update') {
    const patch=args.patch;
    if(patch.currentTheatreId && !catalog.getTheatre(patch.currentTheatreId))fail('not_found','Theatre not found.');
    if(patch.favorites?.some(id=>!catalog.getTheatre(id)))fail('not_found','Favourite theatre not found.');
    if(patch.cart)checkCart(data,patch.cart);
    Object.assign(data.shopping,patch);result=publicState(ctx,data);
  } else if (name==='lyra.account.join') {
    if(data.accounts.some(a=>a.email.toLowerCase()===args.email.toLowerCase()))fail('invalid_arguments','An account with that email already exists in this run.');
    const {firstName,lastName,email,password}=args;
    data.accounts.push({firstName,lastName,email,password});data.shopping.user={firstName,lastName,email};result=publicState(ctx,data);
  } else if (name==='lyra.account.sign_in') {
    const account=data.accounts.find(a=>a.email.toLowerCase()===args.email.toLowerCase()&&a.password===args.password);
    if(!account)fail('invalid_arguments',"We don't recognize that email and password.");
    const {firstName,lastName,email}=account;data.shopping.user={firstName,lastName,email};result=publicState(ctx,data);
  } else if (name==='lyra.account.sign_out') {data.shopping.user=null;result=publicState(ctx,data);}
  else if (name==='lyra.checkout.quote') {
    const {show,quote}=checkCart(data,args.cart);result={showtime_id:show.id,...quote};
  } else if (name==='lyra.holds.create') {
    const hold=createHold(ctx,data,args.cart);result={id:hold.id,hold,amount_cents:hold.amount_cents};
  } else if (name==='lyra.checkout.confirm') {
    const hold=data.holds.find(h=>h.id===args.id);if(!hold)fail('not_found','Hold not found.');
    const order=confirm(ctx,data,hold,args.email);result={id:order.id,hold,order,...publicState(ctx,data)};
  } else if (name==='lyra.checkout.purchase') {
    if(!data.shopping.cart)fail('invalid_state','The shopping cart is empty.');
    const hold=createHold(ctx,data,data.shopping.cart),order=confirm(ctx,data,hold,args.email);
    result={id:order.id,order,...publicState(ctx,data)};
  } else fail('not_found','Unknown Lyra operation.');
  return {data,result};
}
module.exports={handleTool,showing,seatsFor,available,checkCart};
