import type { FastNode } from "@khulnasoft/fastnode/types";

export default function tracing(fastnode: FastNode) {
  return {
    id: "#fastnode/virtual/tracing",
    template: () => {
      const { srvx, h3 } = fastnode.options.tracingChannel || {};
      const imports: string[] = [];
      const setup: string[] = [];

      if (srvx) {
        imports.push(`import { tracingPlugin as srvxTracing } from "srvx/tracing";`);
      }
      if (h3) {
        imports.push(`import { tracingPlugin as h3Tracing } from "h3/tracing";`);
        setup.push(`  h3Tracing()(fastNodeApp.h3);`);
      }

      return [
        ...imports,
        `export const tracingSrvxPlugins = [${srvx ? "srvxTracing()" : ""}];`,
        `export default function tracing(fastNodeApp) {`,
        ...setup,
        `};`,
      ].join("\n");
    },
  };
}
