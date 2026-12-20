import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [fastnode({ prerender: { routes: ["/"] } })],
  environments: {
    client: {
      build: { rollupOptions: { input: "src/entry-client.ts" } },
    },
  },
});
