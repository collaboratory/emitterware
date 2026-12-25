import type { Provider, ProviderOptions, Response } from "@emitterware/core";

export interface WebsocketClientOptions extends ProviderOptions {
  /** `ws://localhost:3005/` by default. */
  url?: string | URL;
  protocols?: string | string[];
}

/** Connects at once, and emits `connect`, `disconnect` and `error`. */
export class WebsocketClient extends Provider {
  constructor(options?: WebsocketClientOptions);
  /** The standard WebSocket. */
  client: WebSocket;
  /** Sends a request, and resolves with its response. */
  fetch(path: string, body?: any, options?: { timeout?: number | false }): Promise<Response>;
  /** Sends any message. One without an `id` gets no answer unless its handler returns something. */
  send(message: any): void;
  close(code?: number, reason?: string): void;
}
export default WebsocketClient;
