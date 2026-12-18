import type { Plugin as VitePlugin } from "vite";
import type { FastNodePluginConfig } from "./types.ts";
import { fastNodeAPI } from "./_api.ts";
import { fastNodeInit } from "./_plugin-init.ts";
import { fastNodeEnv } from "./_plugin-env.ts";
import { fastNodeRootOutDir, fastNodePrepare } from "./_plugin-prepare.ts";
import { fastNodeMain } from "./_plugin-main.ts";
import { createContext } from "./_plugin-utils.ts";
import { fastNodeDevServiceProxy } from "./services.ts";
import { fastNodeRequireExternals } from "./_require-externals.ts";
import { fastNodeServerAliases } from "./_server-aliases.ts";
import { fastNodeVitest } from "./vitest.ts";
import { fastNodePreviewPlugin } from "./preview.ts";
import { fastNodeAssetsImport } from "./_assets.ts";

// https://vite.dev/guide/api-environment-plugins
// https://vite.dev/guide/api-environment-frameworks.html

export function fastnode(pluginConfig: FastNodePluginConfig = {}): VitePlugin[] {
  if ((globalThis as any).__fastnode_build__) {
    // We are in `fastnode build` context. FastNode injects vite plugin itself
    return [];
  }
  const ctx = createContext(pluginConfig);
  return [
    fastNodeAPI(ctx),
    fastNodeInit(ctx),
    fastNodeEnv(ctx),
    fastNodeRootOutDir(),
    fastNodeServerAliases(ctx),
    fastNodeMain(ctx),
    fastNodePrepare(ctx),
    fastNodeDevServiceProxy(ctx),
    fastNodeRequireExternals(),
    fastNodePreviewPlugin(ctx),
    fastNodeVitest(ctx),
    ...fastNodeAssetsImport(ctx),
  ];
}
