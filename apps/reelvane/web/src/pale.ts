// Session, catalogue bytes, and the two host limits the built UI has to live with:
// inline style attributes are ignored, and only / and /app.js are static files.
type Call = (name: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

let csrf = "";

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

export async function paleCall(name: string, args: Record<string, unknown>) {
  const result = await request("/api/call", "POST", { name, arguments: args });
  if (!["ok", "committed"].includes(result.status)) throw new Error(result.message || result.status);
  return result as Record<string, unknown>;
}

function bytesOf(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function installImages(call: Call) {
  const pending = new Map<string, Promise<string>>();
  const urlFor = (path: string) => {
    const existing = pending.get(path);
    if (existing) return existing;
    const job = call("reelvane.media", { path }).then((result) => {
      const file = result.file as { mime_type: string; base64: string };
      return URL.createObjectURL(new Blob([bytesOf(file.base64)], { type: file.mime_type }));
    });
    pending.set(path, job);
    return job;
  };
  const hydrate = (img: HTMLImageElement) => {
    const src = img.getAttribute("src") || "";
    if (!src.startsWith("/posters/") && !src.startsWith("/amc/") && !src.startsWith("/formats/") && src !== "/favicon.svg") return;
    if (img.dataset.paleSrc === src) return;
    img.dataset.paleSrc = src;
    urlFor(src).then((url) => {
      if (img.dataset.paleSrc === src) img.src = url;
    }).catch(() => undefined);
  };
  const scan = () => document.querySelectorAll("img").forEach((img) => hydrate(img as HTMLImageElement));
  new MutationObserver(scan).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
  scan();
}

function installInlineStyles() {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  const sync = () => {
    const rules: string[] = [];
    document.querySelectorAll<HTMLElement>("[style]").forEach((el, index) => {
      const css = el.getAttribute("style");
      if (!css) return;
      const id = String(index);
      el.dataset.rvInline = id;
      rules.push(`[data-rv-inline="${id}"]{${css}}`);
    });
    sheet.replaceSync(rules.join("\n"));
  };
  new MutationObserver(sync).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"] });
  sync();
}

export async function connectPale() {
  const token = new URLSearchParams(location.hash.slice(1)).get("access");
  if (token) history.replaceState(null, "", location.pathname + location.search);
  try {
    ({ csrf } = await request("/session", "POST", token ? { token } : {}));
  } catch {
    return;
  }
  installImages(paleCall);
  installInlineStyles();
  try {
    const listed = await paleCall("reelvane.list", {});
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
    }));
  } catch {
    /* The catalogue still renders when the order read is unavailable. */
  }
}
