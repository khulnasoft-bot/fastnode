import { defineHandler } from "@khulnasoft/fastnode/h3";

export default defineHandler((event) => {
  return { middlewareParams: event.context.middlewareParams ?? null };
});
