import { defineHandler, defineWebSocketHandler } from "@khulnasoft/fastnode";

const ws = defineWebSocketHandler({
  open(peer) {
    peer.send("ready");
  },
});

export default defineHandler(async (event) => {
  await ws(event);
  return new Response("Forbidden", { status: 403 });
});
