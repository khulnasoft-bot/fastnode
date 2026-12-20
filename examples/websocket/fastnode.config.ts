import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: "./",
  renderer: { static: true },
  features: { websocket: true },
});
