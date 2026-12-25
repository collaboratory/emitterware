import type { WebsocketProvider } from "./provider.js";

/** Serves a `WebsocketProvider` with the sockets of `Bun.serve`. */
export class WebsocketServer extends WebsocketProvider {
  /** Opens a socket for a request, and returns nothing. Refuses any other request. */
  fetch: (
    request: Request,
    server: { upgrade(request: Request, options?: any): boolean }
  ) => Response | undefined;
  /** What `Bun.serve` takes as its `websocket`. */
  readonly websocket: {
    maxPayloadLength: number;
    message(sock: any, message: string | Uint8Array): void;
  };
}
