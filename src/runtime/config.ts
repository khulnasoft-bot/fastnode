import type { FastNodeConfig } from "fastnode/types";

export function defineConfig(
  config: Omit<FastNodeConfig, "rootDir">
): Omit<FastNodeConfig, "rootDir"> {
  return config;
}

/** @deprecated Use `defineConfig` from `fastnode` instead. */
export const defineFastNodeConfig: typeof defineConfig = defineConfig;
