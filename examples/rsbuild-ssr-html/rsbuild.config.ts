import { defineConfig } from "@rsbuild/core";
import { fastnode } from "@khulnasoft/fastnode/rsbuild";

export default defineConfig({
  source: {
    entry: { index: "./app/entry-client.ts" },
  },
  html: {
    template: "./index.html",
  },
  plugins: [fastnode({ serverDir: "./" })],
});
