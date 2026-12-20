import { defineConfig } from "fastnode";

export default defineConfig({
  preset: "standard",
  prerender: { routes: ["/lazy"] },
});
