// The host only serves /, /app.js and /shared/*. Every catalogue byte is read
// through reelvane.media and shown as a blob so the browser never requests it.
type Call = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

let csrf = "";
const pending = new Map<string, Promise<string>>();
let mediaCall: Call | null = null;
const placeholder = URL.createObjectURL(new Blob([
  Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0)),
], { type: "image/png" }));

function bytesOf(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function isCataloguePath(value: string) {
  return value.startsWith("/posters/") || value.startsWith("/amc/") || value.startsWith("/formats/") || value.startsWith("/fonts/") || value.startsWith("/seatmap/") || value === "/favicon.svg" || value === "/favicon.ico";
}

function urlFor(path: string) {
  const existing = pending.get(path);
  if (existing) return existing;
  const job = (async () => {
    if (!mediaCall) throw new Error("media unavailable");
    const result = await mediaCall("reelvane.media", { path });
    const file = result.file as { mime_type: string; base64: string };
    return URL.createObjectURL(new Blob([bytesOf(file.base64)], { type: file.mime_type }));
  })();
  pending.set(path, job);
  return job;
}

export function installMediaGate() {
  const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  if (desc?.set && desc.get && !(HTMLImageElement.prototype as unknown as { __rv?: boolean }).__rv) {
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      configurable: true,
      enumerable: desc.enumerable,
      get() { return desc.get!.call(this); },
      set(value: string) {
        if (typeof value === "string" && isCataloguePath(value)) {
          this.dataset.paleSrc = value;
          desc.set!.call(this, placeholder);
          urlFor(value).then((blob) => {
            if (this.dataset.paleSrc === value) desc.set!.call(this, blob);
          }).catch(() => undefined);
          return;
        }
        desc.set!.call(this, value);
      },
    });
    (HTMLImageElement.prototype as unknown as { __rv?: boolean }).__rv = true;
  }
  const orig = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name: string, value: string) {
    if (name === "src" && this instanceof HTMLImageElement && typeof value === "string" && isCataloguePath(value)) {
      this.src = value;
      return;
    }
    orig.call(this, name, value);
  };
}

async function request(url: string, method = "GET", value?: unknown) {
  const response = await fetch(url, {
    method,
    headers: method === "POST" ? { "Content-Type": "application/json", "X-Pale-CSRF": csrf } : {},
    ...(method === "POST" ? { body: JSON.stringify(value) } : {}),
  });
  const out = await response.json();
  if (!response.ok) throw new Error(out.error || "Request failed");
  return out;
}

let version: { epoch: number; revision: number } = { epoch: 1, revision: 0 };

export async function paleCall(name: string, args: Record<string, unknown>) {
  const result = await request("/api/call", "POST", { name, arguments: args });
  if (!["ok", "committed"].includes(result.status)) throw new Error(result.message || result.code || result.status);
  const next = result.version as { epoch?: number; revision?: number } | undefined;
  if (next && typeof next.epoch === "number" && typeof next.revision === "number") version = { epoch: next.epoch, revision: next.revision };
  return result as Record<string, unknown>;
}

export async function paleWrite(name: string, args: Record<string, unknown>) {
  const requestId = `gui-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return paleCall(name, { ...args, expected_version: version, request_id: requestId });
}

const weights = ["400", "500", "600", "700", "800"];

async function loadFonts() {
  await Promise.all(weights.map(async (weight) => {
    const result = await paleCall("reelvane.media", { path: `/fonts/outfit-latin-${weight}-normal.woff2` });
    const file = result.file as { base64: string };
    const face = new FontFace("Outfit", bytesOf(file.base64), { weight, style: "normal", display: "swap" });
    await face.load();
    document.fonts.add(face);
  }));
}

function installInlineStyles() {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  const sync = () => {
    const rules: string[] = [];
    document.querySelectorAll<HTMLElement>("[style]").forEach((el, index) => {
      const css = el.getAttribute("style");
      if (!css) return;
      el.dataset.rvInline = String(index);
      rules.push(`[data-rv-inline="${index}"]{${css}}`);
    });
    sheet.replaceSync(rules.join("\n"));
  };
  new MutationObserver(sync).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  sync();
}

async function installIcon() {
  const url = await urlFor("/favicon.svg");
  let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.append(link);
  }
  link.href = url;
}

export function installDeepLinks() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/app.js").catch(() => undefined);
  }
  if (location.pathname !== "/") {
    location.replace("/#" + location.pathname + location.search);
  }
}

export async function connectPale() {
  const token = new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) history.replaceState(null, "", location.pathname + location.search);
  try {
    ({ csrf } = await request("/session", "POST", token ? { token } : {}));
  } catch {
    return;
  }
  mediaCall = paleCall;
  installInlineStyles();
  await Promise.all([loadFonts(), installIcon()]);
  try {
    const summary = await paleCall("reelvane.summary", {});
    if (typeof summary.clock === "string") (window as unknown as { __PALE_NOW__?: string }).__PALE_NOW__ = summary.clock;
    const listed = await paleCall("reelvane.orders.list", {});
    const items = (listed.items as Array<Record<string, unknown>>) || [];
    (window as unknown as { __PALE_ORDERS__?: unknown[] }).__PALE_ORDERS__ = items.map((order) => ({
      id: order.id,
      createdAt: order.placed_at,
      email: order.guest_name,
      showtimeId: order.showtime_id,
      movieTitle: order.movie_id,
      theatreName: order.theatre_id,
      startsAt: order.placed_at,
      formatName: order.month,
      seats: order.seats,
      tickets: { adult: Array.isArray(order.seats) ? order.seats.length : 1, child: 0, senior: 0 },
      food: [],
      ticketCents: order.total_cents,
      feeCents: 0,
      foodCents: 0,
      taxCents: 0,
      totalCents: order.total_cents,
      status: order.status,
    }));
  } catch {
    /* The catalogue still renders when the order read is unavailable. */
  }
}
