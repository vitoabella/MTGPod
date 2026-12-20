import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// `@` maps to the client source folder (src/).
const srcDir = fileURLToPath(new URL("./src", import.meta.url));
// `@shared` maps to the types and rules the API and the web app both use (shared/).
const sharedDir = fileURLToPath(new URL("./shared", import.meta.url));

export default defineConfig(({ mode }) => {
  // Read every variable from .env (not only VITE_* ones).
  const env = loadEnv(mode, process.cwd(), "");
  const webPort = Number(env.WEB_PORT ?? 5173);
  const apiPort = Number(env.PORT ?? 3000);

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": srcDir, "@shared": sharedDir },
    },
    server: {
      port: webPort,
      // Fail loudly if the port is busy; setup.ps1 picks free ports for .env.
      strictPort: true,
      // The browser only talks to Vite; /api calls are forwarded to the Hono server.
      proxy: {
        "/api": {
          target: `http://localhost:${apiPort}`,
          changeOrigin: false,
        },
      },
    },
    build: {
      outDir: "dist",
      sourcemap: true,
    },
    test: {
      include: ["api/**/*.test.ts", "drizzle/**/*.test.ts", "server/**/*.test.ts", "shared/**/*.test.ts", "src/**/*.test.ts"],
      environment: "node",
    },
  };
});
