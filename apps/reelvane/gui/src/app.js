const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  for (const child of children.flat()) if (child != null) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
};
let csrf = '';
let version = null;
const state = {route: 'home', query: '', offset: 0, cart: null, step: 0};
const steps = ['Tickets', 'Seats', 'Food', 'Guest', 'Purchase', 'Confirmation'];
async function request(url, method = 'GET', value) {
  const response = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await response.json();
  if (!response.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args) {
  const result = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(result.status)) throw Error(result.message || result.status);
  version = result.version;
  return result;
}
function go(route, extra = {}) {
  Object.assign(state, {route, offset: 0}, extra);
  render().catch(showError);
}
function showError(error) {
  const status = document.querySelector('#status');
  if (status) status.textContent = error.message;
}
const posterUrls = new Map();
async function poster(src, title) {
  const img = el('img', {alt: title || 'Poster'});
  if (!src) return img;
  if (!posterUrls.has(src)) {
    posterUrls.set(src, call('reelvane.poster', {path: src}).then((result) => {
      const bytes = Uint8Array.from(atob(result.file.base64), (c) => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], {type: result.file.mime_type}));
    }));
  }
  img.src = await posterUrls.get(src);
  return img;
}
function shell(body) {
  const nav = [['home', 'Home'], ['movies', 'Movies'], ['theatres', 'Theatres'], ['orders', 'Orders'], ['account', 'Account']];
  return el('div', {},
    el('header', {class: 'top'},
      el('div', {class: 'brand'}, 'REEL', el('span', {}, 'VANE')),
      el('nav', {'aria-label': 'Primary'}, ...nav.map(([id, label]) => el('button', {type: 'button', 'aria-current': state.route === id ? 'page' : false, onclick: () => go(id)}, label))),
      el('input', {class: 'search', type: 'search', value: state.query, placeholder: 'Search', 'aria-label': 'Search', oninput: (event) => {state.query = event.target.value; state.offset = 0; render().catch(showError);}})),
    el('p', {id: 'status', class: 'status', role: 'status'}),
    el('main', {class: 'wrap'}, body));
}
async function home() {
  const summary = await call('reelvane.summary', {});
  const movies = await call('reelvane.catalogue', {kind: 'movies', limit: 12, query: state.query});
  return shell(el('section', {},
    el('h1', {}, 'Now playing'),
    el('p', {class: 'muted'}, summary.theatres + ' theatres · ' + summary.movies + ' movies · ' + summary.trailers + ' trailers · ' + summary.posters + ' posters · ' + summary.showtimes.toLocaleString() + ' showtimes in the 30-day window, including ' + summary.day_showtimes.toLocaleString() + ' on ' + summary.day),
    el('div', {class: 'grid'}, await Promise.all(movies.items.map(async (movie) => el('button', {class: 'card', type: 'button', onclick: () => go('movie', {id: movie.id})}, await poster(movie.poster, movie.title), el('h3', {}, movie.title), el('p', {class: 'muted'}, movie.rating || '')))))));
}
async function movies() {
  const page = await call('reelvane.catalogue', {kind: 'movies', limit: 24, offset: state.offset, query: state.query});
  return shell(el('section', {},
    el('h1', {}, 'Movies'),
    el('p', {class: 'muted'}, page.total + ' titles'),
    el('div', {class: 'grid'}, await Promise.all(page.items.map(async (movie) => el('button', {class: 'card', type: 'button', onclick: () => go('movie', {id: movie.id})}, await poster(movie.poster, movie.title), el('h3', {}, movie.title))))),
    pager(page)));
}
async function movie() {
  const movie = (await call('reelvane.movie', {id: state.id})).item;
  const theatres = await call('reelvane.catalogue', {kind: 'theatres', limit: 8, query: state.query});
  const trailer = movie.trailer_id ? el('p', {}, 'Trailer ' + movie.trailer_id + (movie.trailer_title ? ' · ' + movie.trailer_title : '')) : el('p', {class: 'muted'}, 'No trailer id in the v8 catalogue.');
  return shell(el('article', {class: 'row'},
    await poster(movie.poster, movie.title),
    el('div', {},
      el('h1', {}, movie.title),
      el('p', {class: 'muted'}, [movie.rating, movie.runtime_minutes ? movie.runtime_minutes + ' min' : '', movie.release_date].filter(Boolean).join(' · ')),
      el('p', {}, movie.synopsis || ''),
      trailer,
      el('h2', {}, 'Pick a theatre'),
      ...theatres.items.map(theatre => el('button', {type: 'button', class: 'ghost', onclick: () => go('theatre', {id: theatre.id, movieId: movie.id})}, theatre.name + ' · ' + theatre.city)))));
}
async function theatres() {
  const page = await call('reelvane.catalogue', {kind: 'theatres', limit: 30, offset: state.offset, query: state.query});
  return shell(el('section', {},
    el('h1', {}, 'Theatres'),
    el('p', {class: 'muted'}, page.total + ' theatres'),
    el('div', {}, page.items.map(theatre => el('button', {class: 'card', type: 'button', onclick: () => go('theatre', {id: theatre.id})}, el('h3', {}, theatre.name), el('p', {class: 'muted'}, theatre.city + ', ' + theatre.state)))),
    pager(page)));
}
async function theatre() {
  const date = state.date || (await call('reelvane.summary', {})).clock;
  const page = await call('reelvane.showtimes', {theatre_id: state.id, date, limit: 20, offset: state.offset});
  return shell(el('section', {},
    el('h1', {}, page.theatre_id),
    el('label', {}, 'Date ', el('input', {type: 'date', value: date, onchange: (event) => go('theatre', {id: state.id, date: event.target.value})})),
    el('p', {class: 'muted'}, page.total + ' showtimes'),
    el('div', {class: 'times'}, page.items.map(show => el('button', {type: 'button', onclick: () => beginCheckout(show)}, show.format + ' ' + new Date(show.starts_at).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})))),
    pager(page)));
}
function beginCheckout(show) {
  state.cart = {show, tickets: 1, seats: [], food: [], guest: 'Maya Chen', orderId: ''};
  state.step = 0;
  go('checkout');
}
async function checkout() {
  const cart = state.cart;
  if (!cart) return shell(el('p', {}, 'Choose a showtime first.'));
  const body = [el('ol', {class: 'steps'}, steps.map((label, index) => el('li', {'aria-current': index === state.step ? 'step' : false}, label)))];
  if (state.step === 0) {
    body.push(el('h1', {}, 'Tickets'), el('p', {}, cart.show.format + ' · ' + cart.show.starts_at));
    body.push(el('label', {}, 'Tickets ', el('input', {type: 'number', min: '1', max: '8', value: String(cart.tickets), oninput: (event) => {cart.tickets = Number(event.target.value) || 1;}})));
    body.push(el('button', {class: 'primary', type: 'button', onclick: () => {state.step = 1; render().catch(showError);}}, 'Choose seats'));
  } else if (state.step === 1) {
    const map = await call('reelvane.seats', {showtime_id: cart.show.id});
    body.push(el('h1', {}, 'Seats'));
    body.push(...map.rows.map(row => el('div', {class: 'seat-row'}, el('span', {}, row.label), ...row.seats.map(seat => el('button', {type: 'button', class: 'seat', disabled: seat.taken, 'aria-pressed': cart.seats.includes(seat.id), onclick: () => toggleSeat(seat.id)}, seat.id)))));
    body.push(el('button', {class: 'primary', type: 'button', disabled: cart.seats.length !== cart.tickets, onclick: () => {state.step = 2; render().catch(showError);}}, 'Continue'));
  } else if (state.step === 2) {
    const menu = await call('reelvane.food', {});
    body.push(el('h1', {}, 'Food'), ...menu.items.map(item => el('p', {}, item.name + ' · $' + (item.price_cents / 100).toFixed(2) + ' — ' + item.description)), el('button', {class: 'primary', type: 'button', onclick: () => {state.step = 3; render().catch(showError);}}, 'Continue'));
  } else if (state.step === 3) {
    body.push(el('h1', {}, 'Guest'), el('input', {value: cart.guest, 'aria-label': 'Guest name', oninput: (event) => {cart.guest = event.target.value;}}), el('button', {class: 'primary', type: 'button', onclick: () => {state.step = 4; render().catch(showError);}}, 'Review'));
  } else if (state.step === 4) {
    body.push(el('h1', {}, 'Purchase'), el('p', {}, cart.seats.join(', ') + ' for ' + cart.guest), el('button', {class: 'primary', type: 'button', onclick: () => buy().catch(showError)}, 'Pay with the in-app ledger'));
  } else {
    body.push(el('h1', {}, 'Confirmation'), el('p', {}, 'Order ' + cart.orderId + ' is booked.'), el('button', {class: 'primary', type: 'button', onclick: () => go('orders')}, 'View orders'));
  }
  return shell(el('section', {}, ...body));
}
function toggleSeat(id) {
  const cart = state.cart;
  cart.seats = cart.seats.includes(id) ? cart.seats.filter(seat => seat !== id) : cart.seats.concat(id);
  render().catch(showError);
}
async function buy() {
  const cart = state.cart;
  const held = await call('reelvane.hold', {showtime_id: cart.show.id, seats: cart.seats, expected_version: version, request_id: 'web-' + crypto.randomUUID()});
  const bought = await call('reelvane.purchase', {hold_id: held.id, guest_name: cart.guest, expected_version: version, request_id: 'web-' + crypto.randomUUID()});
  cart.orderId = bought.id;
  state.step = 5;
  await render();
}
async function orders() {
  const items = (await call('reelvane.list', {query: state.query})).items;
  return shell(el('section', {}, el('h1', {}, 'Orders'), ...items.map(order => el('article', {class: 'card'}, el('h3', {}, order.month + ' · ' + order.status), el('p', {}, order.guest_name + ' · ' + order.theatre_id), el('p', {class: 'muted'}, order.note)))));
}
async function account() {
  return shell(el('section', {}, el('h1', {}, 'Account'), el('p', {}, 'Signed in as Maya Chen on the Reelvane ledger.'), el('p', {class: 'muted'}, 'Membership, food, and checkout stay on this website. Mail and Calendar delivery stay with those PALE apps.')));
}
function pager(page) {
  return el('p', {},
    el('button', {type: 'button', disabled: page.offset === 0, onclick: () => {state.offset = Math.max(0, page.offset - 20); render().catch(showError);}}, 'Previous'),
    ' ',
    el('button', {type: 'button', disabled: page.offset + page.items.length >= page.total, onclick: () => {state.offset = page.offset + page.items.length; render().catch(showError);}}, 'Next'));
}
async function render() {
  const view = {home, movies, movie, theatres, theatre, checkout, orders, account}[state.route] || home;
  document.querySelector('#app').replaceChildren(await view());
}
const token = new URLSearchParams(location.hash.slice(1)).get('access');
if (token) history.replaceState(null, '', location.pathname);
try {
  ({csrf} = await request('/session', 'POST', token ? {token} : {}));
  await render();
} catch (error) {
  document.querySelector('#app').replaceChildren(el('p', {}, error.message));
}
