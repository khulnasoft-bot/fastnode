import { defineHandler, defineRouteMeta } from "fastnode";

defineRouteMeta({
  openAPI: { description: "HTTP" },
});

export default defineHandler(() => "http");
