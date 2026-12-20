import type { BunConfig, FastNode } from "@khulnasoft/fastnode/types";
import { basename, join, resolve } from "pathe";
import { debounce } from "perfect-debounce";
import { formatCompatibilityDate } from "compatx";
import { scanHandlers } from "../../scanner/handlers.ts";
import { createWatcher } from "../../utils/watch.ts";
import type { PluginContainer } from "./_plugins.ts";
import { bundle } from "./_bundle.ts";
import { isFile } from "./_hooks.ts";

export async function watchDev(fastnode: FastNode, config: BunConfig, container: PluginContainer) {
  const entry = resolve(fastnode.options.output.serverDir, "index.mjs");
  const watchOptions = { ...fastnode.options.watchOptions, ignoreInitial: true };

  // `Bun.build` has no watch mode: modules of the last build are watched to rebuild
  const watchedFiles = new Set<string>();
  const modulesWatcher = createWatcher(fastnode, [], watchOptions).on("all", (event) => {
    if (event === "add" || event === "change" || event === "unlink") {
      rebuild();
    }
  });
  const watch = (files: string[]) => {
    files = files.filter((file) => !file.includes("/node_modules/") && !watchedFiles.has(file));
    for (const file of files) {
      watchedFiles.add(file);
    }
    if (files.length > 0) {
      modulesWatcher.add(files);
    }
  };

  let closed = false;
  let rescan = true;
  // A single debounced build (scanning handlers first when needed): builds never overlap
  const rebuild = debounce(async () => {
    if (closed) {
      return;
    }
    const start = Date.now();
    try {
      await fastnode.hooks.callHook("dev:start");
      if (rescan) {
        await scanHandlers(fastnode);
        fastnode.routing.sync();
        rescan = false;
      }
      const { inputs } = await bundle(fastnode, config, container);
      watch(inputs);
      await fastnode.hooks.callHook("compiled", fastnode);
      if (fastnode.options.logging.buildSuccess) {
        fastnode.logger.success(`Server built in ${Date.now() - start}ms`);
      }
      await fastnode.hooks.callHook("dev:reload", { entry });
    } catch (error) {
      // Files with errors may not be part of the last successful build (e.g. a new import)
      watch(errorFiles(error));
      fastnode.logger.error(error);
      await fastnode.hooks.callHook("dev:error", error);
    }
  });
  const reload = () => {
    rescan = true;
    return rebuild();
  };

  const scanDirs = fastnode.options.scanDirs.flatMap((dir) => [
    join(dir, fastnode.options.apiDir || "api"),
    join(dir, fastnode.options.routesDir || "routes"),
    join(dir, "middleware"),
    join(dir, "plugins"),
    join(dir, "modules"),
    join(dir, "tasks"),
  ]);

  const watchReloadEvents = new Set(["add", "addDir", "unlink", "unlinkDir"]);
  const scanDirsWatcher = createWatcher(fastnode, scanDirs, watchOptions).on("all", (event) => {
    if (watchReloadEvents.has(event)) {
      reload();
    } else if (event === "change") {
      // Files of a failed first build are not watched yet
      rebuild();
    }
  });

  const serverEntryRe = /^server\.[mc]?[jt]sx?$/;
  const rootDirWatcher = createWatcher(fastnode, fastnode.options.rootDir, {
    ...watchOptions,
    depth: 0,
  }).on("all", (event, path) => {
    if (watchReloadEvents.has(event) && serverEntryRe.test(basename(path))) {
      reload();
    }
  });

  fastnode.hooks.hook("close", () => {
    closed = true;
    modulesWatcher.close();
    scanDirsWatcher.close();
    rootDirWatcher.close();
  });

  fastnode.hooks.hook("build:reload", () => reload());

  fastnode.logger.info(
    `Starting dev watcher (builder: \`bun\`, preset: \`${fastnode.options.preset}\`, compatibility date: \`${formatCompatibilityDate(fastnode.options.compatibilityDate)}\`)`
  );

  await reload();
}

function errorFiles(error: unknown): string[] {
  const logs = (error as { errors?: { position?: { file?: string } | null }[] })?.errors || [];
  return logs.flatMap((log) =>
    log?.position?.file && isFile(log.position.file) ? [log.position.file] : []
  );
}
