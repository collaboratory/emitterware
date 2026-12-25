import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { WebsocketProvider, WebsocketProviderOptions } from "./provider.js";

export interface WebsocketServerOptions extends WebsocketProviderOptions {
  /** What `listen()` uses by default. 3005. */
  port?: number;
  hostname?: string;
  /** An HTTP server to share, such as `new HTTPServer().server`. */
  server?: Server;
  /** Any other option goes to the "ws" package. */
  [option: string]: any;
}

/** Serves a `WebsocketProvider` with the "ws" package, which you have to install too. */
export class WebsocketServer extends WebsocketProvider {
  constructor(options?: WebsocketServerOptions);
  /** The `WebSocketServer` of the "ws" package. */
  server: any;
  http: Server;
  /** Resolves with the bound address. Not needed on a shared server that already listens. */
  listen(port?: number, hostname?: string): Promise<AddressInfo>;
  /** Disconnects every client. A shared HTTP server is left running. */
  close(): Promise<void>;
}
