import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Public origin for canonical and social-card URLs. Builds keep the mapletrace.work cards
 * unless VITE_SITE_ORIGIN names another absolute origin. The fixture-only mock build stays
 * quiet instead of advertising the public site.
 */
const DEFAULT_SITE_ORIGIN = "https://mapletrace.work";

// `/api` is proxied to the FastAPI backend (`make backend-serve`) in dev and preview.
const backend = process.env.MAPLETRACE_API_URL ?? "http://127.0.0.1:8000";
const apiProxy = {
  "/api": {
    target: backend,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ""),
  },
};
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    {
      name: "mapletrace-share-metadata",
      transformIndexHtml() {
        const env = loadEnv(mode, process.cwd());
        const value = env.VITE_SITE_ORIGIN?.trim();
        if (!value && env.VITE_API_BASE_URL?.trim() === "mock") return [];
        const origin = new URL(value || DEFAULT_SITE_ORIGIN).origin;
        const image = new URL("/og.png", origin).href;
        return [
          { tag: "meta", attrs: { property: "og:url", content: origin + "/" } },
          { tag: "meta", attrs: { property: "og:image", content: image } },
          { tag: "meta", attrs: { name: "twitter:image", content: image } },
        ];
      },
    },
  ],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@xyflow")) {
              return "xyflow";
            }
            if (id.includes("lucide-react")) {
              return "icons";
            }
            if (id.includes("@tanstack")) {
              return "tanstack";
            }
            return "vendor";
          }
        },
      },
    },
  },
}));
