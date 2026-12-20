import { defineRouteMeta } from "fastnode";
import { defineHandler } from "fastnode/h3";

defineRouteMeta({
  openAPI: {
    parameters: [
      {
        in: "path",
        name: "id",
        required: true,
        description: "Item id",
        schema: { type: "string" },
      },
    ],
  },
});

export default defineHandler((event) => ({ id: event.context.params?.id }));
