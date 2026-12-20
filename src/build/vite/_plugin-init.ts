import type { ConfigEnv, UserConfig, Plugin as VitePlugin } from "vite";
import type { FastNodePluginContext } from "./types.ts";
import { resolve } from "pathe";
import { createFastNode } from "../../builder.ts";
import { installModules } from "../../core/module.ts";
import { getBundlerConfig } from "./bundler.ts";
import { initEnvRunner, closeEnvRunner } from "./env.ts";
import { mergeConfig } from "../../config/_merge.ts";
import { FastNodeDefaults } from "../../config/defaults.ts";
import { prettyPath } from "../../utils/fs.ts";
import { FastNodeDevApp } from "../../dev/app.ts";
import type { FastNodeConfig } from "@khulnasoft/fastnode/types";
import { viteServiceLoader } from "./services.ts";
import { checkServerEntry, findSSREntry } from "../services.ts";
import { resolveServiceEntry, resolveServices } from "../../config/resolvers/services.ts";
import { setRunningVite } from "./_import.ts";
import { isVitest } from "./vitest.ts";
import {
  applyInlineViteOptions,
  checkViteVersion,
  debug,
  flattenPlugins,
  getEntry,
  getPathBase,
  fastNodeEnvAliases,
  useFastNode,
} from "./_plugin-utils.ts";
import { getEngineEnv } from "../../config/env.ts";

export function fastNodeInit(ctx: FastNodePluginContext): VitePlugin {
  return {
    name: "fastnode:init",
    sharedDuringBuild: true,
    apply: (_config, configEnv) => !configEnv.isPreview,

    async config(config, configEnv) {
      ctx._isRolldown = !!(this.meta as Record<string, string>).rolldownVersion;
      if (!ctx._initialized) {
        debug("[init] Initializing fastnode");
        ctx._initialized = true;
        ctx._isVitest = isVitest(config);
        await setupFastNodeContext(ctx, configEnv, config);
      }
    },

    async configResolved(config) {
      setRunningVite(useFastNode(ctx), config);
      // Inline plugins are reused on `server.restart()`
      if (config.command === "serve" && !ctx._viteVersionChecked) {
        ctx._viteVersionChecked = true;
        await checkViteVersion(ctx, this.meta.viteVersion);
      }
      // Vite resolves its plugin list *before* running config hooks, so a plugin added by
      // another plugin's `config` hook is discovered by FastNode but silently ignored by Vite.
      for (const plugin of ctx._pluginModules || []) {
        if (!config.plugins.some((p) => p === plugin || p.fastnode === plugin.fastnode)) {
          useFastNode(ctx).logger.warn(
            `Vite plugin \`${plugin.name}\` registers a FastNode module but is not applied by Vite. ` +
              `Plugins added from a \`config\` hook are ignored by Vite; add it to \`plugins\` instead.`
          );
        }
      }
    },

    applyToEnvironment(env) {
      if (env.name !== "fastnode") {
        return;
      }
      const plugins: VitePlugin[] = [];
      if (ctx._fastNodeEnvAliases?.length) {
        plugins.push(fastNodeEnvAliases(ctx.bundlerConfig!.base.aliases, ctx._fastNodeEnvAliases));
      }
      if (ctx.fastnode?.options.dev) {
        debug("[init] Adding rollup plugins for dev");
        plugins.push(
          ...((ctx.bundlerConfig?.rolldownConfig?.plugins as VitePlugin[]) ||
            (ctx.bundlerConfig?.rollupConfig?.plugins as VitePlugin[]) ||
            [])
        );
      }
      if (plugins.length > 0) {
        return plugins;
      }
    },
  };
}

async function setupFastNodeContext(
  ctx: FastNodePluginContext,
  configEnv: ConfigEnv,
  userConfig: UserConfig
) {
  // When using `fastnode build`, a pre-initialized fastnode instance is provided
  const providedFastNode = ctx.pluginConfig._fastnode;

  // FastNode config overrides
  const fastNodeConfig: FastNodeConfig = {
    dev: configEnv.command === "serve",
    builder: "vite",
    rootDir: userConfig.root,
    ...mergeConfig(ctx.pluginConfig, userConfig.fastnode),
  };

  // Register FastNode modules from Vite plugins
  ctx._pluginModules = (await flattenPlugins(userConfig, configEnv)).filter((p) => p.fastnode);
  const pluginModules = ctx._pluginModules.map((p) => p.fastnode!);
  fastNodeConfig.modules = [...(fastNodeConfig.modules || []), ...pluginModules];

  // Inline `vite.services` (alias) take precedence over `services` of the config file
  if (fastNodeConfig.vite?.services) {
    fastNodeConfig.services = { ...fastNodeConfig.vite.services, ...fastNodeConfig.services };
  }

  if (providedFastNode) {
    applyInlineViteOptions(providedFastNode, fastNodeConfig);
  }

  // @see https://vite.dev/guide/env-and-mode#env-files
  const dotenvFileNames = [".env", ".env.local"];
  if (configEnv.mode) {
    dotenvFileNames.push(`.env.${configEnv.mode}`, `.env.${configEnv.mode}.local`);
  }

  // Initialize a new FastNode instance (a Vite `base` path is the default base URL)
  // Vitest resets the Vite `base` to `/`, so it is not used there
  const viteBase = ctx._isVitest ? undefined : getPathBase(userConfig.base);
  ctx.fastnode =
    providedFastNode ||
    (await createFastNode(fastNodeConfig, {
      dotenv: { fileName: dotenvFileNames },
      ...(viteBase && {
        c12: {
          defaults: {
            ...FastNodeDefaults,
            baseURL: getEngineEnv().FASTNODE_APP_BASE_URL || viteBase,
          },
        },
      }),
    }));

  // Install Vite plugin modules on the provided instance (`fastnode build`)
  if (providedFastNode && pluginModules.length > 0) {
    providedFastNode.options.modules = fastNodeConfig.modules;
    await installModules(providedFastNode, pluginModules);
  }

  // Page template context (the page HTML and the SSR outlet are set by dev and build)
  ctx.fastnode._pageTemplate = {
    context: [{ from: "@khulnasoft/fastnode/vite/runtime", name: "fetchViteEnv" }],
  };

  // Services (from config, modules and registered server environments) are built by Vite.
  // The `vite.services` alias is merged after modules ran (`services` take precedence).
  const { options } = ctx.fastnode;
  options.services = resolveServices(options, { ...options.vite?.services, ...options.services });
  ctx.services = options.services;
  ctx.fastnode._serviceLoader = (name) => viteServiceLoader(ctx, name);

  // Config ssr env as a fetchable ssr service
  if (!ctx.services.ssr) {
    const userSsrEnv = userConfig.environments?.ssr;
    // Vitest always defines an `ssr` environment (without an entry) for its own use
    const userSsrInput =
      userSsrEnv?.build?.rolldownOptions?.input ?? userSsrEnv?.build?.rollupOptions?.input;
    if (userSsrEnv === undefined || (ctx._isVitest && !userSsrInput)) {
      const ssrEntry = findSSREntry(ctx.fastnode);
      if (ssrEntry) {
        ctx.services.ssr = { entry: ssrEntry };
        ctx.fastnode!.logger.info(`Using \`${prettyPath(ssrEntry)}\` as vite ssr entry.`);
      }
    } else {
      const ssrEntry = getEntry(userSsrInput);
      if (typeof ssrEntry === "string") {
        ctx.services.ssr = { entry: resolveServiceEntry(ctx.fastnode.options, ssrEntry) };
      }
    }
  }
  checkServerEntry(ctx.fastnode);

  // Determine default Vite dist directory
  const publicDistDir = (ctx._publicDistDir =
    userConfig.build?.outDir || resolve(ctx.fastnode.options.buildDir, "vite/public"));
  ctx.fastnode.options.publicAssets.push({
    dir: publicDistDir,
    maxAge: 0,
    baseURL: "/",
    fallthrough: true,
  });

  // Vitest runs test files in its own Node.js workers, so hooks must not set up another runner
  if (ctx._isVitest) {
    ctx.fastnode.options.devServer.runner = "node-worker";
  }

  // Call build:before hook **before resolving rollup config** for compatibility
  await ctx.fastnode.hooks.callHook("build:before", ctx.fastnode);

  // Resolve common rollup options
  ctx.bundlerConfig = await getBundlerConfig(ctx);

  // Call build:config hook to allow modifying the bundler config
  await ctx.fastnode.hooks.callHook(
    "build:config",
    ctx.fastnode,
    ctx.bundlerConfig.rollupConfig
      ? { builder: "vite", rollup: ctx.bundlerConfig.rollupConfig }
      : { builder: "vite", rolldown: ctx.bundlerConfig.rolldownConfig! }
  );

  // Attach fastnode.fetch to the dev env runner (started lazily, not when resolving config)
  if (ctx.fastnode.options.dev && !ctx._isVitest) {
    ctx.fastnode.fetch = async (req) => (await initEnvRunner(ctx)).fetch(req);
  }

  // Create dev app
  if (ctx.fastnode.options.dev && !ctx._isVitest && !ctx.devApp) {
    ctx.devApp = new FastNodeDevApp(ctx.fastnode);
  }

  // Cleanup resources after close {
  ctx.fastnode.hooks.hook("close", async () => {
    await closeEnvRunner(ctx);
  });
}
