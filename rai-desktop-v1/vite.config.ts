import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(() => ({
  plugins: [react(), tsconfigPaths(), tailwindcss()],

  // 👇 THIS is the key change
  base: "/app/",

  clearScreen: false,

  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    cors: true,
    proxy: {
      "/api": { target: "http://localhost:4000", changeOrigin: true, ws: true },
      "/media": { target: "http://localhost:4000", changeOrigin: true },
    },
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
}));