// Dynamic presentation without style attributes. The host CSP allows
// constructable stylesheets and refuses inline style declarations.
const sheet = typeof CSSStyleSheet === "function" ? new CSSStyleSheet() : null;
if (sheet && typeof document !== "undefined") {
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
const cache = new Map<string, string>();
let serial = 0;
const unitless = new Set(["opacity", "zIndex", "fontWeight", "lineHeight", "flex", "flexGrow", "flexShrink", "order", "gridColumn", "gridRow"]);

export function paintClass(style: Record<string, string | number | undefined | false>): string {
  const entries = Object.entries(style).filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== false);
  const key = JSON.stringify(entries);
  const existing = cache.get(key);
  if (existing) return existing;
  const name = `lyra-paint-${(serial += 1).toString(36)}`;
  const body = entries
    .map(([prop, value]) => {
      const cssProp = prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const cssValue = typeof value === "number" && !unitless.has(prop) ? `${value}px` : String(value);
      return `${cssProp}:${cssValue}`;
    })
    .join(";");
  sheet?.insertRule(`.${name}{${body}}`);
  cache.set(key, name);
  return name;
}
