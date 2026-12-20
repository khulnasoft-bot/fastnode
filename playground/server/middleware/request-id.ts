import { defineHandler } from "@khulnasoft/fastnode/h3";

export default defineHandler((event) => {
  const requestId = crypto.randomUUID();
  event.context.requestId = requestId;
  event.res.headers.set("x-request-id", requestId);
});
