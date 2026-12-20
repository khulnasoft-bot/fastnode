import type { FastNode } from "@khulnasoft/fastnode/types";
import { resolveModulePath } from "exsolve";
import { resolve } from "pathe";
import { runtimeDir } from "#fastnode/meta";
import { SERVICE_EXTENSIONS } from "../config/resolvers/services.ts";
import { prettyPath } from "../utils/fs.ts";

/** Finds an `entry-server` file in `app/`, `src/` or the root of the root and scan directories. */
export function findSSREntry(fastnode: FastNode): string | undefined {
  return resolveModulePath("./entry-server", {
    from: ["app", "src", ""].flatMap((dir) =>
      [fastnode.options.rootDir, ...fastnode.options.scanDirs].map(
        (base) => resolve(base, dir) + "/"
      )
    ),
    extensions: SERVICE_EXTENSIONS,
    try: true,
  });
}

/** The server entry is disabled when it is also the entry of the `ssr` service. */
export function checkServerEntry(fastnode: FastNode): void {
  const ssrEntry = fastnode.options.services.ssr?.entry;
  if (
    ssrEntry &&
    fastnode.options.serverEntry &&
    fastnode.options.serverEntry.handler === ssrEntry
  ) {
    fastnode.logger.warn(
      `FastNode server entry and the \`ssr\` service both set to ${prettyPath(ssrEntry)}. Use a separate SSR entry (e.g. \`src/server.ts\`).`
    );
    fastnode.options.serverEntry = false;
  }
}

/** Renders pages with the `ssr` service when no renderer is set. */
export function useSSRServiceRenderer(fastnode: FastNode): void {
  const renderer = fastnode.options.renderer;
  if (renderer?.handler || renderer?.template || !fastnode.options.services.ssr?.entry) {
    return;
  }
  (fastnode.options.renderer ??= {}).handler = resolve(runtimeDir, "internal/routes/ssr-renderer");
  fastnode.routing.sync();
}
