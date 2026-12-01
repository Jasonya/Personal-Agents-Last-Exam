import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { connectPale, installDeepLinks, installMediaGate } from "./pale";
import { applyBrand } from "./brand.ts";
import { App } from "./App.tsx";
import "./index.css";

installMediaGate();
installDeepLinks();
applyBrand();

connectPale().finally(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>,
  );
});
