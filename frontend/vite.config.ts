import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Proxy API calls to FastAPI during local dev only
    proxy: {
      "/predict": "http://localhost:8000",
      "/health":  "http://localhost:8000",
    },
  },
});
