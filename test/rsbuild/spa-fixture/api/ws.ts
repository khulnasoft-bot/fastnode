import { defineWebSocketHandler } from "fastnode";

export default defineWebSocketHandler({
  message(peer, message) {
    peer.send(`echo:${message.text()}`);
  },
});
