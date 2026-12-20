import { definePlugin } from "@khulnasoft/fastnode";

export default definePlugin((fastNodeApp) => {
  fastNodeApp.hooks.hook("response", (res) => {
    res.headers.set("x-playground-plugin", "example");
  });
});
