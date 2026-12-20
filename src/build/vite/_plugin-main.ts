import type { EnvironmentModuleNode, Plugin as VitePlugin } from "vite";
import type { FastNodePluginContext } from "./types.ts";
import { resolve } from "pathe";
import { buildEnvironments } from "./prod.ts";
import { SERVICE_MANIFEST_FILE } from "./services.ts";
import { debug, stringAliases, useFastNode } from "./_plugin-utils.ts";
import { getEngineEnv } from "../../config/env.ts";

export function fastNodeMain(ctx: FastNodePluginContext): VitePlugin {
  return {
    name: "fastnode:main",
    sharedDuringBuild: true,
    apply: (_config, configEnv) => !configEnv.isPreview,

    async config(userConfig, _configEnv) {
      debug("[main] Extending config (appType, resolve, server)");
      if (!ctx.bundlerConfig) {
        throw new Error("Bundler config is not initialized yet!");
      }
      // Keep alias order and never leak `node:` builtins to client builds
      const aliases = Object.entries(ctx.bundlerConfig.base.aliases).filter(
        ([, replacement]) => !replacement.startsWith("node:")
      );
      // Scoped to the `fastnode` environment (not with Vitest): `@khulnasoft/fastnode/*` in dev, so
      // they do not bypass the dev service proxy, and keys the host config maps elsewhere
      const scopeSelfAliases = ctx.fastnode?.options.dev && !ctx._isVitest;
      const hostAliases = ctx._isVitest ? new Map() : stringAliases(userConfig.resolve?.alias);
      const isScoped = ([find, replacement]: [string, string]) =>
        (scopeSelfAliases && /^(?:@[^/]+\/)?fastnode(\/|$)/.test(find)) ||
        (hostAliases.has(find) && hostAliases.get(find) !== replacement);
      ctx._fastNodeEnvAliases = aliases.filter(isScoped).map(([find]) => find);
      // Client assets are served under the base URL of FastNode
      const baseURL = useFastNode(ctx).options.baseURL;
      return {
        ...(userConfig.base === undefined && baseURL !== "/" && { base: baseURL }),
        appType: userConfig.appType || "custom",
        resolve: {
          alias: aliases
            .filter((alias) => !isScoped(alias))
            .map(([find, replacement]) => ({
              find,
              replacement,
            })),
        },
        builder: {
          sharedConfigBuild: true,
        },
        server: {
          port:
            Number.parseInt(getEngineEnv().PORT || "") ||
            (userConfig.server?.port ?? useFastNode(ctx).options.devServer?.port ?? 3000),
          // #3673, disable Vite's `cors` by default as FastNode handles all requests
          ...(userConfig.server?.cors === undefined && { cors: false }),
        },
      };
    },

    configResolved(config) {
      if (ctx._isVitest) {
        return;
      }
      // Aliases added by later `config` hooks take precedence over FastNode's
      const fastNodeAliases = ctx.bundlerConfig!.base.aliases;
      const scoped = new Set(ctx._fastNodeEnvAliases);
      for (const { find, replacement } of config.resolve.alias) {
        if (
          typeof find === "string" &&
          Object.hasOwn(fastNodeAliases, find) &&
          fastNodeAliases[find] !== replacement &&
          !fastNodeAliases[find].startsWith("node:")
        ) {
          scoped.add(find);
        }
      }
      ctx._fastNodeEnvAliases = [...scoped];
    },

    buildApp: {
      order: "post",
      handler(builder) {
        debug("[main] Building environments");
        return buildEnvironments(ctx, builder);
      },
    },

    generateBundle: {
      handler(_options, bundle) {
        const environment = this.environment;
        debug("[main] Generating manifest and entry points for environment:", environment.name);
        const serviceNames = Object.keys(ctx.services);
        const isRegisteredService = serviceNames.includes(environment.name);

        // Find entry point of this service
        let entryFile: string | undefined;
        const serviceEntry =
          isRegisteredService && ctx.services[environment.name]?.entry
            ? resolve(ctx.services[environment.name].entry)
            : undefined;
        for (const [_name, file] of Object.entries(bundle)) {
          if (file.type === "chunk" && isRegisteredService && file.isEntry) {
            if (
              serviceEntry &&
              file.facadeModuleId &&
              resolve(file.facadeModuleId) === serviceEntry
            ) {
              entryFile = file.fileName;
              break;
            }
            // Fallback: use first entry chunk if no facadeModuleId match
            if (entryFile === undefined) {
              entryFile = file.fileName;
            }
          }
        }
        if (isRegisteredService) {
          if (entryFile === undefined) {
            this.error(`No entry point found for service "${this.environment.name}".`);
          }
          ctx._entryPoints![this.environment.name] = entryFile!;
          this.emitFile({
            type: "asset",
            fileName: SERVICE_MANIFEST_FILE,
            source: JSON.stringify({ entry: entryFile }),
          });
        }
      },
    },

    configureServer: async (server) => {
      if (ctx._isVitest) {
        return;
      }
      debug("[main] Configuring dev server");
      const { configureViteDevServer } = await import("./dev.ts");
      return configureViteDevServer(ctx, server);
    },

    // Closing the dev server closes every environment, and each of them runs `closeBundle`.
    // FastNode is shared by all of them, so its `close` hooks run once (#4586). The production
    // build closes FastNode itself (see `prod.ts`).
    closeBundle: {
      order: "post",
      handler() {
        if (!ctx.fastnode?.options.dev) {
          return;
        }
        return (ctx._closePromise ??= ctx.fastnode.close());
      },
    },

    // Invalidate server-only modules and optionally reload the browser
    // see: https://github.com/vitejs/vite/issues/19114
    async hotUpdate({ server, file, modules, timestamp }) {
      const env = this.environment;
      if (env.config.consumer === "client" || ctx._isVitest) {
        return;
      }
      if (ctx.fastnode?.options.vite?.serverReload === false) {
        // Keep the server module graph in sync but opt out of the reload:
        // returning an empty list also suppresses Vite's own `full-reload`,
        // which would otherwise still reach (and reload) the dev worker.
        const invalidated = new Set<EnvironmentModuleNode>();
        for (const mod of modules) {
          env.moduleGraph.invalidateModule(mod, invalidated, timestamp, false);
        }
        return [];
      }
      // Server-only changes send nothing to the browser, so tell open dev error pages to retry.
      if (modules.length > 0) {
        ctx.devApp?.reloadSignal.bump();
      }
      const clientEnvs = Object.values(server.environments).filter(
        (env) => env.config.consumer === "client"
      );
      const serverOnlyModules: EnvironmentModuleNode[] = [];
      const sharedModules: EnvironmentModuleNode[] = [];
      const invalidated = new Set<EnvironmentModuleNode>();
      for (const mod of modules) {
        if (mod.id && !clientEnvs.some((env) => env.moduleGraph.getModuleById(mod.id!))) {
          serverOnlyModules.push(mod);
          env.moduleGraph.invalidateModule(mod, invalidated, timestamp, false);
        } else {
          sharedModules.push(mod);
        }
      }
      if (serverOnlyModules.length > 0) {
        env.hot.send({ type: "full-reload", triggeredBy: file });
        if (sharedModules.length === 0 && serverOnlyModules.some((m) => m.environment !== "ssr")) {
          server.ws.send({ type: "full-reload" });
        }
        return sharedModules;
      }
    },
  };
}
