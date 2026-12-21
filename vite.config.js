import { defineConfig } from "vite";

export default defineConfig({
  publicDir: process.env.NIBRAS_PUBLIC_DIR || "public",
});
