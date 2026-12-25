import type { Handler, Provider, ProviderOptions } from "@emitterware/core";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

export interface WebsocketServerOptions extends ProviderOptions {
  /** What `listen()` uses by default. 3005. */
  port?: number;
  hostname?: string;
  /** An HTTP server to share, such as `new HTTPServer().server`. */
  server?: Server;
  /** The most bytes of a message to accept. 1 MiB. */
  maxPayload?: number;
  /** Any other option goes to the "ws" package. */
  [option: string]: any;
}

export class WebsocketServer extends Provider {
  constructor(options?: WebsocketServerOptions);
  /** The `WebSocketServer` of the "ws" package. */
  server: any;
  http: Server;
  /** Resolves with the bound address. Not needed on a shared server that already listens. */
  listen(port?: number, hostname?: string): Promise<AddressInfo>;
  /** Disconnects every client. A shared HTTP server is left running. */
  close(): Promise<void>;
}
export default WebsocketServer;

/** Runs a handler for WebSocket messages only. */
export function ifWebsocket(handler: Handler): Handler;
