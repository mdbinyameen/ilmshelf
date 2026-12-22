import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { defineConfig } from "vite";

let output;

export default defineConfig({
  publicDir: process.env.NIBRAS_PUBLIC_DIR || "public",
  plugins: [{
    name: "filter-retired-editions",
    apply: "build",
    configResolved(config) {
      output = config.build.write && config.build.copyPublicDir && config.publicDir
        ? resolve(config.root, config.build.outDir)
        : null;
    },
    closeBundle() {
      if (output) execFileSync("python3", ["tools/filter_editions.py", output], { stdio: "inherit" });
    },
  }],
});
