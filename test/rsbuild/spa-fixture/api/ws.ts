import { defineWebSocketHandler } from "@khulnasoft/fastnode";

export default defineWebSocketHandler({
  message(peer, message) {
    peer.send(`echo:${message.text()}`);
  },
});
