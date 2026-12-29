import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  server: {
    proxy: {
      "/api/lume": {
        target: "http://127.0.0.1:54321",
        changeOrigin: true,
        rewrite: () => "/functions/v1/saldo-em-dia",
      },
    },
  },
  build: { sourcemap: false, rollupOptions: { input: { app: fileURLToPath(new URL("./index.html", import.meta.url)), conheca: fileURLToPath(new URL("./conheca.html", import.meta.url)) } } },
});
