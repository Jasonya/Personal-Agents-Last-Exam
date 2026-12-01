// Reelvane evidence: 1920×1080 JPEG plus Page.captureSnapshot MHTML of the same page.
// Same snapshot call as amc-reference-capture.mjs (format: 'mhtml'), viewport 1920×1080.
//
//   node evidence/scripts/reelvane-mhtml-capture.mjs pages --base http://127.0.0.1:4317 --token HEX --out evidence/implementation
//   node evidence/scripts/reelvane-mhtml-capture.mjs all   --base URL --token HEX --out DIR [--mail URL]
//   node evidence/scripts/reelvane-mhtml-capture.mjs snapshot --name rv-home --cdp ws://... --out DIR
//
// `pages` writes the ten files that pair with evidence/reference/2026-11-30-evening/amc-*.mhtml.
// `all` also walks checkout, account, admission, and (with --mail) the Mail inbox.
import fs from 'node:fs';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const out = { mode: argv[0] || 'pages', cdp: 'http://127.0.0.1:9222', width: 1920, height: 1080 };
  for (let i = 1; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === '--base') out.base = value;
    else if (key === '--token') out.token = value;
    else if (key === '--out') out.out = value;
    else if (key === '--mail') out.mail = value;
    else if (key === '--cdp') out.cdp = value;
    else if (key === '--name') out.name = value;
    else if (key === '--only') out.only = value;
    else continue;
    i += 1;
  }
  if (!out.out) throw new Error('Pass --out DIR');
  return out;
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let seq = 0;
    const pending = new Map();
    ws.addEventListener('open', () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const id = ++seq;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      close: () => ws.close(),
    }));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (!msg.id || !pending.has(msg.id)) return;
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
      else res(msg.result || {});
    });
    ws.addEventListener('error', () => reject(new Error('websocket failed ' + url)));
  });
}

/** JPEG and MHTML of whatever the page is showing, at the current viewport. */
export async function capturePair(send, dir, name) {
  fs.mkdirSync(dir, { recursive: true });
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 78, fromSurface: true });
  if (!shot.data) throw new Error('screenshot missing for ' + name);
  const jpg = path.join(dir, name + '.jpg');
  fs.writeFileSync(jpg, Buffer.from(shot.data, 'base64'));
  const snap = await send('Page.captureSnapshot', { format: 'mhtml' });
  if (!snap.data) throw new Error('MHTML missing for ' + name);
  const mhtml = path.join(dir, name + '.mhtml');
  fs.writeFileSync(mhtml, snap.data);
  const record = {
    name,
    jpg,
    mhtml,
    jpg_bytes: fs.statSync(jpg).size,
    mhtml_bytes: fs.statSync(mhtml).size,
    captured_at: new Date().toISOString(),
  };
  console.log(JSON.stringify({ name, jpg_bytes: record.jpg_bytes, mhtml_bytes: record.mhtml_bytes }));
  return record;
}

async function openPage(cdpHttp) {
  const version = await fetch(cdpHttp.replace(/\/$/, '') + '/json/version').then((r) => r.json());
  const browser = await connect(version.webSocketDebuggerUrl);
  const created = await browser.send('Target.createTarget', { url: 'about:blank' });
  const list = await fetch(cdpHttp.replace(/\/$/, '') + '/json/list').then((r) => r.json());
  const tab = list.find((item) => item.id === created.targetId);
  const page = await connect(tab.webSocketDebuggerUrl);
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  return { browser, page };
}

async function metrics(page, width, height) {
  await page.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: width < 500,
  });
}

async function ev(page, expression) {
  const result = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'eval failed');
  }
  return result.result?.value;
}

async function waitText(page, text, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await ev(page, `document.body && document.body.textContent.includes(${JSON.stringify(text)})`)) return;
    await sleep(200);
  }
  const sample = await ev(page, `(document.body && document.body.innerText || '').slice(0, 240)`);
  throw new Error('missing ' + text + ' saw ' + sample);
}

async function scrollToY(page, y) {
  const current = await ev(page, 'window.scrollY');
  const delta = Math.round(current - y);
  if (Math.abs(delta) < 30) return;
  await page.send('Input.synthesizeScrollGesture', { x: 700, y: 420, yDistance: delta, speed: 20000 });
  await sleep(350);
}

const REFERENCE_PAGES = [
  ['rv-home', '#/', 'Join the Magical Journey'],
  ['rv-movies', '#/movies', 'Movies at REELVANE'],
  ['rv-movie-detail', '#/movies/disney-s-hexed-72478', '1 HR 50 MIN'],
  ['rv-theatres', '#/movie-theatres', 'City, state, or theatre name'],
  ['rv-theatre-landing', '#/movie-theatres/chicago/river-east-21', 'Get Tickets'],
  ['rv-showtimes-index', '#/movies/disney-s-hexed-72478/showtimes', 'Tomorrow'],
  ['rv-showtimes-board', '#/movie-theatres/chicago/river-east-21/showtimes', 'Try Tomorrow'],
  ['rv-seats', '#/showtimes/river-east-21~72478~dolby~20270101~1345/seats', 'SCREEN'],
  ['rv-food', '#/food-and-drink', 'Explore Menus'],
  ['rv-stubs', '#/amcstubs', 'Perks & Possibilities'],
];

async function boot(page, base, token) {
  await metrics(page, 1920, 1080);
  await page.send('Page.navigate', { url: `${base}/#access=${token}` });
  await waitText(page, 'REELVANE');
  await ev(page, `localStorage.clear()`);
  await sleep(400);
  /* Cookie bar stays up so the first viewport matches the evening reference. */
  try { await ev(page, `document.querySelector('button[aria-label="Pause carousel"]').click()`); } catch { /* no carousel */ }
  await sleep(250);
}

async function go(page, base, hash, text) {
  await page.send('Page.navigate', { url: base + '/' + hash });
  await waitText(page, text);
  await ev(page, `Promise.race([new Promise((resolve) => setTimeout(resolve, 2500)), Promise.all([...document.images].filter((img) => !img.complete).map((img) => new Promise((resolve) => { img.addEventListener('load', resolve, { once: true }); img.addEventListener('error', resolve, { once: true }); })))])`);
  await sleep(300);
}

async function capturePages(page, base, dir, only) {
  const records = [];
  for (const [name, hash, text] of REFERENCE_PAGES) {
    if (only && only !== name) continue;
    if (name === 'rv-showtimes-board') {
      await go(page, base, hash, text);
      await ev(page, `(() => { const el = [...document.querySelectorAll('button,a')].find((node) => node.textContent.trim() === 'Try Tomorrow ›'); if (el) el.click(); })()`);
      await sleep(600);
    } else {
      await go(page, base, hash, text);
    }
    if (name === 'rv-home') {
      try { await ev(page, `document.querySelector('button[aria-label="Pause carousel"]').click()`); } catch { /* already paused */ }
      await sleep(200);
    }
    records.push(await capturePair(page.send.bind(page), dir, name));
  }
  return records;
}

async function captureWorkflows(page, base, dir) {
  const records = [];
  const shot = async (name) => records.push(await capturePair(page.send.bind(page), dir, name));
  async function scrollToY(y) {
    const current = await ev(page, 'window.scrollY');
    const delta = Math.round(current - y);
    if (Math.abs(delta) < 30) return;
    await page.send('Input.synthesizeScrollGesture', { x: 700, y: 420, yDistance: delta, speed: 20000 });
    await sleep(350);
  }
  async function fill(id, value) {
    await ev(page, `(() => { const el = document.getElementById(${JSON.stringify(id)}); const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'); desc.set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  }
  async function clickText(text) {
    const ok = await ev(page, `(() => { const el = [...document.querySelectorAll('a,button')].find((node) => node.textContent.trim() === ${JSON.stringify(text)}); if (!el) return false; el.click(); return true; })()`);
    if (!ok) throw new Error('no click ' + text);
    await sleep(350);
  }

  await go(page, base, '#/movies', 'Movies at REELVANE');
  await fill('movie-search', 'zzzz-no-such-film');
  await sleep(250);
  await shot('rv-movies-empty');

  await go(page, base, '#/movie-theatres/chicago/river-east-21', 'Movies at this Theatre');
  const posters = await ev(page, `(() => { const node = [...document.querySelectorAll('h2')].find((item) => item.textContent.includes('Movies at this Theatre')); return Math.max(0, node.getBoundingClientRect().top + window.scrollY - 80); })()`);
  await scrollToY(posters);
  await shot('wf1-01-theatre-landing');

  await go(page, base, '#/movie-theatres/chicago/river-east-21/showtimes', 'Try Tomorrow');
  await shot('rv-theatre-showtimes');
  await clickText('Try Tomorrow ›');
  await sleep(500);
  await scrollToY(0);
  const prices = await ev(page, `(() => { const node = [...document.querySelectorAll('a')].find((item) => item.textContent.includes('1:45pm')); return node ? Math.max(0, node.getBoundingClientRect().top + window.scrollY - 220) : 400; })()`);
  await scrollToY(prices);
  await shot('wf1-02-showtime-board');

  await go(page, base, '#/sign-in', 'Email');
  await shot('rv-signin');

  await go(page, base, '#/showtimes/river-east-21~72478~dolby~20270101~1345/seats', 'SCREEN');
  await ev(page, `document.querySelector('button[aria-label$=", available"]').focus()`);
  await shot('wf2-01-seatmap-empty');
  const picked = await ev(page, `(() => { const buttons = [...document.querySelectorAll('button[aria-label$=", available"]')].filter((node) => !/wheelchair|companion/.test(node.getAttribute('aria-label'))); if (buttons.length < 2) return 'only ' + buttons.length; buttons[0].click(); buttons[1].click(); return buttons[0].getAttribute('aria-label') + ' ' + buttons[1].getAttribute('aria-label'); })()`);
  console.log(JSON.stringify({ picked }));
  await waitText(page, '2 of 8 selected');
  await shot('wf2-02-seats-selected');
  await clickText('Continue');
  await waitText(page, 'Ticket types');
  await shot('wf2-03-tickets');
  await ev(page, `document.querySelector('button[aria-label="Decrease adult"]').click()`);
  await sleep(200);
  await shot('wf2-f1-ticket-count-blocked');
  await ev(page, `document.querySelector('button[aria-label="Increase adult"]').click()`);
  await sleep(200);
  await clickText('Continue');
  await waitText(page, 'Food & Drink');
  await shot('wf3-01-food-start');
  await ev(page, `document.querySelector('button[aria-label^="Increase "]').click()`);
  await sleep(200);
  await shot('wf3-02-food-added');
  await clickText('Continue');
  await waitText(page, 'Purchase');
  await shot('wf4-01-purchase-empty');
  await ev(page, `document.querySelector('form').requestSubmit()`);
  await waitText(page, 'Enter a first name.');
  await shot('wf4-f1-empty-form-errors');
  for (const [id, value] of [['firstName', 'Maya'], ['lastName', 'Chen'], ['email', 'maya@example.com'], ['phone', '4155550100'], ['card', '4000000000000002'], ['expiry', '12/28'], ['cvv', '123'], ['zip', '94107']]) {
    await fill(id, value);
  }
  await ev(page, `document.querySelector('form').requestSubmit()`);
  await waitText(page, 'declined');
  await shot('wf4-f2-declined-card');
  await fill('card', '4242424242424242');
  await sleep(200);
  await shot('wf4-02-purchase-filled');
  await ev(page, `document.querySelector('form').requestSubmit()`);
  await waitText(page, 'all set');
  await sleep(300);
  await shot('wf5-01-confirmation');
  await page.send('Page.reload', { ignoreCache: true });
  await waitText(page, 'all set');
  await sleep(400);
  await shot('wf5-02-confirmation-after-reload');

  const apiOrder = await ev(page, `(async () => {
    const session = await fetch('/session').then((r) => r.json());
    let version = { epoch: 1, revision: 0 };
    let n = 0;
    async function call(name, args, write) {
      const body = write ? Object.assign({}, args, { expected_version: version, request_id: 'mhtml-' + Date.now() + '-' + (++n) }) : args;
      const result = await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': session.csrf }, body: JSON.stringify({ name, arguments: body }) }).then((r) => r.json());
      if (!['ok', 'committed'].includes(result.status)) throw new Error(name + ' ' + (result.message || result.code || JSON.stringify(result)));
      if (result.version) version = result.version;
      return result;
    }
    const summary = await call('reelvane.summary', {}, false);
    if (summary.version) version = summary.version;
    const hold = await call('reelvane.holds.create', { showtime_id: 'burbank-16~79564~std~20270101~1415', seats: ['A8'], tickets: [{ seat: 'A8', type: 'adult' }] }, true);
    await call('reelvane.checkout.preview', { hold_id: hold.id }, true);
    const order = await call('reelvane.checkout.confirm', { hold_id: hold.id, guest_name: 'Api Maya', card: '4242424242424242' }, true);
    return order.id;
  })()`);
  console.log(JSON.stringify({ apiOrder }));

  await go(page, base, '#/account', 'My Account');
  await shot('rv-account');
  const yApi = await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.querySelector('a') && node.querySelector('a').textContent.trim() === ${JSON.stringify(apiOrder)}); return Math.max(0, item.getBoundingClientRect().top + window.scrollY - 150); })()`);
  await scrollToY(yApi);
  await shot('wf5-04-api-order-mount');
  const yGui = await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => /Seats A2, A3/.test(node.innerText) && node.innerText.length < 500); return item ? Math.max(0, item.getBoundingClientRect().top + window.scrollY - 160) : 0; })()`);
  await scrollToY(yGui);
  await shot('wf5-03-account-orders');

  await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => /Seats A2, A3/.test(node.innerText) && node.innerText.length < 600); [...item.querySelectorAll('button')].find((node) => node.textContent.trim() === 'Exchange').click(); })()`);
  await sleep(300);
  await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.innerText.includes('Pick 2 seats')); const select = item.querySelector('select'); const option = [...select.options].find((node) => node.textContent.includes('4:30pm')); const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value'); desc.set.call(select, option.value); select.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await sleep(800);
  await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.innerText.includes('Pick 2 seats')); const buttons = [...item.querySelectorAll('button[aria-label$=", available"]')].filter((node) => !/wheelchair|companion/.test(node.getAttribute('aria-label'))); buttons[0].click(); buttons[1].click(); })()`);
  await waitText(page, '2 selected');
  await ev(page, `document.querySelector('button[type="submit"]').click()`);
  await waitText(page, 'Exchanged to');
  await sleep(500);
  const yEx = await ev(page, `(() => { const node = [...document.querySelectorAll('li')].find((item) => item.innerText.includes('Exchanged to')); return Math.max(0, node.getBoundingClientRect().top + window.scrollY - 80); })()`);
  await scrollToY(yEx);
  await shot('wf-exchange');

  await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.querySelector('a') && node.querySelector('a').textContent.trim() === ${JSON.stringify(apiOrder)}); [...item.querySelectorAll('button')].find((node) => node.textContent.trim() === 'Exchange').click(); })()`);
  await sleep(300);
  await ev(page, `(async () => { const item = [...document.querySelectorAll('li')].find((node) => node.querySelector('select') && node.innerText.includes(${JSON.stringify(apiOrder)})); const select = item.querySelector('select'); select.add(new Option('standard 11:30am PT', 'burbank-16~79564~prime~20261231~1130')); const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value'); desc.set.call(select, 'burbank-16~79564~prime~20261231~1130'); select.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800)); const live = [...document.querySelectorAll('li')].find((node) => node.innerText.includes('Pick 1 seats')); const button = [...live.querySelectorAll('button[aria-label$=", available"]')].find((node) => !/wheelchair|companion/.test(node.getAttribute('aria-label'))); button.click(); await new Promise((r) => setTimeout(r, 200)); live.querySelector('button[type="submit"]').click(); })()`);
  await waitText(page, 'not available');
  const yPast = await ev(page, `(() => { const node = [...document.querySelectorAll('[role="alert"]')].find((item) => item.innerText.includes('not available')); return Math.max(0, node.getBoundingClientRect().top + window.scrollY - 180); })()`);
  await scrollToY(yPast);
  await shot('wf-exchange-past-refused');

  await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.innerText.includes('Exchanged to')); [...item.querySelectorAll('button')].find((node) => node.textContent.trim() === 'Request refund').click(); })()`);
  await waitText(page, 'refund approved');
  await sleep(400);
  const yRefund = await ev(page, `(() => { const item = [...document.querySelectorAll('li')].find((node) => node.innerText.includes('refund approved') && node.innerText.length < 400); return Math.max(0, item.getBoundingClientRect().top + window.scrollY - 180); })()`);
  await scrollToY(yRefund);
  await shot('wf-refund-approved');

  await go(page, base, '#/admission', 'Holder');
  await scrollToY(0);
  await shot('rv-admission');
  await ev(page, `(() => { const order = [...document.querySelectorAll('label')].find((node) => node.textContent.trim().startsWith('Order')).querySelector('input'); const holder = [...document.querySelectorAll('label')].find((node) => node.textContent.trim().startsWith('Holder')).querySelector('input'); const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); desc.set.call(order, 'order-1'); order.dispatchEvent(new Event('input', { bubbles: true })); desc.set.call(holder, 'Someone Else'); holder.dispatchEvent(new Event('input', { bubbles: true })); [...document.querySelectorAll('button')].find((node) => node.textContent.trim() === 'Check in').click(); })()`);
  await waitText(page, 'Admission does not match the ticket.');
  await scrollToY(0);
  await shot('wf-admission-rejected');
  return records;
}

async function captureMail(cdp, mailUrl, dir) {
  const { browser, page } = await openPage(cdp);
  await metrics(page, 1920, 1080);
  await page.send('Page.navigate', { url: mailUrl });
  await waitText(page, 'Order confirmed', 20000);
  await sleep(800);
  const record = await capturePair(page.send.bind(page), dir, 'wf-mail-inbox');
  page.close();
  browser.close();
  return record;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.mode === 'mail') {
    if (!args.mail) throw new Error('Pass --mail');
    await captureMail(args.cdp, args.mail, args.out);
    return;
  }
  if (!args.base || !args.token) throw new Error('Pass --base and --token');
  const { browser, page } = await openPage(args.cdp);
  await boot(page, args.base, args.token);
  const records = [];
  if (!args.only && args.mode !== 'snapshot' && args.mode !== 'workflows') {
    await metrics(page, 390, 844);
    await go(page, args.base, '#/', 'Join the Magical Journey');
    records.push(await capturePair(page.send.bind(page), args.out, 'rv-home-narrow-390'));
    await metrics(page, 1920, 1080);
  }
  if (args.mode === 'snapshot') {
    if (!args.name) throw new Error('Pass --name');
    records.push(await capturePair(page.send.bind(page), args.out, args.name));
  } else {
    if (args.mode !== 'workflows') records.push(...await capturePages(page, args.base, args.out, args.only));
    if ((args.mode === 'all' || args.mode === 'workflows') && !args.only) records.push(...await captureWorkflows(page, args.base, args.out));
  }
  page.close();
  browser.close();
  if (args.mail && (args.mode === 'all' || args.mode === 'workflows' || args.mode === 'mail')) {
    records.push(await captureMail(args.cdp, args.mail, args.out));
  }
  const manifest = path.join(args.out, 'mhtml-captures.json');
  fs.writeFileSync(manifest, JSON.stringify({ viewport: { width: 1920, height: 1080 }, captured_at: new Date().toISOString(), pages: records }, null, 1));
  console.log('wrote', manifest, records.length);
}

const isMain = process.argv[1] && process.argv[1].endsWith('reelvane-mhtml-capture.mjs');
if (isMain) main().catch((error) => { console.error(error); process.exit(1); });
