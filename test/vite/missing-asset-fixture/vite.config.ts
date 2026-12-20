import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [fastnode()],
  environments: {
    client: { build: { rollupOptions: { input: "./entry-client.ts" } } },
    ssr: { build: { rollupOptions: { input: "./entry-server.ts" } } },
  },
});
