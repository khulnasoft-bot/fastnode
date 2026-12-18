import { defineConfig } from "vite";
import { fastnode } from "fastnode/vite";

export default defineConfig({
  plugins: [
    fastnode({
      serverDir: "./server",
      preset: "standard",
      prerender: { routes: ["/prerendered"] },
    }),
  ],
});
