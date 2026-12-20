import type { ConfigWatcher, ResolvedConfig } from "c12";
import type { CompatibilityDates } from "compatx";
import type { LogLevel } from "../_consola.ts";
import type { PresetName } from "../../presets/index.ts";
import type { FastNode } from "../fastnode.ts";
import type { FastNodeConfig, FastNodeConfigLayer } from "./fastnode-config.ts";
import type { FastNodeRuntimeConfig } from "./shared.ts";

export interface FastNodeCoreOptions {
  _config: FastNodeConfig;
  _c12: ResolvedConfig<FastNodeConfig> | ConfigWatcher<FastNodeConfig>;
  _cli?: {
    command?: string;
  };

  /**
   * Resolved config layers, ordered from highest to lowest priority.
   *
   * The first layer is always the project root. It is followed by layers
   * added with `extends` (local directories, config files, npm packages, or
   * remote sources). Presets and inline config overrides are not included.
   */
  layers: FastNodeConfigLayer[];

  /**
   * Opt-in date for deployment provider and runtime compatibility features.
   *
   * Providers introduce new features that FastNode presets can leverage, but
   * some need to be explicitly opted into. Set to the latest tested date
   * in `YYYY-MM-DD` format.
   *
   * @default "latest"
   * @see https://fastnode.khulnasoft.com/config/general#compatibilitydate
   */
  compatibilityDate: CompatibilityDates;

  /**
   * Enables debugging fastnode (build time) hooks in the console.
   *
   * @see https://fastnode.khulnasoft.com/config/general#debug
   */
  debug: boolean;

  /**
   * Deployment preset name.
   *
   * Determines how the production bundle is built and optimized for a
   * specific hosting provider or runtime. Auto-detected in known
   * environments when not set. Use the `FASTNODE_PRESET` environment
   * variable as an alternative.
   *
   * @see https://fastnode.khulnasoft.com/config/general#preset
   */
  preset: PresetName;

  /**
   * Disable the server build and only output prerendered static assets.
   *
   * When `true`, the server bundle is skipped entirely and only the public directory is produced.
   * Typically used by the `static` preset and its derivatives (e.g., `github-pages`, `vercel-static`).
   *
   * Note: This does not enable prerendering on its own — configure `prerender` options separately.
   *
   * @see https://fastnode.khulnasoft.com/config/general#static
   */
  static: boolean;

  /**
   * Log verbosity level.
   *
   * Defaults to `3`, or `1` when a testing environment is detected.
   *
   * @see https://fastnode.khulnasoft.com/config/general#loglevel
   * @see https://github.com/unjs/consola
   */
  logLevel: LogLevel;

  /**
   * Server runtime configuration accessible via `useRuntimeConfig()`.
   *
   * Values can be overridden at runtime using environment variables with
   * the `FASTNODE_` prefix. An alternative prefix can be configured via
   * `runtimeConfig.fastnode.envPrefix` or `FASTNODE_ENV_PREFIX`.
   *
   * **Note:** The `fastnode` namespace is reserved for internal use.
   *
   * @example
   * ```ts
   * runtimeConfig: {
   *   apiSecret: "default-secret", // override with FASTNODE_API_SECRET
   * }
   * ```
   *
   * @see https://fastnode.khulnasoft.com/config/general#runtimeconfig
   */
  runtimeConfig: FastNodeRuntimeConfig;

  /**
   * Project workspace root directory.
   *
   * Auto-detected from the workspace (e.g. pnpm workspace) when not set.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#workspacedir
   */
  workspaceDir: string;

  /**
   * Project main root directory.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#rootdir
   */
  rootDir: string;

  /**
   * Server directory for scanning `api/`, `routes/`, `plugins/`, `utils/`,
   * `middleware/`, `modules/`, and `tasks/` folders.
   *
   * Set to `false` to disable automatic directory scanning, `"./"` to use
   * the root directory, or `"./server"` to use a `server/` subdirectory.
   *
   * @default false
   * @see https://fastnode.khulnasoft.com/config/directories#serverdir
   */
  serverDir: string | false;

  /**
   * Additional directories to scan and auto-register files such as API
   * route handlers.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#scandirs
   */
  scanDirs: string[];

  /**
   * Directory name to scan for API route handlers.
   *
   * @default "api"
   * @see https://fastnode.khulnasoft.com/config/directories#apidir
   */
  apiDir: string;

  /**
   * Directory name to scan for route handlers.
   *
   * @default "routes"
   * @see https://fastnode.khulnasoft.com/config/directories#routesdir
   */
  routesDir: string;

  /**
   * FastNode's temporary working directory for build-related files.
   *
   * @default "node_modules/.fastnode"
   * @see https://fastnode.khulnasoft.com/config/directories#builddir
   */
  buildDir: string;

  /**
   * Output directories for the production bundle.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#output
   */
  output: {
    /** Production output root directory. */
    dir: string;
    /** Server bundle output directory. */
    serverDir: string;
    /** Public/static assets output directory. */
    publicDir: string;
  };

  /**
   * Directory (relative to the served base) for generated build assets.
   *
   * Applied as the bundler `assetsDir` for client and SSR environments, so
   * generated assets are emitted and referenced under this path. Presets can
   * use it to relocate content-addressed assets (e.g. Vercel immutable static
   * files under `_vercel/immutable`).
   */
  buildAssetsDir?: string;

  /** @deprecated Migrate to `serverDir`. */
  srcDir: string;
}
