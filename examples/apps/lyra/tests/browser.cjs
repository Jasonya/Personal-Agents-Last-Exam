'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../../..');
const {start}=require(path.join(root,'runtime/web/server.cjs'));
const {Client}=require(path.join(root,'runtime/client.cjs'));
(async()=>{
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'lyra-browser-'));
 const out=path.resolve(process.env.PALE_WEB_REPORT_DIR||path.join(root,'.artifacts/lyra'));
 fs.mkdirSync(out,{recursive:true});
 const checks=[],report={passed:false,checks};let host,infra,browser,page;
 const check=(name,condition=true)=>{assert.ok(condition,name);checks.push(name);};
 try{
  host=await start({app:'lyra',registry:path.join(root,'examples/apps/lyra.registry.json'),run:'browser-test',stateDir});
  infra=new Client('lyra','infra',host.run,stateDir,'lyra-browser-test',{registry:host.registry});await infra.initialize();
  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
  const context=await browser.newContext({viewport:{width:1280,height:900},timezoneId:'Asia/Tokyo'});
  page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const snap=async()=>await infra.call('env.snapshot');
  const waitState=async predicate=>{for(let n=0;n<120;n++){const s=await snap();if(predicate(s.snapshot.data))return s;await new Promise(resolve=>setTimeout(resolve,100));}throw Error('Core state did not reach expected value');};
  await page.goto(host.accessUrl);await page.getByRole('link',{name:'Movies',exact:true}).first().waitFor();
  // A response may be lost after Core commits. Automatic refresh must recover the same write without locking other controls.
  let dropped=false;let recovered=false;let droppedId;
  await page.route('**/api/call',async route=>{
   const req=route.request().postDataJSON();
   if(!dropped&&req.name==='lyra.shopping.update'&&req.arguments.patch.cookieDismissed){dropped=true;droppedId=req.arguments.request_id;await route.fetch();await route.abort('failed');}
   else { if(droppedId&&req.arguments.request_id===droppedId) recovered=true;await route.continue(); }
  });
  await page.getByRole('button',{name:'Dismiss cookie notice',exact:true}).click();
  await waitState(d=>d.shopping.cookieDismissed&&recovered);check('Lost committed preference response recovers without duplicating or blocking later writes',dropped);
  const id='burbank-16~72478~prime~20261203~1130';
  const show=await host.client.call('lyra.showtimes.get',{id}),seat=show.showtime.available_seats[0];
  await page.goto(`${host.url}/showtimes/${id}/tickets`);await page.getByRole('button',{name:'Increase adult',exact:true}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:new RegExp(`^Seat ${seat},.*available$`)}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:'Increase Frozen Cherry Sip',exact:true}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:'Continue as guest',exact:true}).click();
  for(const [label,value]of Object.entries({'First name':'Ada','Last name':'Lang','Email':'ada@example.test','Phone':'8185550100','Card number':'4111111111111111','Expiration':'12/29','CVV':'123','ZIP code':'91502'}))await page.getByLabel(label,{exact:true}).fill(value);
  let purchaseDropped=false;
  await page.route('**/api/call',async route=>{const req=route.request().postDataJSON();if(!purchaseDropped&&req.name==='lyra.checkout.purchase'){purchaseDropped=true;await route.fetch();await route.abort('failed');}else await route.fallback();});
  await page.getByRole('button',{name:'Place Order',exact:true}).click();await page.getByRole('heading',{name:"You're all set",exact:true}).waitFor();
  const bought=await waitState(d=>d.orders.length===1),order=bought.snapshot.data.orders[0];
  check('A lost purchase reply still shows confirmation and creates exactly one order',purchaseDropped&&bought.snapshot.data.orders.length===1&&bought.snapshot.data.holds.length===1);
  check('GUI checkout commits the same MCP-readable order and purchased hold',bought.snapshot.data.holds[0].status==='purchased'&&order.seats[0]===seat);
  check('GUI food uses the theatre menu price',order.foodCents===674);
  check('GUI purchase uses Core virtual time',order.createdAt==='2026-12-01T18:00:00-08:00');
  check('Confirmation displays the fixed business timezone even in a Tokyo browser',(await page.locator('body').innerText()).includes('11:30 AM UTC-08:00'));
  await page.screenshot({path:path.join(out,'purchase.png'),fullPage:true});
  await page.reload();await page.getByRole('heading',{name:"You're all set",exact:true}).waitFor();check('Reload restores the Core order');
  let s=await snap();assert.equal((await infra.call('env.advance_time',{expected_version:s.version,virtual_now:'2026-12-02T00:01:00-08:00',request_id:'midnight'})).status,'committed');
  await page.reload();await page.getByRole('heading',{name:"You're all set",exact:true}).waitFor();check('Purchased future showtime remains after virtual midnight');
  await page.goto(`${host.url}/showtimes/${id}/tickets`);await page.getByRole('button',{name:'Increase adult',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:new RegExp(`^Seat ${seat},.*unavailable$`)}).waitFor();check('GUI inventory reflects the purchased MCP seat');
  // Scenario events and reset are separate Infra calls; the browser must observe them via its ordinary read refresh.
  s=await snap();assert.equal((await infra.call('env.apply_event',{expected_version:s.version,event:{event_id:'close-show',operation:'lyra.showing.adjust',at:'2026-12-02T00:02:00-08:00',payload:{id,seats_open:0}}})).status,'committed');
  await page.waitForFunction(()=>document.querySelectorAll('[aria-label="Seat map"] button:not(:disabled)').length===0);check('GUI refresh observes an independent inventory event');
  s=await snap();assert.equal((await infra.call('env.reset',{expected_version:s.version})).status,'ready');
  await page.goto(`${host.url}/account`);await page.getByText("You don't have any orders in this cinema run yet.",{exact:true}).waitFor();
  const reset=await snap();check('Reset clears browser-visible orders/cart and restores virtual time',reset.snapshot.data.orders.length===0&&reset.snapshot.data.shopping.cart===null&&reset.snapshot.virtual_now==='2026-12-01T18:00:00-08:00');
  check('Browser has no application exceptions',errors.length===0);report.passed=true;
 }catch(error){report.error=error.stack;process.exitCode=1;if(page)await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});}
 finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();fs.rmSync(stateDir,{recursive:true,force:true});}
})();
