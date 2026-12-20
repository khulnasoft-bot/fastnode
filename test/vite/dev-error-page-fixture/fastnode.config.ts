import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  serverDir: "./",
  // Keeps the FastNode `baseURL` apart from the Vite `base`
  baseURL: "/",
});
