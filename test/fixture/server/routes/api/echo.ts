import { defineHandler } from "@khulnasoft/fastnode/h3";

export default defineHandler((event) => {
  return {
    url: event.path,
    method: event.method,
    headers: Object.fromEntries(event.headers.entries()),
  };
});
