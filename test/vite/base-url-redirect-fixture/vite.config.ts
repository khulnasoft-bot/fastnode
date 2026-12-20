import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [fastnode({ baseURL: "/app/", serverDir: "./" })],
});
