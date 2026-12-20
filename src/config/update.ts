import type { FastNode, FastNodeDynamicConfig } from "@khulnasoft/fastnode/types";
import { addClientAssetsRouteRule, resolvePublicAssetsRouteRules } from "./resolvers/assets.ts";
import { normalizeRouteRules } from "./resolvers/route-rules.ts";
import { normalizeRuntimeConfig } from "./resolvers/runtime-config.ts";

export async function updateFastNodeConfig(fastnode: FastNode, config: FastNodeDynamicConfig) {
  fastnode.options.routeRules = normalizeRouteRules(config.routeRules ? config : fastnode.options);
  resolvePublicAssetsRouteRules({
    routeRules: fastnode.options.routeRules,
    publicAssets: fastnode.options.publicAssets.map((asset) => ({ ...asset })),
  });
  for (const baseURL of fastnode._clientAssetsDirs || []) {
    addClientAssetsRouteRule(fastnode.options.routeRules, baseURL);
  }
  fastnode.options.runtimeConfig = normalizeRuntimeConfig({
    ...fastnode.options,
    runtimeConfig: config.runtimeConfig || fastnode.options.runtimeConfig,
  });
  await fastnode.hooks.callHook("build:reload");
  if (fastnode.options.dev) {
    fastnode.logger.success("FastNode config hot reloaded!");
  }
}
