import { defineRouteMeta, defineWebSocketHandler } from "@khulnasoft/fastnode";

defineRouteMeta({
  openAPI: {
    description: "WebSocket",
    $global: {
      components: { schemas: { WebSocketMessage: { type: "string" } } },
    },
  },
});

export default defineWebSocketHandler({
  open(peer) {
    peer.send("ws");
  },
});
