import { WebsocketProvider, isUpgrade, upgradeRequired } from "./provider.js";

/** Serves a `WebsocketProvider` with the sockets of `Bun.serve`. */
export class WebsocketServer extends WebsocketProvider {
  /** Opens a socket for a `Request`, given to `Bun.serve` as part of its `fetch`. */
  fetch = (request, server) => {
    const data = { headers: Object.fromEntries(request.headers) };
    // Bun answers an upgrade itself, and wants no response for it.
    return isUpgrade(request) && server.upgrade(request, { data }) ? undefined : upgradeRequired();
  };

  /** What `Bun.serve` takes as its `websocket`. */
  get websocket() {
    return {
      maxPayloadLength: this.maxPayload,
      message: (sock, message) => this.receive(sock, message, sock.data),
    };
  }
}
