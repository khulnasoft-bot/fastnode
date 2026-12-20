import { defineHandler } from "@khulnasoft/fastnode/h3";
import { useKV } from "@khulnasoft/fastnode/kv";

export default defineHandler(async () => {
  await useKV("test").setItem("foo", "bar");
  return { value: await useKV().getItem("test:foo") };
});
