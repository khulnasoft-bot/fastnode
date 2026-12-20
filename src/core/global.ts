import type { FastNode } from "@khulnasoft/fastnode/types";

const fastNodeInstances: FastNode[] = ((globalThis as any).__fastnode_instances__ ||= []);

const globalKey = "__fastnode_builder__";

export function registerFastNodeInstance(fastnode: FastNode) {
  if (fastNodeInstances.includes(fastnode)) {
    return;
  }
  globalInit();
  fastNodeInstances.unshift(fastnode);
  fastnode.hooks.hookOnce("close", () => {
    fastNodeInstances.splice(fastNodeInstances.indexOf(fastnode), 1);
    if (fastNodeInstances.length === 0) {
      delete (globalThis as any)[globalKey];
    }
  });
}

function globalInit() {
  if (globalThis[globalKey]) {
    return;
  }
  globalThis[globalKey] = {
    async fetch(req) {
      for (let r = 0; r < 10 && fastNodeInstances.length === 0; r++) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      const fastnode = fastNodeInstances[0];
      if (!fastnode) {
        throw new Error("No FastNode instance is running.");
      }
      return fastnode.fetch(req);
    },
  };
}
