import { WebsocketProvider, isUpgrade, upgradeRequired } from "./provider.js";

/** Serves a `WebsocketProvider` with the `WebSocketPair` of Cloudflare Workers. */
export class WebsocketServer extends WebsocketProvider {
  /** Opens a socket for a `Request`. Use it as part of a Worker's `fetch`. */
  fetch = (request, env) => {
    if (!isUpgrade(request)) return upgradeRequired();
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    // Without this, a client that closes its end would wait for ours.
    server.addEventListener("close", () => server.close());
    this.attach(server, { headers: Object.fromEntries(request.headers), env });
    return new Response(null, { status: 101, webSocket: client });
  };
}
