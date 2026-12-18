import { defineConfig } from "fastnode";

export default defineConfig({
  preset: "standard",
  serverDir: "./",
  services: { api: { entry: "./service.ts" } },
});
