'use strict';
const {fixture}=require('../tests/harness.cjs');
const app=fixture(),event=require('./scenario.json'),id=event.payload.id;
const before=app.call('lyra.showtimes.get',{id}).showtime.seats_open;
app.event(event);
const after=app.call('lyra.showtimes.get',{id}).showtime.seats_open;
if(after!==5)throw Error('Inventory event was not applied');
console.log(JSON.stringify({example:'lyra',mode:'local business functions',before,after},null,2));
console.log('PASS: local App inventory event. Platform MCP, GUI, permissions and persistence have separate tests.');
