import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  resolve: { alias: { "~vite-alias": import.meta.dirname } },
  plugins: [fastnode()],
});
