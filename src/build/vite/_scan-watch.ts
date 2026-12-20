import type { FastNode } from "@khulnasoft/fastnode/types";
import type { DevEnvironment, ViteDevServer } from "vite";
import { basename, dirname, join, normalize } from "pathe";
import { scanHandlers } from "../../scanner/handlers.ts";
import { onWatchError } from "../../utils/watch.ts";

const serverEntryRe = /^server\.[mc]?[jt]sx?$/;
const watchReloadEvents = new Set(["add", "addDir", "unlink", "unlinkDir"]);

/**
 * Calls `onChange` when files are added to or removed from the scan dirs (or a root `server.*`
 * entry), when a `public/` dir is added or removed, and on the `build:reload` hook.
 */
export function watchScanDirs(
  fastnode: FastNode,
  server: ViteDevServer,
  onChange: () => void
): void {
  const scanDirs = fastnode.options.scanDirs.flatMap((dir) => [
    join(dir, fastnode.options.apiDir || "api"),
    join(dir, fastnode.options.routesDir || "routes"),
    join(dir, "middleware"),
    join(dir, "plugins"),
    join(dir, "modules"),
    join(dir, "tasks"),
  ]);
  const publicDirs = [fastnode.options.rootDir, ...fastnode.options.scanDirs].map((dir) =>
    join(dir, "public")
  );

  const shouldReload = (path: string) => {
    path = normalize(path);
    return (
      scanDirs.some((dir) => path === dir || path.startsWith(dir + "/")) ||
      (serverEntryRe.test(basename(path)) && dirname(path) + "/" === fastnode.options.rootDir)
    );
  };

  // Reuse vite's watcher (root is already watched) to avoid extra system watchers
  server.watcher.on("error", (error) => onWatchError(fastnode, error));
  server.watcher.add(
    [...scanDirs, ...publicDirs].filter((dir) => !dir.startsWith(server.config.root + "/"))
  );
  server.watcher.on("all", (event, path) => {
    if (
      (watchReloadEvents.has(event) && shouldReload(path)) ||
      ((event === "addDir" || event === "unlinkDir") && publicDirs.includes(normalize(path)))
    ) {
      onChange();
    }
  });
  fastnode.hooks.hook("build:reload", () => onChange());
}

/**
 * Rescans handlers and invalidates the `fastnode` environment, so virtual modules render again.
 */
export async function rescanHandlers(fastnode: FastNode, env: DevEnvironment): Promise<void> {
  await scanHandlers(fastnode);
  fastnode.routing.sync();
  env.moduleGraph.invalidateAll();
}
