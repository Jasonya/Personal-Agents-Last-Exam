import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function shellWorker() {
  return {
    name: "reelvane-shell-worker",
    generateBundle(_options: unknown, bundle: Record<string, { type: string; fileName: string; code?: string }>) {
      const guard =
        'if(typeof document==="undefined"){self.addEventListener("install",function(){self.skipWaiting()});self.addEventListener("activate",function(event){event.waitUntil(self.clients.claim())});self.addEventListener("fetch",function(event){if(event.request.mode!=="navigate")return;var url=new URL(event.request.url);if(url.origin!==self.location.origin)return;var path=url.pathname;if(path==="/"||path==="/app.js"||path.indexOf("/shared/")===0||path.indexOf("/api/")===0||path==="/session")return;event.respondWith(fetch("/"))});}else{\n';
      for (const item of Object.values(bundle)) {
        if (item.type === "chunk" && item.fileName === "app.js" && item.code && !item.code.startsWith("if(typeof document")) {
          item.code = guard + item.code + "\n}";
        }
      }
    },
    writeBundle() {
      const outDir = path.resolve("dist");
      const jsPath = path.join(outDir, "app.js");
      const cssPath = path.join(outDir, "app.css");
      if (!fs.existsSync(jsPath) || !fs.existsSync(cssPath)) return;
      const css = fs.readFileSync(cssPath, "utf8");
      const sheet = `(function(){try{var style=new CSSStyleSheet();style.replaceSync(${JSON.stringify(css)});document.adoptedStyleSheets=[].concat(document.adoptedStyleSheets||[],[style]);}catch(e){}})();\n`;
      const js = fs.readFileSync(jsPath, "utf8");
      const marker = "}else{\n";
      const at = js.indexOf(marker);
      const next = at >= 0 ? js.slice(0, at + marker.length) + sheet + js.slice(at + marker.length) : sheet + js;
      fs.writeFileSync(jsPath, next);
      fs.unlinkSync(cssPath);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), shellWorker()],
  build: {
    cssCodeSplit: false,
    assetsInlineLimit: 10_000_000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: "app.js",
        assetFileNames: "app[extname]",
      },
    },
  },
  server: {
    host: true,
    port: 4317,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 4317,
    strictPort: true,
  },
});
