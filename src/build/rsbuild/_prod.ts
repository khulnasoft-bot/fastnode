import type { EnvironmentContext, RsbuildPluginAPI } from "@rsbuild/core";
import type { Stats } from "@rspack/core";
import type { FastNode } from "@khulnasoft/fastnode/types";
import type { FastNodeRsbuildContext } from "./_context.ts";
import { rm } from "node:fs/promises";
import { relative, resolve } from "pathe";
import { copyPublicAssets, prepare, prerender } from "../../builder.ts";
import { addClientAssetsDir } from "../assets.ts";
import { compressPublicAssets } from "../../utils/compress.ts";
import { createDevWatch } from "../rspack/dev.ts";
import { afterServerBuild, beforeServerBuild } from "../rspack/prod.ts";
import { useFastNode } from "./_context.ts";

/**
 * The `fastnode` environment is built after the client environments (emitted to the FastNode public
 * output): public assets are copied and routes prerendered right before it.
 *
 * With `rsbuild build --watch`, these steps run again before each server rebuild (the output is
 * only cleaned once), handlers are rescanned and the virtual modules rendered again.
 */
export function setupBuild(api: RsbuildPluginAPI, ctx: FastNodeRsbuildContext) {
  let startTime = Date.now();
  let stats: Stats | undefined;
  let watch = false;

  api.onBeforeBuild(async ({ isWatch, isFirstCompile }) => {
    watch = isWatch;
    // The `fastnode` environment config prepares the output otherwise
    const fastnode = useFastNode(ctx);
    if (fastnode.options.static && isFirstCompile) {
      await prepare(fastnode);
      await fastnode.hooks.callHook("build:before", fastnode);
    }
  });

  api.onAfterCreateCompiler(({ environments }) => {
    const fastnode = useFastNode(ctx);
    const compiler = ctx.compiler;
    if (!compiler) {
      return;
    }
    const beforeBuild = async () => {
      startTime = Date.now();
      // Pages are rendered by the server (from the client HTML)
      if (ctx.pageTemplate) {
        await rm(resolve(fastnode.options.output.publicDir, "index.html"), { force: true });
      }
      await beforeServer(fastnode, environments);
      await beforeServerBuild(fastnode);
    };
    compiler.hooks.run.tapPromise("fastnode", beforeBuild);
    compiler.hooks.watchRun.tapPromise("fastnode", async () => {
      await beforeBuild();
      // Added handlers (and server entries) rebuild the server, client outputs may have changed
      ctx.devWatch ??= createDevWatch(fastnode, {
        pluginsHost: ctx.pluginsHost,
        invalidate: () => compiler.watching?.invalidate(),
      });
      await ctx.devWatch.scan();
      await ctx.devWatch.invalidateVirtual(compiler, { force: true });
    });
    compiler.hooks.done.tap("fastnode", (_stats) => {
      stats = _stats;
    });
  });

  api.onAfterBuild(async ({ stats: buildStats, environments }) => {
    if (buildStats?.hasErrors()) {
      return;
    }
    const fastnode = useFastNode(ctx);
    if (fastnode.options.static) {
      await beforeServer(fastnode, environments);
      await beforeServerBuild(fastnode);
    }
    await afterServerBuild(fastnode, { stats, startTime });
    if (!watch) {
      await fastnode.close();
    }
  });

  api.onCloseBuild(async () => {
    if (watch) {
      ctx.devWatch?.close();
      await useFastNode(ctx).close();
    }
  });
}

async function beforeServer(fastnode: FastNode, environments: Record<string, EnvironmentContext>) {
  await copyPublicAssets(fastnode);
  addClientAssetsDirs(fastnode, environments);
  await prerender(fastnode);
  if (fastnode.options.compressPublicAssets) {
    await compressPublicAssets(fastnode);
  }
}

/** Hashed client assets (`static/` by default) are immutable, missing ones get a `no-store` 404. */
function addClientAssetsDirs(fastnode: FastNode, environments: Record<string, EnvironmentContext>) {
  for (const env of Object.values(environments)) {
    if (env.config.output.target !== "web") {
      continue;
    }
    const { distPath } = env.config.output;
    for (const dir of [distPath.js, distPath.css, distPath.media, distPath.font, distPath.image]) {
      const first = dir?.split("/")[0];
      const base =
        first && relative(fastnode.options.output.publicDir, resolve(env.distPath, first));
      if (base && !base.startsWith("..")) {
        addClientAssetsDir(fastnode, base);
      }
    }
  }
  fastnode.routing.sync();
}
