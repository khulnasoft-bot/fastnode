import type { FastNode } from "@khulnasoft/fastnode/types";
import { withBase, withLeadingSlash, withoutTrailingSlash } from "ufo";
import { scanFiles } from "./_shared.ts";
import { syncScannedPlugins } from "./plugins.ts";
import { syncScannedTasks } from "./tasks.ts";

export async function scanHandlers(fastnode: FastNode) {
  await syncScannedPlugins(fastnode);
  await syncScannedTasks(fastnode);

  const middleware = await scanMiddleware(fastnode);

  const handlers = await Promise.all([
    scanServerRoutes(
      fastnode,
      fastnode.options.apiDir || "api",
      fastnode.options.apiBaseURL || "/api"
    ),
    scanServerRoutes(fastnode, fastnode.options.routesDir || "routes"),
  ]).then((r) => r.flat());

  const seenHandlers = new Set<string>();
  fastnode.scannedHandlers = [
    ...middleware,
    ...handlers.filter((h) => {
      const key = `${h.route}\0${h.method}\0${h.ws}\0${h.env}`;
      return seenHandlers.has(key) ? false : (seenHandlers.add(key), true);
    }),
  ];

  fastnode.routing.sync();

  return handlers;
}

export async function scanMiddleware(fastnode: FastNode) {
  const files = await scanFiles(fastnode, "middleware");
  return files.map((file) => {
    return {
      route: "/**",
      middleware: true,
      handler: file.fullPath,
    };
  });
}

export async function scanServerRoutes(fastnode: FastNode, dir: string, prefix = "/") {
  const files = await scanFiles(fastnode, dir, { suffixes: { method: true, env: true } });
  return files.map((file) => {
    const paramName = (name: string) => {
      const sanitized = name.replace(/\W/g, "_");
      if (name.includes("-")) {
        fastnode.logger.warn(
          `Route param \`[${name}]\` in \`${file.path}\` is available as \`params.${sanitized}\`, since param names cannot contain \`-\`. Rename it to silence this warning.`
        );
      }
      return sanitized;
    };
    let route = file.name
      .replace(/\(([^(/\\]+)\)[/\\]/g, "")
      .replace(/\[[^/\]]*]|[:*?+(){}]/g, (m) => (m[0] === "[" ? m : `\\${m}`))
      .replace(/\[\.{3}]/g, "**")
      .replace(/\[\.{3}([^\]]+)]/g, (_, p) => ":" + paramName(p) + "(.*)")
      .replace(/\[([^/\]]+)]/g, (_, p) => ":" + paramName(p));
    route = withLeadingSlash(withoutTrailingSlash(withBase(route, prefix)));
    route = route.replace(/\/index$/, "") || "/";

    return {
      handler: file.fullPath,
      lazy: true,
      middleware: false,
      route,
      method: file.method,
      ws: file.ws,
      env: file.env,
    };
  });
}
