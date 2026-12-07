'use strict';
const {fail}=require('./domain-utils.cjs');
const {showing,seatsFor}=require('./operations.cjs');
const catalog=require('./catalog.cjs');
function applyEvent(ctx,data,event){
 if(event.operation!=='lyra.showing.adjust')fail('invalid_event','Unknown Lyra event.');
 const show=showing(event.payload.id),next=event.payload.seats_open;
 if(!Number.isInteger(next)||next<0||next>seatsFor(show).length)fail('invalid_arguments','Open seats are outside the screen capacity.');
 const held=new Set(data.holds.filter(h=>h.showtime_id===show.id&&h.status!=='released').flatMap(h=>h.seat_ids));
 const eligible=seatsFor(show).filter(s=>!catalog.isSeedSeatOccupied(show.id,s)&&!held.has(s.id));
 if(next>eligible.length)fail('invalid_arguments','Open seats exceed remaining inventory.');
 data.inventory[show.id]={open_seats:eligible.slice(0,next).map(s=>s.id)};return data;
}
module.exports={applyEvent};
