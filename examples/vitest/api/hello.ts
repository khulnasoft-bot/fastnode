import { defineHandler } from "@khulnasoft/fastnode";
import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

export default defineHandler(() => {
  const { greeting } = useRuntimeConfig();
  return { message: `${greeting} from FastNode!` };
});
