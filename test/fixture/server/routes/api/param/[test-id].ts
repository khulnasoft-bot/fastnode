import { defineRouteMeta } from "fastnode";
import { defineHandler } from "fastnode/h3";

defineRouteMeta({
  openAPI: {
    parameters: [{ in: "query", name: "format", schema: { type: "string" } }],
  },
});

export default defineHandler((event) => {
  event.res.headers.set("Content-Type", "text/plain; custom");
  return event.context.params!.test_id;
});
