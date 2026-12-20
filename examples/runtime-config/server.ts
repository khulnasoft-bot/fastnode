import { defineHandler } from "@khulnasoft/fastnode";
import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default defineHandler((event) => {
  const runtimeConfig = useRuntimeConfig();
  return { runtimeConfig };
});
