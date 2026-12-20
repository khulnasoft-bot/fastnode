import { defineHandler } from "@khulnasoft/fastnode";

export default defineHandler((event) => {
  event.res.headers.set("x-handler", "head");
  return "";
});
