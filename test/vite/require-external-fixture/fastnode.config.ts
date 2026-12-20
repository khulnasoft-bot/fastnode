import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  preset: "standard",
  prerender: { routes: ["/lazy"] },
});
