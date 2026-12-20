import { consola } from "consola";
import { Hookable, createDebugger } from "hookable";
import type {
  LoadConfigOptions,
  FastNode,
  FastNodeConfig,
  FastNodeDynamicConfig,
  FastNodeBuildConfig,
  FastNodeHooks,
  RollupConfig,
} from "@khulnasoft/fastnode/types";
import { version as fastNodeVersion } from "#fastnode/meta";
import { loadOptions } from "../config/loader.ts";
import { updateFastNodeConfig } from "../config/update.ts";
import { installModules } from "./module.ts";
import { scanHandlers } from "../scanner/handlers.ts";
import { scanAndSyncOptions } from "../scanner/sync.ts";
import { initFastNodeRouting } from "../routing/fastnode.ts";
import { registerFastNodeInstance } from "./global.ts";

export async function createFastNode(
  config: FastNodeConfig = {},
  opts: LoadConfigOptions = {}
): Promise<FastNode> {
  // Resolve options
  const options = await loadOptions(config, opts);

  // Create fastnode context
  const hooks = new Hookable<FastNodeHooks>();
  hooks.deprecateHooks({ "rollup:reload": { to: "build:reload" } });
  hooks.hook("build:config", callRollupBeforeHooks);
  let closePromise: Promise<void> | undefined;
  const fastnode: FastNode = {
    meta: {
      version: fastNodeVersion,
      majorVersion: 3,
    },
    options,
    hooks,
    vfs: new Map(),
    routing: {} as any,
    logger: consola.withTag("fastnode"),
    scannedHandlers: [],
    fetch: () => {
      throw new Error("no dev server attached!");
    },
    close: () => (closePromise ??= Promise.resolve(fastnode.hooks.callHook("close"))),
    async updateConfig(config: FastNodeDynamicConfig) {
      await updateFastNodeConfig(fastnode, config);
    },
  };

  // Global setup
  registerFastNodeInstance(fastnode);

  // Init routers
  initFastNodeRouting(fastnode);

  // Scan dirs (plugins, tasks, modules) and sync options
  // TODO: Make it side-effect free to allow proper watching
  await scanAndSyncOptions(fastnode);

  // Debug
  if (fastnode.options.debug) {
    createDebugger(hooks, { tag: "fastnode" });
  }

  // Logger
  if (fastnode.options.logLevel !== undefined) {
    fastnode.logger.level = fastnode.options.logLevel;
  }

  // Hooks
  fastnode.hooks.addHooks(fastnode.options.hooks);

  // Scan and install modules
  await installModules(fastnode);

  // Ensure initial handlers are populated
  await scanHandlers(fastnode);

  // Sync routers
  fastnode.routing.sync();

  return fastnode;
}

let _rollupBeforeWarned = false;
let _rollupBeforeSkipWarned = false;

function callRollupBeforeHooks(fastnode: FastNode, config: FastNodeBuildConfig) {
  return fastnode.hooks.callHookWith(
    async (fns, args) => {
      if (fns.length === 0) {
        return;
      }
      if (config.builder === "rspack" || config.builder === "bun") {
        if (!_rollupBeforeSkipWarned) {
          _rollupBeforeSkipWarned = true;
          fastnode.logger.warn(
            `The deprecated \`rollup:before\` hook is not called with the \`${config.builder}\` builder. Use \`build:config\` instead.`
          );
        }
        return;
      }
      if (!_rollupBeforeWarned) {
        _rollupBeforeWarned = true;
        fastnode.logger.warn(
          "The `rollup:before` hook is deprecated. Use `build:config` instead (the config is passed as `{ rollup }`, `{ rolldown }`, `{ rspack }` or `{ bun }`)."
        );
      }
      for (const fn of fns) {
        await fn(...args);
      }
    },
    "rollup:before",
    [fastnode, (config.rollup ?? config.rolldown) as RollupConfig]
  );
}
