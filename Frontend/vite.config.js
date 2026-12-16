import { defineConfig, loadEnv } from "vite";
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

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  return {
    plugins: [react(), reactRouteFallback],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target:
            env.VITE_BACKEND_TARGET ||
            "http://localhost:5012",
          changeOrigin: true,
        },
      },
    },
  };
});