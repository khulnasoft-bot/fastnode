import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/rsbuild";
import { fastnode } from "@khulnasoft/fastnode/rsbuild";

export default defineConfig({
  plugins: [
    pluginReact(),
    // FastNode serves the `ssr` environment (pages, server functions and server routes)
    tanstackStart({ rsbuild: { installDevServerMiddleware: false } }),
    fastnode(),
  ],
});
