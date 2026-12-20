import { defu } from "defu";
import { resolve } from "pathe";
import { baseBuildConfig, type BaseBuildConfig } from "../config.ts";
import { getChunkName, libChunksGroup, libManualChunks } from "../chunks.ts";
import { baseBuildPlugins, withBuildPlugins } from "../plugins.ts";
import { assetUrls } from "../plugins/asset-urls.ts";
import { builtinExternals } from "../plugins/builtins.ts";
import { serviceSourcemap } from "../plugins/service-sourcemap.ts";
import { excludeSourcemapSources } from "../plugins/sourcemap.ts";

import type { RolldownConfig, RollupConfig } from "@khulnasoft/fastnode/types";
import type { Plugin as RollupPlugin } from "rollup";
import type { FastNodePluginContext } from "./types.ts";

export const getBundlerConfig = async (
  ctx: FastNodePluginContext
): Promise<{
  base: BaseBuildConfig;
  rollupConfig?: RollupConfig;
  rolldownConfig?: RolldownConfig;
}> => {
  const fastnode = ctx.fastnode!;
  const base = await baseBuildConfig(fastnode);
  const fastNodePlugins = (await baseBuildPlugins(fastnode, base)).filter(
    // Vitest externalizes dependencies itself and cannot load the `file://` ids of `fastnode:externals` (#5109)
    (plugin) => plugin && !(ctx._isVitest && plugin.name === "fastnode:externals")
  ) as RollupPlugin[];
  // Emitted files are read from the filesystem, which worker runtimes do not have.
  // Not in dev: the module runner evaluates modules from their original location.
  // `build.emitAssets` is enabled for them (`env.ts`): other assets are still dropped
  if (fastnode.options.node && !fastnode.options.dev) {
    fastNodePlugins.push(await assetUrls(fastnode, { dropOtherAssets: true }));
  }

  if (fastnode.options.sourcemap && !fastnode.options.dev) {
    fastNodePlugins.push(serviceSourcemap(resolve(fastnode.options.buildDir, "vite/services")));
  }

  const commonConfig = {
    input: fastnode.options.entry,
    external: [...base.env.external],
    onwarn(warning, warn) {
      if (!base.ignoreWarningCodes.has(warning.code || "")) {
        warn(warning);
      }
    },
    output: {
      dir: fastnode.options.output.serverDir,
      format: "esm",
      entryFileNames: "index.mjs",
      chunkFileNames: (chunk: { name: string; moduleIds: string[] }) =>
        getChunkName(chunk, fastnode),
      inlineDynamicImports: fastnode.options.inlineDynamicImports,
      sourcemapIgnoreList: (id) => id.includes("node_modules"),
    },
  } satisfies RollupConfig & RolldownConfig;

  if (ctx._isRolldown) {
    // Rolldown
    // Bundled `require()` of builtins only needs rewriting in production builds for non-node runtimes
    const builtinsPlugin =
      !fastnode.options.node &&
      !fastnode.options.dev &&
      builtinExternals(base.env, { node: false });
    const rolldownConfig: RolldownConfig = defu(
      {
        transform: {
          inject: base.env.inject as Record<string, string>,
        },
        output: {
          minifyInternalExports: false,
          // fastnode:sourcemap removes `sourcesContent` from production maps, so don't generate it.
          // `undefined` otherwise, so a user's `rolldownConfig.output.sourcemapExcludeSources`
          // still applies (defu gives this object priority)
          sourcemapExcludeSources: excludeSourcemapSources(fastnode) || undefined,
          codeSplitting: {
            groups: [libChunksGroup(fastnode)],
          },
        },
      } satisfies RolldownConfig,
      fastnode.options.rolldownConfig,
      fastnode.options.rollupConfig as RolldownConfig, // Added for backward compatibility
      {
        ...commonConfig,
        // Left to `fastnode:builtins` (Rolldown checks `external` before plugins)
        external: builtinsPlugin ? [] : commonConfig.external,
        plugins: await withBuildPlugins(fastnode, [builtinsPlugin, ...fastNodePlugins]),
      } satisfies RolldownConfig
    );

    const outputConfig = rolldownConfig.output!;
    if (outputConfig.inlineDynamicImports || outputConfig.format === ("iife" as string)) {
      outputConfig.codeSplitting = false;
    }
    // `inlineDynamicImports` is deprecated in favor of `codeSplitting: false`
    delete outputConfig.inlineDynamicImports;

    return { base, rolldownConfig };
  } else {
    // Rollup
    const inject = (
      (await import("@rollup/plugin-inject")) as unknown as typeof import("@rollup/plugin-inject")
    ).default;
    const alias = (
      (await import("@rollup/plugin-alias")) as unknown as typeof import("@rollup/plugin-alias")
    ).default;

    const rollupConfig: RollupConfig = defu(
      {
        output: {
          sourcemapExcludeSources: true,
          generatedCode: {
            constBindings: true,
          },
          manualChunks: libManualChunks,
        },
      } satisfies RollupConfig,
      fastnode.options.rolldownConfig as RollupConfig, // Added for backward compatibility
      fastnode.options.rollupConfig,
      {
        ...commonConfig,
        plugins: await withBuildPlugins(fastnode, [
          ...(Object.keys(base.env.inject).length > 0 ? [inject(base.env.inject)] : []),
          alias({ entries: base.aliases }),
          ...fastNodePlugins,
        ]),
      }
    );

    const outputConfig = rollupConfig.output!;
    // Same default as the rollup builder.
    outputConfig.importAttributesKey ??= "with";
    if (outputConfig.inlineDynamicImports || outputConfig.format === ("iife" as string)) {
      delete outputConfig.manualChunks;
    }

    return { base, rollupConfig };
  }
};
