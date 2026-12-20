import { defineConfig } from "vite";
import { fastnode } from "@khulnasoft/fastnode/vite";
import { joinURL } from "ufo";

const baseURL = process.env.FASTNODE_TEST_BASE_URL || "/";

export default defineConfig({
  base: joinURL(baseURL, "_assets/"),
  plugins: [
    fastnode({
      serverDir: "./",
      serveStatic: false,
      baseURL,
      renderer: { handler: "./renderer.ts" },
      devHandlers: [{ route: joinURL(baseURL, "_dev/**"), handler: () => "dev" }],
      devProxy: {
        [joinURL(baseURL, "_proxy/**")]: { target: "http://127.0.0.1:1" },
      },
    }),
    {
      name: "mounted",
      configureServer(server) {
        server.middlewares.use(joinURL(baseURL, "_assets/mounted"), (_req, res) => res.end("vite"));
      },
    },
  ],
});
