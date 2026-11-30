import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const reactRouteFallback = {
  name: "react-route-fallback",
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      const requestUrl = new URL(request.url || "/", "http://localhost");
      if (requestUrl.pathname === "/management" || requestUrl.pathname === "/sensors") {
        request.url = `/index.html${requestUrl.search}`;
      }
      next();
    });
  },
};

// Override VITE_BACKEND_TARGET when the backend uses a different local URL.
export default defineConfig({
  plugins: [react(), reactRouteFallback],
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      "/api": {
        target: process.env.VITE_BACKEND_TARGET || "http://localhost:5012",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
