import type { Plugin as VitePlugin } from "vite";
import type { FastNodePluginContext, FastNodeVitePluginAPI } from "./types.ts";

/**
 * Exposes the FastNode plugin API to other Vite plugins:
 * `config.plugins.find((p) => p.name === "fastnode")?.api`.
 */
export function fastNodeAPI(ctx: FastNodePluginContext): VitePlugin {
  const api: FastNodeVitePluginAPI = {
    get fastnode() {
      return ctx.fastnode;
    },
  };
  return { name: "fastnode", sharedDuringBuild: true, api };
}
