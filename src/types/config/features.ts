import type { UnwasmPluginOptions } from "unwasm/plugin";
import type { FastNodeCacheConfig } from "../cache.ts";
import type { DatabaseConnectionConfigs } from "../database.ts";
import type { FastNodeModuleInput } from "../module.ts";
import type { FastNode } from "../fastnode.ts";
import type { FastNodeOpenAPIConfig } from "../openapi.ts";
import type { KVMounts } from "../storage.ts";
import type {
  CompressOptions,
  PublicAssetDir,
  ServerAssetDir,
  TracingChannelOptions,
} from "./shared.ts";

export interface FastNodeFeaturesOptions {
  /**
   * KV storage mount configuration.
   *
   * Keys are mount-point paths; values specify the unstorage driver and
   * its options.
   *
   * @see https://fastnode.khulnasoft.com/config/storage#kv
   * @see https://fastnode.khulnasoft.com/docs/storage
   */
  kv: KVMounts;

  /** @deprecated Migrate to `kv`. */
  storage: KVMounts;

  /** @deprecated Migrate to `kv` inside `$development` (and `$prerender`) config. */
  devStorage: KVMounts;

  /**
   * Cache storage and global default options for cached functions, cached handlers
   * and `cache` route rules.
   *
   * @see https://fastnode.khulnasoft.com/config/storage#cache
   * @see https://fastnode.khulnasoft.com/docs/cache
   */
  cache: FastNodeCacheConfig;

  /**
   * Database connection configurations.
   *
   * Requires `experimental.database: true`.
   *
   * @see https://fastnode.khulnasoft.com/config/storage#database
   * @see https://fastnode.khulnasoft.com/docs/database
   */
  database: DatabaseConnectionConfigs;

  /**
   * Database connection overrides for development mode.
   *
   * @see https://fastnode.khulnasoft.com/config/storage#devdatabase
   * @see https://fastnode.khulnasoft.com/docs/database
   */
  devDatabase: DatabaseConnectionConfigs;

  /**
   * Server-side rendering entry configuration.
   *
   * Points to the main render handler (the file should export an event
   * handler as default). Set to `false` to disable.
   *
   * @see https://fastnode.khulnasoft.com/config/features#renderer
   * @see https://fastnode.khulnasoft.com/docs/renderer
   */
  renderer?: { handler?: string; static?: boolean; template?: string };

  /**
   * Routes that should be server-side rendered.
   */
  ssrRoutes: string[];

  /**
   * Include a static asset handler in the server bundle to serve public assets.
   *
   * - `true` or `"node"` — read assets from the filesystem using Node.js `fs`.
   * - `"inline"` — base64-encode assets directly into the server bundle.
   * - `false` — do not serve static assets from the server (rely on a CDN or reverse proxy).
   *
   * Most self-hosted presets (e.g. `node-server`, `bun`) enable this by default.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#servestatic
   */
  serveStatic: boolean | "node" | "inline";

  /**
   * Disable the public output directory entirely.
   *
   * Skips preparing the `.output/public` directory, copying public
   * assets, and prerendering routes.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#nopublicdir
   */
  noPublicDir: boolean;
  tracingChannel?: undefined | TracingChannelOptions;

  /**
   * Build manifest options.
   */ manifest?: {
    /** Custom deployment identifier included in the build manifest. */
    deploymentId?: string;
  };

  /**
   * Built-in feature flags.
   *
   * @see https://fastnode.khulnasoft.com/config/features#features
   */
  features: {
    /**
     * Enable runtime hooks for request and response.
     *
     * By default this feature will be enabled if there is at least one fastnode plugin.
     */
    runtimeHooks?: boolean;

    /**
     * Enable WebSocket support.
     */
    websocket?: boolean;

    /**
     * Replace the global `Response` with srvx `FastResponse`, so that
     * `new Response()` skips the native Response overhead in Node.js.
     *
     * Enabled by default when `node` is `true`.
     */
    fastResponse?: boolean;
  };

  /**
   * Native wasm compatibility/bundling support configuration.
   *
   * Set to `false` to disable.
   *
   * @see https://fastnode.khulnasoft.com/config/features#wasm
   * @see https://github.com/unjs/unwasm
   */
  wasm?: false | UnwasmPluginOptions;

  /**
   * OpenAPI specification generation and UI configuration.
   *
   * @see https://fastnode.khulnasoft.com/config/features#openapi
   * @see https://fastnode.khulnasoft.com/docs/openapi
   */
  openAPI?: FastNodeOpenAPIConfig;

  /**
   * Experimental feature flags.
   *
   * These features are not yet stable and may change in future releases.
   *
   * @see https://fastnode.khulnasoft.com/config/features#experimental
   */
  experimental: {
    /**
     * Enable experimental OpenAPI support
     *
     * @see https://fastnode.khulnasoft.com/docs/openapi
     */
    openAPI?: boolean;
    /**
     * See https://github.com/microsoft/TypeScript/pull/51669
     */
    typescriptBundlerResolution?: boolean;
    /**
     * Enable native async context support for useRequest()
     */
    asyncContext?: boolean;
    /**
     * Set to `false` to disable sourcemap minification in production builds.
     *
     * Sourcemap minification is enabled by default when `sourcemap` is on.
     */
    sourcemapMinify?: false;
    /**
     * Set to `false` to disable entries-aware library chunks (Rolldown and Vite builders).
     *
     * By default, each `node_modules` package chunk is split by the entries (main entry and lazy
     * route handlers) that use it, so startup does not load code that only lazy routes need.
     * Disabling it produces fewer, larger library chunks.
     */
    entriesAwareLibChunks?: false;
    /**
     * Allow env expansion in runtime config
     *
     * @see https://github.com/khulnasoft-bot/fastnode/pull/2043
     */
    envExpansion?: boolean;
    /**
     * Enable WebSocket upgrade support
     *
     * @deprecated Use `features.websocket` instead.
     */
    websocket?: boolean;
    /**
     * Enable experimental Database support
     *
     * @see https://fastnode.khulnasoft.com/docs/database
     */
    database?: boolean;
    /**
     * Enable experimental Tasks support
     *
     * @see https://fastnode.khulnasoft.com/docs/tasks
     */
    tasks?: boolean;

    /**
     * Log FastNode tracing-channel spans to the console.
     *
     * Enables a built-in, dependency-free telemetry sink that `console.log`s
     * each completed span (h3, srvx, unstorage, db0, …). Requires `tracingChannel`
     * to be enabled.
     */
    tracingLogger?: boolean;
  };

  /**
   * Server-side asset directories bundled at build time.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#serverassets
   * @see https://fastnode.khulnasoft.com/docs/assets#server-assets
   */
  serverAssets: ServerAssetDir[];

  /**
   * Public asset directories served in development and bundled in production.
   *
   * A `public/` directory is added by default when detected.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#publicassets
   * @see https://fastnode.khulnasoft.com/docs/assets
   */
  publicAssets: PublicAssetDir[];

  /**
   * FastNode modules to extend behavior during initialization.
   *
   * Accepts module path strings, {@link FastNodeModule} objects, or bare setup functions.
   *
   * @see https://fastnode.khulnasoft.com/config/features#modules
   */
  modules?: FastNodeModuleInput[];

  /**
   * Paths to FastNode runtime plugins.
   *
   * Plugins in the `plugins/` directory are auto-registered.
   *
   * @see https://fastnode.khulnasoft.com/config/features#plugins
   * @see https://fastnode.khulnasoft.com/docs/plugins
   */
  plugins: string[];

  /**
   * Task definitions.
   *
   * Each key is a task name with a `handler` path and optional `description`.
   *
   * @example
   * ```ts
   * tasks: {
   *   "db:migrate": {
   *     handler: "./tasks/db-migrate",
   *     description: "Run database migrations",
   *   },
   * }
   * ```
   *
   * @see https://fastnode.khulnasoft.com/config/features#tasks
   * @see https://fastnode.khulnasoft.com/docs/tasks
   */
  tasks: { [name: string]: { handler?: string; description?: string } };

  /**
   * Map of cron expressions to task name(s).
   *
   * @example
   * ```ts
   * scheduledTasks: {
   *   "0 * * * *": "cleanup:temp",
   *   "*​/5 * * * *": ["health:check", "metrics:collect"],
   * }
   * ```
   *
   * @see https://fastnode.khulnasoft.com/config/features#scheduledtasks
   * @see https://fastnode.khulnasoft.com/docs/tasks
   */
  scheduledTasks: { [cron: string]: string | string[] };

  /**
   * Scheduler options for `scheduledTasks`.
   *
   * @see https://fastnode.khulnasoft.com/config/features#scheduler
   */
  scheduler: {
    /**
     * Run `scheduledTasks` in-process with the built-in cron runner, in presets that use it
     * (`dev`, `node_*`, `bun` and `deno_server`).
     *
     * Set to `false` when something else invokes the scheduled tasks, such as a system cron.
     * The tasks stay registered, so `runCronTasks()` and the `/_fastnode/tasks` dev route keep
     * working. Platform schedules (Cloudflare Cron Triggers, Vercel Cron Jobs) are not affected.
     *
     * @default true
     */
    runner?: boolean;
  };

  /**
   * Virtual module definitions.
   *
   * A map from dynamic virtual import names to their contents or an async
   * function that returns them.
   *
   * @see https://fastnode.khulnasoft.com/config/features#virtual
   */
  virtual: Record<string, string | (() => string | Promise<string>)>;

  /**
   * Pre-compress public assets and prerendered routes.
   *
   * Generates gzip and brotli (and zstd when available)
   * variants of compressible assets larger than 1024 bytes. Pass an
   * object to selectively enable/disable each encoding and to set the
   * brotli quality.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#compresspublicassets
   */
  compressPublicAssets: boolean | CompressOptions;

  /**
   * Keep file modification times in the bundled public and server asset metadata.
   *
   * Set to `false` to leave them out, so the asset metadata stays the same between builds of the same source.
   * The `serveStatic` handler then sends public assets without `Last-Modified` and revalidates them by `ETag`.
   *
   * Set to a `Date` to use it as the modification time of all assets instead.
   *
   * @see https://fastnode.khulnasoft.com/config/assets#assetsmtime
   */
  assetsMtime: boolean | Date;

  /**
   * Glob patterns to ignore when scanning directories.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#ignore
   */
  ignore: string[];

  /**
   * Additional dotted suffixes to keep as part of scanned file names (e.g. `"prompt"` for
   * `routes/system.prompt.ts` → `/system.prompt`).
   *
   * FastNode reserves trailing lowercase suffixes in scanned file names. Known file extensions
   * (e.g. `.json`, `.md`, `.xml`) are always kept.
   *
   * @see https://fastnode.khulnasoft.com/config/directories#scansuffixes
   */
  scanSuffixes: string[];
}
