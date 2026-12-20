import type { FastNodeConfig } from "@khulnasoft/fastnode/types";

export function defineConfig(
  config: Omit<FastNodeConfig, "rootDir">
): Omit<FastNodeConfig, "rootDir"> {
  return config;
}

/** @deprecated Use `defineConfig` from `@khulnasoft/fastnode` instead. */
export const defineFastNodeConfig: typeof defineConfig = defineConfig;
