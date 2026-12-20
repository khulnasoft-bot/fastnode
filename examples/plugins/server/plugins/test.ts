import { definePlugin } from "@khulnasoft/fastnode";
import { useFastNodeHooks } from "@khulnasoft/fastnode/app";

export default definePlugin(() => {
  const hooks = useFastNodeHooks();
  hooks.hook("response", (res) => {
    res.headers.set("content-type", "html; charset=utf-8");
  });
});
