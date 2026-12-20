import type { FastNode } from "@khulnasoft/fastnode/types";
import type { Plugin } from "rollup";

export function serverMain(fastnode: FastNode): Plugin {
  return {
    name: "fastnode:server-main",
    renderChunk(code, chunk) {
      if (chunk.isEntry) {
        return {
          code: `globalThis.__fastnode_main__ = import.meta.url; ${code}`,
          map: null,
        };
      }
    },
  };
}
