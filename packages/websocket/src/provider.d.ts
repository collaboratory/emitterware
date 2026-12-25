import type { Handler, Provider, ProviderOptions } from "@emitterware/core";

export interface WebsocketProviderOptions extends ProviderOptions {
  /** The most bytes of a message to accept. 1 MiB. */
  maxPayload?: number;
}

/** What a platform has to provide for each connection. A standard `WebSocket` is one. */
export interface Socket {
  /** 1 while it is open. */
  readonly readyState: number;
  send(message: string): unknown;
  close(code?: number, reason?: string): unknown;
}

/** What is known of the request that opened a socket. */
export interface SocketRequest {
  headers?: Record<string, any>;
  /** Handlers get it as `ctx.env`. */
  env?: any;
}

/**
 * Serves sockets that a platform opens. For Node, Bun and Cloudflare Workers, use the
 * `WebsocketServer` of "@emitterware/websocket/node", "/bun" or "/workers".
 */
export class WebsocketProvider extends Provider {
  constructor(options?: WebsocketProviderOptions);
  maxPayload: number;
  /** Handles one message from a socket. The platform has to enforce `maxPayload`. */
  receive(sock: Socket, message: string | ArrayBuffer | Uint8Array, request?: SocketRequest): unknown;
  /** Handles every message from a standard `WebSocket`. */
  attach(sock: Socket & Pick<EventTarget, "addEventListener">, request?: SocketRequest): void;
}

/** Whether a `Request` asks for a WebSocket. */
export function isUpgrade(request: Request): boolean;

/** Runs a handler for WebSocket messages only. */
export function ifWebsocket(handler: Handler): Handler;
