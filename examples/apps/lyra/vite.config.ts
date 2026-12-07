import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [react(), tailwindcss()],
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
