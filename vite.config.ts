import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

/**
 * eShoe sends no `Access-Control-Allow-Origin`, so the browser can only reach
 * it through a same-origin path. Dev and preview forward `/eshoe-api` here; the
 * deployed app uses `worker/index.ts` for the same path.
 */
const eshoeProxy = {
  "/eshoe-api": {
    target: "https://www.nhpa-eshoe.com/api",
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/eshoe-api/, ""),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react/jsx-runtime", "react-dom", "react-dom/client"],
  },
  server: {
    // The preview hostname is allowed per process with
    // __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS, never by allowing every host.
    host: true,
    // This chat's reserved preview port. The tournament desk lives in the repo
    // root; run one dev server at a time on 3001.
    port: 3001,
    proxy: eshoeProxy,
  },
  preview: { proxy: eshoeProxy },
});
