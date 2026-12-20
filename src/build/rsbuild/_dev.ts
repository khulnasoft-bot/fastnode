import type { RsbuildPluginAPI } from "@rsbuild/core";
import type { FastNode } from "@khulnasoft/fastnode/types";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastNodeRsbuildContext } from "./_context.ts";
import { NodeRequest, sendNodeResponse } from "srvx/node";
import { withBase } from "ufo";
import { createDevServer, type FastNodeDevServer } from "../../dev/server.ts";
import { hasEmittedAssets } from "../rspack/dev.ts";
import { useFastNode } from "./_context.ts";
import type { FastNodeDevApp } from "../../dev/app.ts";
import { matchFastNodeRoute } from "../../routing/fastnode.ts";
import { isAssetRequest, isPageRequest } from "./_dev-routing.ts";

type Next = (error?: unknown) => void;

interface FastNodeDevRequest extends IncomingMessage {
  _fastNodeAssetCheck?: boolean;
}

/**
 * Serves FastNode from the Rsbuild dev server: explicit FastNode routes are handled before the Rsbuild
 * middlewares (compiled assets, public dir and HTML pages), any other request after them.
 * The `fastnode` environment is written to disk and reloads the FastNode dev worker after each build.
 */
export function setupDevServer(api: RsbuildPluginAPI, ctx: FastNodeRsbuildContext) {
  api.onAfterCreateCompiler(() => {
    for (const compiler of ctx.compilers || []) {
      if (compiler.name && ctx.services?.[compiler.name]) {
        compiler.hooks.done.tap("fastnode:dev", (stats) => {
          ctx.servicesChanged ||= hasEmittedAssets(stats);
        });
      }
    }
    if (ctx.compiler) {
      ctx.devWatch?.attach(ctx.compiler);
    }
  });

  api.onBeforeStartDevServer(({ server }) => {
    const fastnode = useFastNode(ctx);
    const devServer = createDevServer(fastnode) as FastNodeDevServer &
      Pick<FastNodeDevApp, "hasRoute">;
    // `fastnode.routing.hasRoute`: dev app routes too (explicit routes are handled before Rsbuild)
    fastnode._devHasRoute = (method, url) =>
      matchFastNodeRoute(fastnode, method, url).explicit || devServer.hasRoute(method, url);
    const handle = createNodeHandler(fastnode, devServer);

    // The SSR renderer renders pages instead of the client HTML (served by Rsbuild otherwise)
    const ssr = !!(fastnode.options.renderer?.handler || fastnode.options.renderer?.template);
    server.middlewares.use((req: FastNodeDevRequest, res, next) => {
      if (fastnode.routing.hasRoute(req.method || "GET", req.url!) || (ssr && isPageRequest(req))) {
        return handle(req, res, next);
      }
      // An asset load that Rsbuild cannot serve must not be answered with a page by a catch-all
      req._fastNodeAssetCheck = isAssetRequest(req);
      next();
    });

    const hmrPath = api.getNormalizedConfig().dev.client.path;
    server.httpServer?.on("upgrade", (req: IncomingMessage, socket, head) => {
      if (req.url?.split("?", 1)[0] !== hmrPath) {
        devServer.upgrade(req, socket as any, head);
      }
    });

    return () => {
      server.middlewares.use(handle);
    };
  });

  api.onCloseDevServer(async () => {
    ctx.devWatch?.close();
    await useFastNode(ctx).close();
  });
}

function createNodeHandler(fastnode: FastNode, devServer: FastNodeDevServer) {
  return async (nodeReq: FastNodeDevRequest, nodeRes: ServerResponse, next: Next) => {
    const originalURL = nodeReq.url!;
    nodeReq.url = withBase(originalURL, fastnode.options.baseURL || "/");
    try {
      const res = await devServer.fetch(new NodeRequest({ req: nodeReq, res: nodeRes }));
      if (nodeRes.writableEnded || nodeRes.headersSent) {
        return;
      }
      if (
        nodeReq._fastNodeAssetCheck &&
        res.ok &&
        /^text\/html\b/i.test(res.headers.get("content-type") || "")
      ) {
        await res.body?.cancel();
        nodeReq.url = originalURL;
        // Rsbuild's `htmlFallback` would answer with the client `index.html` (`/favicon.ico` gets a 204)
        if (originalURL === "/favicon.ico") {
          return next();
        }
        nodeRes.statusCode = 404;
        nodeRes.end();
        return;
      }
      await sendNodeResponse(nodeRes, res);
    } catch (error) {
      next(error);
    } finally {
      nodeReq.url = originalURL;
    }
  };
}
