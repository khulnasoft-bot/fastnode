import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  build: { outDir: "dist/public" },
  plugins: [fastnode({ output: { dir: "dist" } })],
});
