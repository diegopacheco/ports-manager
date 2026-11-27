import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: false }), react()],
  server: { port: 5199, proxy: { "/v1": "http://127.0.0.1:4747" } },
});
