import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { offline } from "./src/offline/plugin";

export default defineConfig({
  plugins: [react(), offline()],
  root: ".",
  build: { outDir: "dist/client", emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
  },
  test: { environment: "node", include: ["src/**/*.test.ts", "src/**/*.test.tsx"], setupFiles: ["src/client/testSetup.ts"] },
});
