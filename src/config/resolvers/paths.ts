import { prettyPath, resolveFastNodePath } from "../../utils/fs.ts";
import { runtimeDir } from "#fastnode/meta";
import type { FastNodeOptions, FastNodeConfig } from "@khulnasoft/fastnode/types";
import { join, resolve } from "pathe";
import { findWorkspaceDir } from "pkg-types";
import { FastNodeDefaults } from "../defaults.ts";
import { resolveModulePath } from "exsolve";
import consola from "consola";

const RESOLVE_EXTENSIONS = [".ts", ".js", ".mts", ".mjs", ".tsx", ".jsx"];

export async function resolvePathOptions(options: FastNodeOptions) {
  options.rootDir = resolve(options.rootDir || ".") + "/";
  options.buildDir = resolve(options.rootDir, options.buildDir || ".") + "/";
  options.workspaceDir ||=
    (await findWorkspaceDir(options.rootDir).catch(() => options.rootDir)) + "/";

  if (options.srcDir) {
    if (options.serverDir === undefined) {
      options.serverDir = options.srcDir;
    }
    consola.warn(`"srcDir" option is deprecated. Please use "serverDir" instead.`);
  }

  if (options.serverDir !== false) {
    if ((options as any).serverDir === true) {
      options.serverDir = "server";
    }
    options.serverDir = resolve(options.rootDir, options.serverDir || ".") + "/";
  }

  options.alias ??= {};

  // Resolve possibly template paths
  if (!options.static && !options.entry) {
    throw new Error(`FastNode entry is missing! Is "${options.preset}" preset correct?`);
  }
  if (options.entry) {
    options.entry = resolveFastNodePath(options.entry, options);
  }

  options.output.dir =
    resolveFastNodePath(
      options.output.dir || FastNodeDefaults.output!.dir!,
      options,
      options.rootDir
    ) + "/";
  options.output.publicDir =
    resolveFastNodePath(
      options.output.publicDir || FastNodeDefaults.output!.publicDir!,
      options,
      options.rootDir
    ) + "/";
  options.output.serverDir =
    resolveFastNodePath(
      options.output.serverDir || FastNodeDefaults.output!.serverDir!,
      options,
      options.rootDir
    ) + "/";

  // Resolve plugin paths
  options.plugins = options.plugins.map((p) => resolveFastNodePath(p, options));

  // Resolve scanDirs
  if (options.serverDir) {
    options.scanDirs.unshift(options.serverDir);
  }
  options.scanDirs = options.scanDirs.map((dir) => resolve(options.rootDir, dir));
  options.scanDirs = [...new Set(options.scanDirs.map((dir) => dir + "/"))];

  // Resolve handler and route paths
  options.handlers = options.handlers.map((h) => {
    return {
      ...h,
      handler: resolveFastNodePath(h.handler, options),
    };
  });
  options.routes = Object.fromEntries(
    Object.entries(options.routes).map(([route, h]) => {
      if (typeof h === "string") {
        h = { handler: h };
      }
      h.handler = resolveFastNodePath(h.handler, options);
      return [route, h];
    })
  );

  // Server entry
  if (options.serverEntry !== false) {
    if (typeof options?.serverEntry === "string") {
      options.serverEntry = { handler: options.serverEntry };
    }
    if (options.serverEntry?.handler) {
      options.serverEntry.handler = resolveFastNodePath(options.serverEntry.handler, options);
    } else {
      const detected = resolveModulePath("./server", {
        try: true,
        cache: false,
        from:
          options.serverDir && options.serverDir !== options.rootDir
            ? [options.serverDir, options.rootDir]
            : options.rootDir,
        extensions: RESOLVE_EXTENSIONS.flatMap((ext) => [ext, `.node${ext}`]),
      });
      if (detected) {
        options.serverEntry ??= { handler: "" };
        options.serverEntry.handler = detected;
        consola.info(`Detected \`${prettyPath(detected)}\` as server entry.`);
      }
    }
    if (options.serverEntry?.handler && !options.serverEntry?.format) {
      const isNode = /\.(node)\.\w+$/.test(options.serverEntry.handler);
      options.serverEntry.format = isNode ? "node" : "web";
    }
  }

  if ((options as FastNodeConfig).renderer === false) {
    // Skip (auto) resolve renderer,
    // and reset it to meet "FastNodeOptions" requirements
    options.renderer = undefined;
  } else {
    // Resolve renderer handler
    if (options.renderer?.handler) {
      options.renderer.handler = resolveModulePath(
        resolveFastNodePath(options.renderer?.handler, options),
        {
          from: [options.rootDir, ...options.scanDirs],
          extensions: RESOLVE_EXTENSIONS,
        }
      );
    }

    // Resolve renderer template
    if (options.renderer?.template) {
      options.renderer.template = resolveModulePath(
        resolveFastNodePath(options.renderer?.template, options),
        {
          from: [options.rootDir, ...options.scanDirs],
          extensions: [".html"],
        }
      )!;
    } else if (!options.renderer?.handler) {
      const defaultIndex = resolveModulePath("./index.html", {
        from: [options.rootDir, ...options.scanDirs],
        extensions: [".html"],
        try: true,
        cache: false,
      });
      if (defaultIndex) {
        options.renderer ??= {};
        options.renderer.template = defaultIndex;
        consola.info(`Using \`${prettyPath(defaultIndex)}\` as renderer template.`);
      }
    }

    // Default renderer handler if template is set
    if (options.renderer?.template && !options.renderer?.handler) {
      options.renderer ??= {};
      options.renderer.handler = join(
        runtimeDir,
        "internal/routes/renderer-template" + (options.dev ? ".dev" : "")
      );
    }
  }
}
