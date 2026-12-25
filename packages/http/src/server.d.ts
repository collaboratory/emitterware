import type { Handler, Provider, ProviderOptions } from "@emitterware/core";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { ServerOptions } from "node:https";

export interface HTTPServerOptions extends ProviderOptions, ServerOptions {
  /** `"https"` needs a `key` and `cert` too. */
  protocol?: "http" | "https";
  /** What `listen()` uses by default. 4357. */
  port?: number;
  hostname?: string;
  /** The most bytes of a request body to accept. 1 MiB. */
  bodyLimit?: number;
  /** An existing server to use, in place of a new one. */
  server?: Server;
}

export class HTTPServer extends Provider {
  constructor(options?: HTTPServerOptions);
  /** The Node server. Pass it to `new WebsocketServer({ server })` to share the port. */
  server: Server;
  /** Resolves with the bound address, or rejects if the port can't be used. */
  listen(port?: number, hostname?: string): Promise<AddressInfo>;
  close(): Promise<void>;
}
export default HTTPServer;

/** Runs a handler for HTTP requests only. */
export function ifHTTP(handler: Handler): Handler;
/** Runs a handler only for HTTP requests with this method. */
export function ifHTTPMethod(method: string, handler: Handler): Handler;

type RawHandler = (req: any, res: any) => any;
/** Adapts plain `(req, res)` handlers. */
export function convertMiddleware(handler: RawHandler): Handler;
export function convertMiddleware(handlers: RawHandler[]): Handler[];
