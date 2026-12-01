// The host only serves /, /app.js and /shared/*. Every catalogue byte is read
// through reelvane.media and shown as a blob so the browser never requests it.
import { orderView } from "./lib/orderView.ts";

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

const weights = ["400", "500", "600", "700", "800"];
const gordita: Array<[string, string]> = [
  ["100", "gordita-light.woff2"],
  ["400", "gordita-regular.woff2"],
  ["500", "gordita-medium.woff2"],
  ["700", "gordita-bold.woff2"],
  ["900", "gordita-black.woff2"],
];

async function loadFace(family: string, weight: string, path: string) {
  const result = await paleCall("reelvane.media", { path });
  const file = result.file as { base64: string };
  const face = new FontFace(family, bytesOf(file.base64), { weight, style: "normal", display: "swap" });
  await face.load();
  document.fonts.add(face);
}

async function loadFonts() {
  const gorditaLoaded = await Promise.all(gordita.map(async ([weight, file]) => {
    try {
      await loadFace("Gordita", weight, `/fonts/${file}`);
      return true;
    } catch {
      return false;
    }
  }));
  if (gorditaLoaded.some(Boolean)) return;
  await Promise.all(weights.map((weight) => loadFace("Outfit", weight, `/fonts/outfit-latin-${weight}-normal.woff2`).catch(() => undefined)));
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
    const workers = navigator.serviceWorker;
    workers.getRegistrations().then(async (regs) => {
      await Promise.all(regs.map((reg) => reg.unregister()));
      await workers.register("/app.js", { scope: "/" });
    }).catch(() => undefined);
  }
  if (location.pathname !== "/") {
    location.replace("/#" + location.pathname + location.search);
  }
}

export async function paleWrite(name: string, args: Record<string, unknown>) {
  const send = () => paleCall(name, {
    ...args,
    expected_version: version,
    request_id: `gui-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  });
  await paleCall("reelvane.summary", {}).catch(() => undefined);
  try {
    return await send();
  } catch (error) {
    const text = error instanceof Error ? error.message : "";
    if (!/stale/i.test(text)) throw error;
    await paleCall("reelvane.summary", {});
    return send();
  }
}

export async function connectPale() {
  const fromHash = new URLSearchParams(location.hash.slice(1)).get("access");
  if (fromHash) sessionStorage.setItem("pale-access", fromHash);
  const token = fromHash || sessionStorage.getItem("pale-access");
  if (fromHash) history.replaceState(null, "", `${location.pathname}${location.search}#/`);
  try {
    if (token) ({ csrf } = await request("/session", "POST", { token }));
    else ({ csrf } = await request("/session"));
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
    (window as unknown as { __PALE_ORDERS__?: unknown[] }).__PALE_ORDERS__ = items.map((order) => orderView(order));
  } catch {
    /* The catalogue still renders when the order read is unavailable. */
  }
}
