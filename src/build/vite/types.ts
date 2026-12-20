import type { TransformResult, Plugin as VitePlugin } from "vite";
import type { getBundlerConfig } from "./bundler.ts";
import type {
  FastNode,
  FastNodeConfig,
  FastNodeModule,
  FastNodeServiceConfig,
} from "@khulnasoft/fastnode/types";
import type { RunnerManager } from "env-runner";
import type { FastNodeDevApp } from "../../dev/app.ts";
import type { AssetsImportState } from "./_assets.ts";

export type { ViteServiceConfig } from "@khulnasoft/fastnode/types";

declare module "vite" {
  interface UserConfig {
    /**
     * FastNode Vite Plugin options.
     */
    fastnode?: FastNodeConfig;
  }

  interface Plugin {
    fastnode?: FastNodeModule;
  }
}

export interface FastNodePluginConfig extends FastNodeConfig {
  /**
   * Existing FastNode instance to use instead of creating one (for frameworks that create FastNode themselves).
   */
  _fastnode?: FastNode;
}

/**
 * API of the `fastnode` Vite plugin, for frameworks building on FastNode:
 * `config.plugins.find((p) => p.name === "fastnode")?.api`.
 */
export interface FastNodeVitePluginAPI {
  /**
   * The FastNode instance, available once the Vite `config` hook of FastNode has run.
   *
   * In development, `fastnode.routing.hasRoute(method, url)` also matches dev handlers, dev proxies
   * and public asset dirs without fallthrough, and never matches what the Vite dev server serves
   * itself (`/@vite/`, `/@fs/` and `/@id/` paths, middleware mounted on a route).
   */
  readonly fastnode: FastNode | undefined;
}

export interface FastNodePluginContext {
  fastnode?: FastNode;
  pluginConfig: FastNodePluginConfig;
  bundlerConfig?: Awaited<ReturnType<typeof getBundlerConfig>>;
  devApp?: FastNodeDevApp;
  services: Record<string, FastNodeServiceConfig>;

  _isRolldown?: boolean;
  _isVitest?: boolean;
  _initialized?: boolean;
  _viteVersionChecked?: boolean;
  _envRunner?: RunnerManager;
  _closingEnvRunner?: boolean;
  _closePromise?: Promise<void>;
  _initPromise?: Promise<RunnerManager>;
  _viteEnvs?: Map<string, string>;
  _transformRequest?: (id: string) => Promise<TransformResult | null | undefined>;
  _publicDistDir?: string;
  _entryPoints: Record<string, string>;
  _pluginModules?: VitePlugin[];
  _fastNodeEnvAliases?: string[];
  _assetsImport?: AssetsImportState;
}
