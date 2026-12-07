# Lyra Cinemas

Lyra is a reference App example: a cinema website with discovery, movie/theatre pages, tickets, seat selection, food, guest checkout, confirmation, demo accounts and order history. It is a fictional circuit. No payment is processed and no real ticket is issued.

## Run

From the repository root, serve the committed production build:

```sh
node runtime/web/server.cjs --app lyra --registry examples/apps/lyra.registry.json --run lyra-demo --profile sandbox
```

Open the access link printed by the host. An ephemeral port is selected unless `--port` is supplied. The dedicated registry keeps this example separate from shared App assemblies. `scenario` permits reads; `sandbox` permits the demonstrated business writes. Management operations remain Infra-only MCP.

## Shared state and time

The GUI calls the public Host's authenticated Agent MCP bridge. Shopping carts, preferences, demo accounts, holds, inventory adjustments and orders live in the same Core run/account state read by MCP. Browser reloads and other clients see those records. `env.reset` restores the loaded baseline and virtual clock, clears new orders/accounts/cart/reservations, and advances the epoch. No business data is saved in browser localStorage.

The browser refreshes on focus and every three seconds. Writes use Core versions and retry-stable request IDs. A lost response is retried with the exact same request before refresh; conflicts are shown and authoritative state is reloaded. Checkout computes prices and validates seats on the server and commits inventory plus the order atomically. Another client buying the same seat cannot produce a second order.

Core's `virtual_now` drives booking availability, purchase timestamps, displayed calendar dates and card-expiry validation. All sample schedule times use a **fixed UTC-08:00** business timezone, even in a browser or host with another timezone. This is a bounded example, not a geographically accurate theatre scheduler. Calendar rotations are anchored to **2026-12-01**, so a future showtime or saved confirmation does not disappear at midnight. A showtime less than 25 minutes away is not bookable.

The bundled catalog contains 220 movies and 520 theatres. `src/business.ts` exports the shared catalog, schedule, seats and pricing code, compiled to `domain/catalog.cjs` for Core. Both surfaces use IDs such as `burbank-16~72478~prime~20261203~1130`. Ticket count determines the $1.89 per-ticket fee; food uses the selected theatre's menu prices; tax is 9.5%. Inventory events specify remaining sellable seats and do not replenish seats already held or purchased.

Accounts are local demo accounts within one shared shopping session per run. Use test passwords. The browser receives only the current public profile; account passwords are never returned by business reads. Holds remain reserved until purchased or the run is reset; cancellation, payment delivery and production authentication are outside this example.

## Develop and validate

Build with Node 22 (the committed Core package and standalone business tests also run on Node 18):

```sh
cd examples/apps/lyra
npm ci --ignore-scripts
npm run build
npm test
npm run test:bridge
npm run preview
```

`npm run dev` rebuilds and starts the same public Host. The GUI requires this backend; Vite's standalone static server does not provide a substitute shopping state. After source edits, rebuild before restarting/refreshing the Host.

The build typechecks and generates both `domain/catalog.cjs` and `dist/` from the same source. `build-manifest.json` records source inputs. CI rebuilds and compares those committed artifacts, then runs a real browser checkout against MCP, including dropped replies, reload, virtual midnight, independent inventory events and reset.

From a clean checkout, the public package verifier and browser suite run as follows (install the repository's pinned Playwright dependency/browser first for the browser suite):

```sh
node runtime/cli.cjs verify --app examples/apps/lyra
node examples/apps/lyra/tests/browser.cjs
```

The package verifier intentionally rejects symlinks, including a local `node_modules/`; run it from a clean checkout or a copy excluding dependencies. For local browser tests, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` may select an installed Chromium/Chrome. Reports and screenshots go to `.artifacts/lyra/`.

## Files and display

- `src/`: React pages, catalog and shared business rules.
- `domain/`: Core operations, validation and the generated shared catalog module.
- `public/`: the submitted photographs, posters and icons, served separately from `dist/`.
- `dist/`: committed production assets; installation is not needed to serve them.
- `tests/`: standalone business, Core, bridge recovery and real-browser integration checks.

Routes include `/movies`, `/movie-theatres`, `/showtimes/<id>/tickets`, `/seats`, `/food`, `/guest`, `/purchase`, `/confirmation/<orderId>` under the showtime path, plus `/account`, `/join` and `/sign-in`. Footer utility links retain the bounded reference pages.

The Host keeps `script-src 'self'` and `style-src 'self'`; styles are external or constructable stylesheets. Catalog artwork remains in `public/` and is not included in the minimal PALE asset catalog.
