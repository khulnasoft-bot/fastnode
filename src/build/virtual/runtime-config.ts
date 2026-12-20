import type { FastNode } from "fastnode/types";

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
