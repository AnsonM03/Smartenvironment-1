import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Override VITE_BACKEND_TARGET when the backend uses a different local URL.
export default defineConfig({
  plugins: [react()],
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
