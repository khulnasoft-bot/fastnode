import type { Plugin as VitePlugin } from "vite";
import type { FastNodePluginContext } from "./types.ts";
import { prepare } from "../../builder.ts";
import { debug } from "./_plugin-utils.ts";

export function fastNodeRootOutDir(): VitePlugin {
  // From the user config: Vite resolves an explicit `dist` to the same value as its default
  let userOutDir: string | undefined;
  return {
    name: "fastnode:root-outdir",
    sharedDuringBuild: true,
    apply: "build",

    config(userConfig) {
      userOutDir = userConfig.build?.outDir;
    },

    // Plugins read the root `build.outDir` (e.g. UnoCSS), not the one of the client environment.
    // Set after the environments are resolved, as they would inherit it from the root, and before
    // the `configResolved` hook of plugins listed before FastNode.
    configResolved: {
      order: "pre",
      handler(config) {
        // Kept when set by the user or by a plugin (also one listed after FastNode)
        if (!userOutDir && config.build.outDir === "dist") {
          config.build.outDir = config.environments.client.build.outDir;
        }
      },
    },
  };
}

export function fastNodePrepare(ctx: FastNodePluginContext): VitePlugin {
  return {
    name: "fastnode:prepare",
    sharedDuringBuild: true,
    applyToEnvironment: (env) => env.name === "fastnode",

    buildApp: {
      // Clean the output directory before any environment is built
      order: "pre",
      async handler() {
        debug("[prepare] Preparing output directory");
        const fastnode = ctx.fastnode!;
        await prepare(fastnode, {
          generatedAssetDirs: ctx._publicDistDir ? [ctx._publicDistDir] : [],
        });
      },
    },
  };
}
