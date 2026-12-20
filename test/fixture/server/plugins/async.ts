import { definePlugin } from "@khulnasoft/fastnode";

export default definePlugin(async (fastNodeApp) => {
  const value = await Promise.resolve("async plugin works!");
  fastNodeApp.hooks.hook("response", (res) => {
    res.headers.set("x-async-plugin", value);
  });
});
