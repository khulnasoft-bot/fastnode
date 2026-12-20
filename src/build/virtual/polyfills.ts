import type { FastNode } from "@khulnasoft/fastnode/types";

export default function polyfills(_fastnode: FastNode, polyfills: string[]) {
  return {
    id: "#fastnode/virtual/polyfills",
    moduleSideEffects: true,
    template: () => {
      return (
        polyfills.map((p) => /* js */ `import '${p}';`).join("\n") || /* js */ `/* No polyfills */`
      );
    },
  };
}
