import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/App";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

// Loaded now, not when the first text needs them, so no text changes its width.
for (const style of ["400", "500", "700", "italic 500"]) {
  void document.fonts.load(`${style} 1em "Alegreya Sans"`);
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
