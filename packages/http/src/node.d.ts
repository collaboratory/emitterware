import type { Handler } from "@emitterware/core";
import type { Server } from "node:http";
import type { ServerOptions } from "node:https";
import type { AddressInfo } from "node:net";
import type { HTTPProvider, HTTPProviderOptions } from "./provider.js";

export interface HTTPServerOptions extends HTTPProviderOptions, ServerOptions {
  /** `"https"` needs a `key` and `cert` too. */
  protocol?: "http" | "https";
  /** What `listen()` uses by default. 4357. */
  port?: number;
  hostname?: string;
  /** An existing server to use, in place of a new one. */
  server?: Server;
}

/** Serves an `HTTPProvider` with Node's own server. */
export class HTTPServer extends HTTPProvider {
  constructor(options?: HTTPServerOptions);
  /** The Node server. Pass it to `new WebsocketServer({ server })` to share the port. */
  server: Server;
  /** Resolves with the bound address, or rejects if the port can't be used. */
  listen(port?: number, hostname?: string): Promise<AddressInfo>;
  close(): Promise<void>;
}

type RawHandler = (req: any, res: any) => any;
/** Adapts plain `(req, res)` handlers. */
export function convertMiddleware(handler: RawHandler): Handler;
export function convertMiddleware(handlers: RawHandler[]): Handler[];
