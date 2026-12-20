import { fastnode } from "@khulnasoft/fastnode/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [fastnode({ serverDir: "./", features: { websocket: true } })],
});
