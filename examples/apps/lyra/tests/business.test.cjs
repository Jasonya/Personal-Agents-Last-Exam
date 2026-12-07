'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const {fixture}=require('./harness.cjs'),catalog=require('../domain/catalog.cjs');
const id='burbank-16~72478~dolby~20261203~1345';
function cart(f,food=[]){const s=f.call('lyra.showtimes.get',{id}).showtime;return {showtimeId:id,seats:[s.available_seats[0]],tickets:{adult:1,child:0,senior:0},food};}
test('MCP reads the complete website catalog without changing business data',()=>{
 const f=fixture(),before=f.data;assert.equal(f.call('lyra.movies.list',{}).movies.length,220);
 assert.equal(f.call('lyra.movies.get',{id:'72478'}).movie.title,"Disney's Hexed");assert.deepEqual(f.data,before);
});
test('same future showtime survives midnight, host timezones and clock advancement',()=>{
 const saved='burbank-16~72478~prime~20261203~1130';
 const before=catalog.getShowtimeById(saved,new Date('2026-12-01T23:59:00-08:00'));
 const after=catalog.getShowtimeById(saved,new Date('2026-12-02T00:01:00-08:00'));assert.deepEqual(after,before);assert.ok(before);
 const script=`console.log(JSON.stringify(require(${JSON.stringify(require.resolve('../domain/catalog.cjs'))}).getShowtimeById(${JSON.stringify(saved)})))`;
 const run=tz=>spawnSync(process.execPath,['-e',script],{env:{...process.env,TZ:tz},encoding:'utf8'});
 const a=run('UTC'),b=run('Asia/Tokyo');assert.equal(a.status,0,a.stderr);assert.equal(b.status,0,b.stderr);assert.equal(a.stdout,b.stdout);
});
test('checkout quotes the theatre menu including its price adjustment and ticket fees',()=>{
 const f=fixture(),c=cart(f,[{itemId:'frozen-sip',qty:1}]);
 const quote=f.call('lyra.checkout.quote',{cart:c});
 assert.equal(catalog.menuForTheatre('burbank-16').find(i=>i.id==='frozen-sip').priceCents,674);
 assert.equal(quote.foodCents,674);assert.equal(quote.feeCents,189);
 assert.equal(quote.totalCents,quote.ticketCents+quote.feeCents+quote.foodCents+quote.taxCents);
 const noSeats={...c,seats:[]};assert.equal(f.call('lyra.checkout.quote',{cart:noSeats}).totalCents,quote.totalCents);
});
test('event inventory declines when a seat is held and cannot be double booked',()=>{
 const f=fixture();f.event({...require('../examples/scenario.json'),payload:{id,seats_open:5}});
 const c=cart(f),held=f.call('lyra.holds.create',{cart:c});assert.equal(f.call('lyra.showtimes.get',{id}).showtime.seats_open,4);
 assert.throws(()=>f.call('lyra.holds.create',{cart:c}),/no longer available/);
 const {order}=f.call('lyra.checkout.confirm',{id:held.id,email:'ada@example.test'});
 assert.equal(order.totalCents,held.amount_cents);assert.equal(order.createdAt,f.ctx.virtual_now);
 assert.equal(f.call('lyra.shopping.get',{}).orders[0].id,order.id);
 assert.equal(f.call('lyra.showtimes.get',{id}).showtime.seats_open,4);
});
test('saved cart purchase is atomic and uses virtual availability and time',()=>{
 const f=fixture(),c=cart(f);f.call('lyra.shopping.update',{patch:{cart:c}});
 const order=f.call('lyra.checkout.purchase',{email:'ada@example.test'}).order;
 assert.equal(f.data.holds[0].status,'purchased');assert.equal(f.data.shopping.cart,null);assert.equal(f.data.orders[0].id,order.id);
 const g=fixture();g.call('lyra.shopping.update',{patch:{cart:cart(g)}});g.ctx.virtual_now='2026-12-03T13:30:00-08:00';
 const before=g.data;assert.throws(()=>g.call('lyra.checkout.purchase',{email:'ada@example.test'}),/no longer available/);assert.deepEqual(g.data,before);
});
test('shopping reads never return account passwords',()=>{
 const f=fixture();f.call('lyra.account.join',{firstName:'Ada',lastName:'Lang',email:'ada@example.test',password:'test-password'});
 assert.equal(JSON.stringify(f.call('lyra.shopping.get',{})).includes('test-password'),false);
});

test('invalid calendar dates are rejected instead of normalized',()=>{
 const f=fixture();assert.throws(()=>f.call('lyra.showtimes.list',{date:'2026-13-01'}),/valid calendar date/);
 assert.throws(()=>f.call('lyra.showtimes.list',{date:'2026-02-30'}),/valid calendar date/);
});
