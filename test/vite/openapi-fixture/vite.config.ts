import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";

export default defineConfig({
  plugins: [
    fastnode({
      serverDir: "./",
      experimental: { openAPI: true },
      openAPI: {
        meta: {
          title: "OpenAPI Test API",
          description: "OpenAPI Test Description",
        },
      },
    }),
  ],
});
