import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Backend owners can set VITE_BACKEND_TARGET to their ASP.NET Core URL.
// This affects only local development. No backend URL is assumed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
    proxy: process.env.VITE_BACKEND_TARGET
      ? { "/api": { target: process.env.VITE_BACKEND_TARGET, changeOrigin: true, secure: false } }
      : undefined,
  },
});
