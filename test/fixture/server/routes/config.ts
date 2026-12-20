import { useRuntimeConfig } from "@khulnasoft/fastnode/runtime-config";

const sharedRuntimeConfig = useRuntimeConfig();

export default () => {
  const runtimeConfig = useRuntimeConfig();

  return {
    runtimeConfig,
    sharedRuntimeConfig,
  };
};
