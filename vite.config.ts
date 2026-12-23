import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths: the app can be served from any folder.
  base: "./",
  plugins: [react()],
});
