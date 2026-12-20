import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [fastnode({ vite: { services: { api: { entry: "./api-entry.ts" } } } })],
  environments: {
    client: { build: { rollupOptions: { input: "./entry-client.ts" } } },
    // Built before `ssr`, which imports the same `?assets` module
    api: {},
    ssr: { build: { rollupOptions: { input: "./entry-server.ts" } } },
  },
});
