'use strict';
const {fail,references}=require('./domain-utils.cjs');
const catalog=require('./catalog.cjs');
const {showing,seatsFor,checkCart}=require('./operations.cjs');
function validateSeed(ctx,data){
 references(ctx,data);catalog.setVirtualNow(ctx.virtual_now);
 if(new Set(data.holds.map(h=>h.id)).size!==data.holds.length||new Set(data.orders.map(o=>o.id)).size!==data.orders.length)fail('invalid_seed','Duplicate hold/order ID.');
 for(const [id,inventory] of Object.entries(data.inventory))if(new Set(inventory.open_seats).size!==inventory.open_seats.length||inventory.open_seats.some(seat=>!seatsFor(showing(id)).some(s=>s.id===seat)))fail('invalid_seed','Open seats exceed screen capacity.');
 const reserved=new Set();
 for(const hold of data.holds){
  const {quote}=checkCart(data,hold.cart);
  if(hold.showtime_id!==hold.cart.showtimeId||hold.seats!==hold.seat_ids.length||JSON.stringify(hold.seat_ids)!==JSON.stringify(hold.cart.seats)||hold.amount_cents!==quote.totalCents)fail('invalid_seed','Hold does not match its cart and quote.');
  if(hold.status!=='released')for(const id of hold.seat_ids){const key=hold.showtime_id+':'+id;if(reserved.has(key))fail('invalid_seed','Seat held more than once.');reserved.add(key);}
 }
 if(data.shopping.cart)checkCart(data,data.shopping.cart);
 for(const order of data.orders){const hold=data.holds.find(h=>`CT-${h.id.slice(5)}`===order.id);if(!hold||hold.status!=='purchased'||hold.showtime_id!==order.showtimeId||hold.amount_cents!==order.totalCents)fail('invalid_seed','Order must match a purchased hold.');}
}
module.exports={validateSeed,records:()=>catalog.movies,objects:data=>[...catalog.movies.map(m=>m.id),...data.holds.map(h=>h.id),...data.orders.map(o=>o.id)],references:()=>[],assetReferences:()=>[]};
