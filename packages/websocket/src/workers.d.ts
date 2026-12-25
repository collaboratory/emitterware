import type { WebsocketProvider } from "./provider.js";

/** Serves a `WebsocketProvider` with the `WebSocketPair` of Cloudflare Workers. */
export class WebsocketServer extends WebsocketProvider {
  /** Opens a socket for a request. Refuses any other request. */
  fetch: (request: Request, env?: any) => Response;
}
