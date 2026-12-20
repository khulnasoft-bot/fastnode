import { defineHandler, defineRouteMeta } from "@khulnasoft/fastnode";

defineRouteMeta({
  openAPI: { description: "HTTP" },
});

export default defineHandler(() => "http");
