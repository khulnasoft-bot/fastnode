import type { FastNode } from "@khulnasoft/fastnode/types";
import { hash } from "../../utils/hash.ts";

export default function plugins(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/plugins",
    template: () => {
      const fastNodePlugins = [...new Set(fastnode.options.plugins)];

      return /* js */ `
  ${fastNodePlugins.map((plugin) => /* js */ `import _${hash(plugin)} from "${plugin}";`).join("\n")}

  export const plugins = [
    ${fastNodePlugins.map((plugin) => `_${hash(plugin)}`).join(",\n")}
  ]
      `;
    },
  };
}
