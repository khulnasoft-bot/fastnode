import type { FastNode } from "@khulnasoft/fastnode/types";
import { watchDev } from "./dev.ts";

export async function unbundledBuild(fastnode: FastNode) {
  assertUnbundledSupport(fastnode);
  await fastnode.hooks.callHook("build:before", fastnode);
  return watchDev(fastnode);
}

/** Throw for what `builder: false` does not support yet (production builds). */
export function assertUnbundledSupport(fastnode: FastNode) {
  if (!fastnode.options.dev) {
    throw new Error(
      "Production builds are not supported with `builder: false` yet. Set `builder` to `rolldown`, `rollup` or `vite` to build."
    );
  }
}
