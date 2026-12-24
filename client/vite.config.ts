import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig(({ mode }) => {
  // The server's port comes from the same .env the server reads.
  const { PORT } = loadEnv(mode, repoRoot, "PORT");
  return {
    plugins: [react()],
    server: { proxy: { "/api": `http://127.0.0.1:${PORT}` } },
  };
});
