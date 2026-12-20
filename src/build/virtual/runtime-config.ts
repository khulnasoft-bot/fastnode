import type { FastNode } from "@khulnasoft/fastnode/types";

export default function runtimeConfig(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/runtime-config",
    template: () => {
      return /* js */ `export const runtimeConfig = ${JSON.stringify(
        fastnode.options.runtimeConfig || {}
      )};`;
    },
  };
}
