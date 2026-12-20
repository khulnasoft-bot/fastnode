import type { PresetOptions } from "../../presets/index.ts";
import type { FastNodeCoreOptions } from "./core.ts";
import type { FastNodeFeaturesOptions } from "./features.ts";
import type { FastNodeDevOptions } from "./dev.ts";
import type { FastNodeRoutingOptions } from "./routing.ts";
import type { FastNodeCompilerOptions } from "./compiler.ts";
import type { FastNodeAdvancedOptions } from "./advanced.ts";

/**
 * Fully resolved FastNode options available on `fastnode.options`.
 *
 * These are the normalized options after preset defaults and user config
 * have been merged. For the user-facing input type, see {@link FastNodeConfig}.
 *
 * @see https://fastnode.khulnasoft.com/config
 */
export interface FastNodeOptions
  extends
    PresetOptions,
    FastNodeCoreOptions,
    FastNodeFeaturesOptions,
    FastNodeDevOptions,
    FastNodeRoutingOptions,
    FastNodeCompilerOptions,
    FastNodeAdvancedOptions {}

export type { FastNodeOpenAPIConfig } from "../openapi.ts";
export type {
  BuiltinKVMount,
  CustomKVMount,
  KVMount,
  KVMounts,
  StorageMount,
  StorageMounts,
} from "../storage.ts";
export type {
  FastNodeCacheConfig,
  FastNodeCacheDefaults,
  FastNodeCacheDriver,
  FastNodeCacheFunctionDefaults,
  FastNodeCacheHandlerDefaults,
} from "../cache.ts";
export type {
  DatabaseConnectionConfig,
  DatabaseConnectionConfigs,
  DatabaseConnectionName,
} from "../database.ts";

export * from "./core.ts";
export * from "./features.ts";
export * from "./dev.ts";
export * from "./routing.ts";
export * from "./compiler.ts";
export * from "./advanced.ts";
export * from "./shared.ts";
export * from "./fastnode-config.ts";
