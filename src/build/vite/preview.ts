import type { Plugin as VitePlugin } from "vite";
import type { FastNodePluginContext } from "./types.ts";
import { startPreview } from "../../preview/preview.ts";

export function fastNodePreviewPlugin(ctx: FastNodePluginContext): VitePlugin {
  return {
    name: "fastnode:preview",
    apply: (_config, configEnv) => !!configEnv.isPreview,

    config(config) {
      return {
        preview: {
          port: config.preview?.port ?? 3000,
        },
      };
    },

    async configurePreviewServer(server) {
      // Init FastNode preview handler
      const preview = await startPreview({
        rootDir: server.config.root,
        loader: { nodeServer: server.httpServer },
      });

      // Close preview server when Vite's preview server is closed
      server.httpServer.once("close", async () => {
        await preview.close();
      });

      // Handle all requests with FastNode preview handler (also handles production static assets)
      const { NodeRequest, sendNodeResponse } = await import("srvx/node");
      server.middlewares.use(async (req, res, next) => {
        const nodeReq = new NodeRequest({ req, res });
        const previewRes: Response = await preview.fetch(nodeReq);
        await sendNodeResponse(res, previewRes).catch(next);
      });

      // Handle WebSocket upgrade requests with FastNode preview handler if supported
      if (preview.upgrade) {
        server.httpServer.on("upgrade", (req, socket, head) => {
          preview.upgrade!(req, socket, head);
        });
      }
    },
  } satisfies VitePlugin;
}
