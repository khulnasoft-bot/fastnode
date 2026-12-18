import type { EnvRunnerData, EnvRunnerPluginOption } from "env-runner";
import type { FastNodeConfig } from "./config/index.ts";
import type { FastNode } from "./fastnode.ts";
import type { PrerenderRoute } from "./prerender.ts";
import type { FastNodeBuildConfig, RollupConfig } from "./build.ts";

type HookResult = void | Promise<void>;

export interface FastNodeHooks {
  "build:before": (fastnode: FastNode) => HookResult;
  /**
   * Called after the bundler config is resolved, right before bundling. Last chance to modify it.
   *
   * The config is passed as `{ builder, rollup }`, `{ builder, rolldown }`, `{ builder, rspack }` or `{ builder, bun }`,
   * depending on the builder and bundler in use.
   */
  "build:config": (fastnode: FastNode, config: FastNodeBuildConfig) => HookResult;
  "vite:compile:before": (fastnode: FastNode) => HookResult;
  compiled: (fastnode: FastNode) => HookResult;
  "dev:reload": (payload?: {
    entry?: string;
    workerData?: EnvRunnerData;
    /** Host-side env-runner plugins for the dev runner. */
    plugins?: EnvRunnerPluginOption[];
  }) => HookResult;
  "dev:start": () => HookResult;
  "dev:error": (cause?: unknown) => HookResult;
  /** Called when the FastNode config is hot-reloaded to rebuild the server. */
  "build:reload": () => HookResult;
  restart: () => HookResult;
  close: () => HookResult;
  // Prerender
  "prerender:routes": (routes: Set<string>) => HookResult;
  "prerender:config": (config: FastNodeConfig) => HookResult;
  "prerender:init": (prerenderer: FastNode) => HookResult;
  "prerender:generate": (route: PrerenderRoute, fastnode: FastNode) => HookResult;
  "prerender:route": (route: PrerenderRoute) => HookResult;
  "prerender:done": (result: {
    prerenderedRoutes: PrerenderRoute[];
    failedRoutes: PrerenderRoute[];
  }) => HookResult;

  /** @deprecated Use `build:config` (the config is passed as `{ rollup }` or `{ rolldown }`). */
  "rollup:before": (fastnode: FastNode, config: RollupConfig) => HookResult;
  /** @deprecated Use `build:reload`. */
  "rollup:reload": () => HookResult;
}
