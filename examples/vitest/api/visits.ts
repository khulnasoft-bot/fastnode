import { defineHandler } from "@khulnasoft/fastnode";
import { useKV } from "@khulnasoft/fastnode/kv";

export default defineHandler(async () => {
  const kv = useKV<number>();
  const visits = ((await kv.getItem("visits")) || 0) + 1;
  await kv.setItem("visits", visits);
  return { visits };
});
