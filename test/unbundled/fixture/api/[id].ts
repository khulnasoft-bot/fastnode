import { defineHandler } from "@khulnasoft/fastnode";
import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default defineHandler((event) => ({
  id: event.context.params?.id,
  hasRuntimeConfig: "app" in useRuntimeConfig(),
}));
