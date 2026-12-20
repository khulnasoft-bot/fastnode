import { definePlugin } from "fastnode";
import { useFastNodeHooks } from "fastnode/app";

export default definePlugin(() => {
  const hooks = useFastNodeHooks();
  hooks.hook("response", (res) => {
    res.headers.set("content-type", "html; charset=utf-8");
  });
});
