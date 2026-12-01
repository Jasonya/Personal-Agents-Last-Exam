// Reelvane GUI evidence capture on headless Chrome (CDP 9333). Bounded waits everywhere.
const fs=await import('fs');const w=ms=>new Promise(r=>setTimeout(r,ms));
const BASE='http://127.0.0.1:4320';
const token=fs.readFileSync(process.env.HOME+'/Projects/pale-reelvane-clean.log','utf8').match(/#access=([0-9a-f]+)/g).pop().split('=')[1];
const log=[];const note=(o)=>{o.at=new Date().toISOString();log.push(o);console.log(JSON.stringify(o).slice(0,400));};
async function browserWS(){const v=await (await fetch('http://127.0.0.1:9333/json/version')).json();return v.webSocketDebuggerUrl;}
function rpc(url){const ws=new WebSocket(url);let id=0;const p={};
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&p[m.id]){p[m.id](m.result||{error:m.error});delete p[m.id];}};
 const ready=new Promise(r=>ws.onopen=r);
 const s=(method,params={})=>Promise.race([new Promise(r=>{const i=++id;p[i]=r;ws.send(JSON.stringify({id:i,method,params}));}),w(30000).then(()=>({timeout:true}))]);
 return {ready,s,ws};}
const B=rpc(await browserWS());await B.ready;
async function newPage(w_=1280,h_=900){const ctx=(await B.s('Target.createBrowserContext',{})).browserContextId;
 const t=(await B.s('Target.createTarget',{url:'about:blank',browserContextId:ctx})).targetId;
 const P=rpc(`ws://127.0.0.1:9333/devtools/page/${t}`);await P.ready;
 await P.s('Emulation.setDeviceMetricsOverride',{width:w_,height:h_,deviceScaleFactor:1,mobile:w_<500});
 const ev=async x=>{const r=await P.s('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r.result?.value;};
 return {P,ev,ctx,t};}
let pg;const ev=x=>pg.ev(x);
async function shot(name,full=false){await ev('window.scrollTo(0,0)');await w(500);
 let clip;if(full){const h=await ev('Math.min(document.documentElement.scrollHeight,3600)');clip={x:0,y:0,width:1280,height:h,scale:1};}
 const r=await pg.P.s('Page.captureScreenshot',{format:'jpeg',quality:72,...(clip?{clip,captureBeyondViewport:true}:{})});
 fs.writeFileSync(`evid/impl/${name}.jpg`,Buffer.from(r.data,'base64'));
 note({shot:name,url:await ev('location.href'),title:await ev('document.title')});}
async function go(hash,ms=5000){await ev(`location.hash=${JSON.stringify(hash)}`);await w(ms);}
async function waitFor(expr,ms=15000){const end=Date.now()+ms;while(Date.now()<end){if(await ev(expr))return true;await w(400);}return false;}
const clickText=(re,sel='button,a')=>ev(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetParent&&!e.disabled).find(e=>${re}.test(e.innerText.trim()));if(!el)return null;el.click();return el.innerText.trim().slice(0,60)})()`);
const setField=(id,val)=>ev(`(()=>{const el=document.getElementById(${JSON.stringify(id)});if(!el)return false;const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(el,${JSON.stringify(val)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
async function api(name,args){return ev(`(async()=>{const s=await (await fetch('/session')).json();const r=await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json','X-Pale-CSRF':s.csrf},body:JSON.stringify({name:${JSON.stringify(name)},arguments:${JSON.stringify(args)}})});return {http:r.status,body:await r.json()}})()`);}
async function open(){await pg.P.s('Page.navigate',{url:BASE+'/#access='+token});await waitFor(`document.fonts.check('16px Outfit')&&document.querySelectorAll('img').length>3`,25000);await w(3000);}
const mode=process.argv[2];
if(mode==='pages'){
 pg=await newPage();await open();
 const pages=[['rv-home','#/'],['rv-movies','#/movies'],['rv-movie-detail','#/movies/disney-s-hexed-72478'],['rv-theatres','#/movie-theatres'],['rv-theatre-showtimes','#/movie-theatres/los-angeles/burbank-16/showtimes'],['rv-food','#/food-and-drink'],['rv-stubs','#/amcstubs'],['rv-signin','#/sign-in']];
 for(const [n,h] of pages){await go(h,6000);await shot(n);}
 const n=await newPage(390,844);pg=n;await open();await shot('rv-home-narrow-390');
}
if(mode==='checkout'){
 pg=await newPage();await open();
 await go('#/movie-theatres/los-angeles/burbank-16/showtimes',7000);
 if(!(await ev(`document.querySelectorAll('a[href*="/showtimes/"]').length`))){note({step:'board empty today; click Try Tomorrow',clicked:await clickText('/try tomorrow/i')});await w(3000);}
 const sid=await ev(`(()=>{const a=[...document.querySelectorAll('a[href*="/showtimes/"]')].map(a=>a.getAttribute('href')).find(h=>/showtimes\\/[^/]+$/.test(h)||/showtimes\\/[^/]+\\/(tickets|seats)$/.test(h));return a})()`);
 note({step:'pick showtime link on Burbank 16 board',href:sid});
 const id=sid.replace(/^.*showtimes\//,'').replace(/\/.*$/,'');
 await shot('wf1-01-showtime-board');
 await go('#/showtimes/'+id,6000);await shot('wf2-01-tickets-start');
 await ev(`document.querySelector('[aria-label="Increase adult"]').click()`);await w(300);await ev(`document.querySelector('[aria-label="Increase adult"]').click()`);await w(600);
 await shot('wf2-02-tickets-2-adult');
 note({step:'continue to seats',clicked:await clickText('/seat|continue/i','footer button, button')});await w(2500);
 await shot('wf2-03-seatmap-empty');
 const seats=await ev(`(()=>{const b=[...document.querySelectorAll('[aria-label^="Seat "]')];const open=b.filter(x=>!x.disabled);const taken=b.filter(x=>x.disabled);return {open:open.length,taken:taken.length,firstTaken:taken[0]?.getAttribute('aria-label')}})()`);note({step:'seat map counts',seats});
 await ev(`(()=>{const o=[...document.querySelectorAll('[aria-label^="Seat "]')].filter(x=>!x.disabled);o[Math.floor(o.length/2)].click()})()`);await w(300);
 await ev(`(()=>{const o=[...document.querySelectorAll('[aria-label^="Seat "]')].filter(x=>!x.disabled&&x.getAttribute('aria-pressed')!=='true');o[Math.floor(o.length/2)].click()})()`);await w(600);
 note({step:'selected',sel:await ev(`[...document.querySelectorAll('[aria-pressed="true"]')].map(x=>x.getAttribute('aria-label'))`)});
 await shot('wf2-04-seats-selected');
 // failure: third seat beyond ticket count
 await ev(`(()=>{const o=[...document.querySelectorAll('[aria-label^="Seat "]')].filter(x=>!x.disabled&&x.getAttribute('aria-pressed')!=='true');o[3].click()})()`);await w(600);
 note({step:'third seat attempt',msg:await ev(`document.body.innerText.match(/Choose \\d+ seats?[^\\n]*/)?.[0]`),sel:await ev(`document.querySelectorAll('[aria-pressed="true"]').length`)});
 await shot('wf2-f1-extra-seat-refused');
 // failure: occupied seat is disabled
 const occ=await ev(`(()=>{const t=[...document.querySelectorAll('[aria-label^="Seat "]')].find(x=>x.disabled);if(!t)return null;t.click();return {label:t.getAttribute('aria-label'),disabled:t.disabled}})()`);
 note({step:'click occupied seat',occ,sel:await ev(`document.querySelectorAll('[aria-pressed="true"]').length`)});
 note({step:'continue to food',clicked:await clickText('/continue|food/i','footer button, button')});await w(2500);
 await shot('wf3-01-food-start');
 await ev(`document.querySelector('[aria-label^="Increase "]').click()`);await w(300);await ev(`document.querySelector('[aria-label^="Increase "]').click()`);await w(300);
 await ev(`(()=>{const b=document.querySelector('[aria-label^="Decrease "]:not([disabled])');b&&b.click()})()`);await w(600);
 note({step:'food add 2 remove 1',summary:await ev(`document.querySelector('aside')?.innerText.replace(/\\s+/g,' ').slice(0,300)`)});
 await shot('wf3-02-food-added');
 note({step:'continue to guest',clicked:await clickText('/continue|guest|next/i','footer button, button')});await w(2500);
 await shot('wf4-01-guest-or-member');
 note({step:'continue as guest',clicked:await clickText('/continue as guest/i')});await w(2500);
 await shot('wf4-02-payment-empty');
 await ev(`document.querySelector('form button[type=submit]').click()`);await w(800);
 note({step:'submit empty',errors:await ev(`[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText)`)});
 await shot('wf4-f1-empty-form-errors',true);
 for(const [k,v] of [['firstName','Maya'],['lastName','Chen'],['email','maya.chen@example.test'],['phone','8185550142'],['card','1234 5678'],['expiry','01/24'],['cvv','12'],['zip','9150']])await setField(k,v);
 await ev(`document.querySelector('form button[type=submit]').click()`);await w(800);
 note({step:'submit invalid card/expiry/cvv/zip',errors:await ev(`[...document.querySelectorAll('[role=alert]')].map(e=>e.innerText)`),url:await ev('location.hash')});
 await shot('wf4-f2-invalid-card-errors',true);
 for(const [k,v] of [['card','4242 4242 4242 4242'],['expiry','12/29'],['cvv','123'],['zip','91502']])await setField(k,v);
 await w(400);await shot('wf4-03-payment-filled',true);
 const before=await api('reelvane.list',{});note({step:'persisted orders before GUI submit',count:before.body.items?.length,status:before.body.status});
 await ev(`document.querySelector('form button[type=submit]').click()`);await w(3000);
 const confUrl=await ev('location.hash');note({step:'submitted valid synthetic card',url:confUrl,text:await ev(`document.querySelector('main')?.innerText.replace(/\\s+/g,' ').slice(0,400)`)});
 await shot('wf5-01-confirmation',true);
 await pg.P.s('Page.reload',{});await w(8000);
 note({step:'reload confirmation',url:await ev('location.href'),text:await ev(`document.querySelector('main')?.innerText.replace(/\\s+/g,' ').slice(0,300)`)});
 await shot('wf5-02-confirmation-after-reload');
 await go('#/account',5000);await shot('wf5-03-account-orders',true);
 const after=await api('reelvane.list',{});note({step:'persisted orders after GUI submit (reelvane.list via host /api/call)',count:after.body.items?.length,ids_tail:after.body.items?.slice(-2).map(o=>o.id)});
 fs.writeFileSync('evid/state/gui-checkout-list-before-after.json',JSON.stringify({before:before.body.items?.length,after:after.body.items?.length,after_items_tail:after.body.items?.slice(-3)},null,1));
 // empty filter
 await go('#/movies',5000);
 const sr=await ev(`(()=>{const i=document.querySelector('input[type=search],input[placeholder*="earch" i]');if(!i)return null;const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');d.set.call(i,'zzzz-no-such-title');i.dispatchEvent(new Event('input',{bubbles:true}));i.form?i.form.requestSubmit():i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return i.placeholder})()`);
 await w(3000);note({step:'search empty',input:sr,url:await ev('location.hash'),text:await ev(`document.querySelector('main')?.innerText.replace(/\\s+/g,' ').slice(0,200)`)});
 await shot('wf1-f1-empty-search');
}
if(mode==='api'){
 pg=await newPage();await open();
 const R={};const call=async(k,n,a)=>{const r=await api(n,a);R[k]={tool:n,arguments:a,...r};note({k,tool:n,http:r.http,status:r.body.status,code:r.body.code||r.body.error,id:r.body.id,msg:r.body.message});return r.body;};
 const th=await call('theatres','reelvane.catalogue',{kind:'theatres',query:'Burbank 16',limit:5});
 const theatre=th.items[0];
 const clock=await call('summary','reelvane.summary',{});
 const day=(clock.now||clock.virtual_now||'2026-12-31').slice(0,10);
 let st=await call('showtimes','reelvane.showtimes',{theatre_id:theatre.id,date:day,limit:5});
 const show=st.items[0];
 const seats=await call('seats_before','reelvane.seats',{showtime_id:show.id});
 const open_=seats.rows.flatMap(r=>r.seats).filter(s=>!s.taken).slice(0,2).map(s=>s.id);
 let v=seats.version;note({version_from_read:v});
 const rid=(x)=>'evidence-'+x+'-'+Date.now();
 const hr=rid('hold');
 const hold=await call('hold','reelvane.hold',{showtime_id:show.id,seats:open_,expected_version:v,request_id:hr});
 await call('hold_duplicate_same_request','reelvane.hold',{showtime_id:show.id,seats:open_,expected_version:v,request_id:hr});
 await call('hold_idempotency_conflict','reelvane.hold',{showtime_id:show.id,seats:[open_[0]],expected_version:v,request_id:hr});
 await call('hold_stale_version','reelvane.hold',{showtime_id:show.id,seats:[open_[0]],expected_version:v,request_id:rid('stale')});
 const v1=hold.version;
 await call('hold_same_seat_again_seat_taken','reelvane.hold',{showtime_id:show.id,seats:[open_[0]],expected_version:v1,request_id:rid('taken')});
 const sa=await call('seats_after_hold','reelvane.seats',{showtime_id:show.id});
 await call('purchase_missing_hold','reelvane.purchase',{hold_id:'hold-does-not-exist',guest_name:'Maya Chen',expected_version:sa.version,request_id:rid('nohold')});
 const pr=rid('purchase');
 const order=await call('purchase','reelvane.purchase',{hold_id:hold.id,guest_name:'Maya Chen',expected_version:sa.version,request_id:pr});
 await call('purchase_duplicate_same_request','reelvane.purchase',{hold_id:hold.id,guest_name:'Maya Chen',expected_version:sa.version,request_id:pr});
 await call('purchase_same_hold_new_request','reelvane.purchase',{hold_id:hold.id,guest_name:'Maya Chen',expected_version:order.version,request_id:rid('again')});
 await call('get_order','reelvane.get',{id:order.id});
 await call('seats_after_purchase','reelvane.seats',{showtime_id:show.id});
 R._meta={showtime:show,seats:open_};
 fs.writeFileSync('evid/state/api-order-id.txt',order.id||'');
 // independent update visible in a fresh GUI context (no localStorage, seeded from reelvane.list)
 pg=await newPage();await open();await go('#/account',5000);
 note({step:'fresh browser context account page',has:await ev(`document.body.innerText.includes(${JSON.stringify(order.id||'zz')})`)});
 await shot('wf5-04-api-order-visible-in-fresh-gui',true);
 pg=await newPage();await open();
 const g=await call('get_before_cancel','reelvane.get',{id:order.id});
 const c=await call('cancel','reelvane.cancel',{id:order.id,expected_version:g.version,request_id:rid('cancel')});
 await call('cancel_again','reelvane.cancel',{id:order.id,expected_version:c.version,request_id:rid('cancel2')});
 await call('get_after_cancel','reelvane.get',{id:order.id});
 await call('empty_filter','reelvane.catalogue',{kind:'movies',query:'zzzz-no-such-title'});
 await call('unknown_movie','reelvane.movie',{id:'no-such-movie'});
 await call('list_after','reelvane.list',{});
 fs.writeFileSync('evid/state/api-receipts.json',JSON.stringify(R,null,1));
}
fs.writeFileSync(`evid/state/capture-${mode}.json`,JSON.stringify(log,null,1));
process.exit(0);
