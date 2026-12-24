// Runs before the page is drawn, so a saved choice never flashes the wrong mode.
// Without a saved choice, the page follows the device (see src/index.css).
try {
  const saved = localStorage.getItem("theme");
  if (saved === "light" || saved === "dark") {
    document.documentElement.dataset.theme = saved;
  }
} catch {
  // Storage is blocked: follow the device.
}
