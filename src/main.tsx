// src/main.tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorker } from "./registerServiceWorker";

const rootEl = document.getElementById("root") as HTMLElement;

const params = new URLSearchParams(window.location.search);
const isTvMode = params.get("tv") === "1";

// Toggle TV mode safely on <html>
const html = document.documentElement;
html.classList.toggle("ter-tv-mode", isTvMode);

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();
