import type { FastNode } from "@khulnasoft/fastnode/types";
import { getBunConfig } from "./config.ts";
import { assertBunRuntime } from "./_runtime.ts";
import { watchDev } from "./dev.ts";
import { buildProduction } from "./prod.ts";

export async function bunBuild(fastnode: FastNode) {
  assertBunRuntime();
  await fastnode.hooks.callHook("build:before", fastnode);
  const { config, container } = await getBunConfig(fastnode);
  await fastnode.hooks.callHook("build:config", fastnode, { builder: "bun", bun: config });
  return fastnode.options.dev
    ? watchDev(fastnode, config, container)
    : buildProduction(fastnode, config, container);
}
