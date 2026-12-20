import type { FastNode } from "@khulnasoft/fastnode/types";
import { existsSync } from "node:fs";
import { resolve } from "pathe";
import { compressPublicAssets } from "../utils/compress.ts";
import { createWatcher } from "../utils/watch.ts";

export async function build(fastnode: FastNode) {
  if (!fastnode.options.dev && fastnode.options.compressPublicAssets) {
    fastnode.hooks.hookOnce("close", async () => {
      if (existsSync(fastnode.options.output.publicDir)) {
        await compressPublicAssets(fastnode);
      }
    });
  }
  if (fastnode.options.dev && fastnode.options.builder === false) {
    watchRendererTemplate(fastnode);
  }
  if (fastnode.options.dev) {
    watchPublicDirs(fastnode);
  }
  warnUnbuiltServices(fastnode);
  switch (fastnode.options.builder) {
    case "rollup": {
      const { rollupBuild } = await import("./rollup/build.ts");
      return rollupBuild(fastnode);
    }
    case "rolldown": {
      const { rolldownBuild } = await import("./rolldown/build.ts");
      return rolldownBuild(fastnode);
    }
    case "rspack": {
      const { rspackBuild } = await import("./rspack/build.ts");
      return rspackBuild(fastnode);
    }
    case "bun": {
      const { bunBuild } = await import("./bun/build.ts");
      return bunBuild(fastnode);
    }
    case "vite": {
      const { viteBuild } = await import("./vite/build.ts");
      return viteBuild(fastnode);
    }
    case false: {
      const { unbundledBuild } = await import("./unbundled/build.ts");
      return unbundledBuild(fastnode);
    }
    default: {
      throw new Error(`Unknown builder: ${fastnode.options.builder}`);
    }
  }
}

// The renderer template is compiled at build time: rebuild when it changes (bundlers watch it
// from the virtual module)
function watchRendererTemplate(fastnode: FastNode) {
  const template = fastnode.options.renderer?.template;
  if (!template) {
    return;
  }
  const watcher = createWatcher(fastnode, template, {
    ...fastnode.options.watchOptions,
    ignoreInitial: true,
  }).on("all", () => fastnode.hooks.callHook("build:reload"));
  fastnode.hooks.hook("close", () => watcher.close());
}

// Public dirs are served from disk in development, but the public assets manifest of the dev worker
// is rendered at build time: rebuild when a public dir is added or removed, so its manifest stays in sync
function watchPublicDirs(fastnode: FastNode) {
  const dirs = [
    ...new Set([fastnode.options.rootDir, ...fastnode.options.scanDirs].map((dir) => resolve(dir))),
  ];
  const publicDirs = new Set(dirs.map((dir) => resolve(dir, "public")));
  const { cwd = "" } = fastnode.options.watchOptions || {};
  const watcher = createWatcher(fastnode, dirs, {
    ...fastnode.options.watchOptions,
    ignoreInitial: true,
    depth: 0,
  }).on("all", (event, path) => {
    // Event paths are relative to `cwd` when it is set
    if ((event === "addDir" || event === "unlinkDir") && publicDirs.has(resolve(cwd, path))) {
      fastnode.hooks.callHook("build:reload");
    }
  });
  fastnode.hooks.hook("close", () => watcher.close());
}

// Services are built by a builder integration (e.g. `@khulnasoft/fastnode/vite`), which sets `_serviceLoader`
function warnUnbuiltServices(fastnode: FastNode) {
  const names = Object.keys({ ...fastnode.options.vite?.services, ...fastnode.options.services });
  const { builder } = fastnode.options;
  // The prerenderer of the app reuses its services (warned once, by the app build)
  if (
    names.length === 0 ||
    fastnode._serviceLoader ||
    builder === "vite" ||
    fastnode.options.preset === "fastnode-prerender"
  ) {
    return;
  }
  fastnode.logger.warn(
    `Services (${names.join(", ")}) are not built ${builder ? `by the \`${builder}\` builder` : "without a builder"} and are ignored.`
  );
}
