import type { RsbuildPlugin } from "@rsbuild/core";
import type { FastNode, FastNodeConfig } from "@khulnasoft/fastnode/types";
import type { FastNodeRsbuildContext } from "./_context.ts";
import { resolveModulePath } from "exsolve";
import { createFastNode } from "../../builder.ts";
import { baseConfig, configureEnvironments, fastNodeRspackConfig, FASTNODE_ENV } from "./_env.ts";
import { setupDevServer } from "./_dev.ts";
import { setupBuild } from "./_prod.ts";
import { setupPreview } from "./_preview.ts";
import { setupClientOutputs } from "./_client.ts";
import { setupAssetsImport } from "./_assets.ts";

export interface FastNodeRsbuildPluginConfig extends FastNodeConfig {
  /**
   * Existing FastNode instance to use instead of creating one (for frameworks that create FastNode themselves).
   */
  _fastnode?: FastNode;
}

/**
 * API exposed by the `fastnode` Rsbuild plugin, for frameworks building on FastNode:
 * `api.useExposed<FastNodeRsbuildPluginAPI>("fastnode")`.
 */
export interface FastNodeRsbuildPluginAPI {
  /**
   * The FastNode instance, available once the `modifyRsbuildConfig` hook of FastNode has run.
   *
   * In development, `fastnode.routing.hasRoute(method, url)` also matches dev handlers, dev proxies
   * and public asset dirs without fallthrough.
   */
  readonly fastnode: FastNode | undefined;
}

/**
 * Rsbuild plugin adding a `fastnode` environment to the Rsbuild app, building the FastNode server with
 * the (experimental) `rspack` builder config.
 */
export function fastnode(pluginConfig: FastNodeRsbuildPluginConfig = {}): RsbuildPlugin {
  return {
    name: "fastnode",
    apply: (_config, { action }) => action === "dev" || action === "build" || action === "preview",
    setup(api) {
      if (api.context.action === "preview") {
        return setupPreview(api);
      }
      const ctx: FastNodeRsbuildContext = {
        dev: api.context.action === "dev",
        clientEnvs: [],
        runtimeIds: new Set(),
      };

      api.expose<FastNodeRsbuildPluginAPI>("fastnode", {
        get fastnode() {
          return ctx.fastnode;
        },
      });

      // FastNode is initialized first, so that other plugins see the base URL
      api.modifyRsbuildConfig({
        order: "pre",
        async handler(config, utils) {
          const original = api.getRsbuildConfig("original");
          ctx.fastnode ??=
            pluginConfig._fastnode ||
            (await initFastNode(api.context.rootPath, pluginConfig, {
              dev: ctx.dev,
              baseURL: original.server?.base,
            }));
          return utils.mergeRsbuildConfig(config, baseConfig(ctx.fastnode, original));
        },
      });

      // Environments are configured last, including the ones added by other plugins
      api.modifyRsbuildConfig({
        order: "post",
        handler: (config, utils) => configureEnvironments(ctx, config, utils),
      });

      api.modifyRspackConfig(async (config, utils) => {
        if (utils.environment.name === FASTNODE_ENV) {
          // `rspack` has all the exports of `@rspack/core`
          return fastNodeRspackConfig(
            ctx,
            config,
            utils.rspack as unknown as typeof import("@rspack/core")
          );
        }
      });

      api.onAfterCreateCompiler(({ compiler }) => {
        const compilers = "compilers" in compiler ? compiler.compilers : [compiler];
        ctx.compiler = compilers.find((c) => c.name === FASTNODE_ENV);
        ctx.compilers = compilers.filter((c) => c.name !== FASTNODE_ENV);
        setupClientOutputs(ctx);
        setupAssetsImport(ctx, compilers);
      });

      if (ctx.dev) {
        setupDevServer(api, ctx);
      } else {
        setupBuild(api, ctx);
      }
    },
  };
}

async function initFastNode(
  rootDir: string,
  pluginConfig: FastNodeRsbuildPluginConfig,
  { dev, baseURL }: { dev: boolean; baseURL?: string }
) {
  const { _fastnode, ...userConfig } = pluginConfig;
  // The base of the Rsbuild server is the base URL of FastNode
  const fastNodeConfig: FastNodeConfig = {
    rootDir,
    builder: "rspack",
    ...(baseURL ? { baseURL } : {}),
    ...userConfig,
    dev,
  };
  // Builds outside of Rsbuild (prerenderer) use the Rspack version of Rsbuild too
  const rspackPath = resolveRsbuildRspack(fastNodeConfig.rootDir!);
  if (rspackPath && !fastNodeConfig.deps?.paths?.["@rspack/core"]) {
    fastNodeConfig.deps = {
      ...fastNodeConfig.deps,
      paths: { ...fastNodeConfig.deps?.paths, "@rspack/core": rspackPath },
    };
  }
  return createFastNode(fastNodeConfig);
}

function resolveRsbuildRspack(rootDir: string): string | undefined {
  const rsbuildPath = resolveModulePath("@rsbuild/core", { from: `${rootDir}/`, try: true });
  if (rsbuildPath) {
    return resolveModulePath("@rspack/core", { from: rsbuildPath, try: true });
  }
}
