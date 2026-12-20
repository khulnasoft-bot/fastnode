import type { Configuration } from "@rspack/core";
import type { FastNode } from "@khulnasoft/fastnode/types";
import { importDep } from "../../utils/dep.ts";
import { getRspackConfig } from "./config.ts";
import { watchDev } from "./dev.ts";
import { buildProduction } from "./prod.ts";

export async function rspackBuild(fastnode: FastNode) {
  const rspack = await importDep({
    id: "@rspack/core",
    dir: fastnode.options.rootDir,
    deps: fastnode.options.deps,
  });
  await fastnode.hooks.callHook("build:before", fastnode);
  const config = await getRspackConfig(fastnode, rspack);
  await fastnode.hooks.callHook("build:config", fastnode, { builder: "rspack", rspack: config });
  return fastnode.options.dev
    ? watchDev(fastnode, config as Configuration, rspack)
    : buildProduction(fastnode, config as Configuration, rspack);
}
