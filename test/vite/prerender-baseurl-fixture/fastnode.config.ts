import { defineConfig } from "@khulnasoft/fastnode";

export default defineConfig({
  preset: "static",
  baseURL: "/base/",
  prerender: { routes: ["/"], crawlLinks: true, ignore: ["/admin"] },
});
