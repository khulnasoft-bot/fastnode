import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler(async (event) => {
  const body = await event.req.json();
  return {
    message: "Test post handler",
    body,
  };
});
