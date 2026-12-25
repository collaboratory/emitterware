import type { Handler, Provider, ProviderOptions } from "@emitterware/core";

export interface HTTPProviderOptions extends ProviderOptions {
  /** The most bytes of a request body to accept. 1 MiB. */
  bodyLimit?: number;
}

/** What a transport gives to `answer`. A standard `Request` has these too. */
export interface HTTPMessage {
  /** The whole URL. Its scheme becomes `ctx.protocol`. */
  url: string;
  method: string;
  /** With lower case names. */
  headers: Record<string, any>;
  body: AsyncIterable<Uint8Array> | null;
}

/** What a transport has to provide. */
export interface HTTPTransport {
  /** Handlers get it as `ctx.env`. */
  env?: any;
  /** Returns the transport's own objects, for `ctx.raw()`. */
  raw(): any;
  /** Delivers an answer that is ready to be written. Throws if it can't. */
  send(answer: {
    status: number;
    headers: Record<string, string | string[]>;
    content: string | Uint8Array | null;
  }): void;
  /** Whether a handler answered through what `raw` returns. */
  isAnswered?(): boolean;
}

/**
 * HTTP, without a server of its own. A platform that speaks the standard `Request` and
 * `Response`, such as Bun or Cloudflare Workers, calls `fetch`. Any other transport calls
 * `answer`, as the `HTTPServer` of "@emitterware/http/node" does.
 */
export class HTTPProvider extends Provider {
  constructor(options?: HTTPProviderOptions);
  bodyLimit: number;
  /**
   * Resolves with the answer to a request. It can be passed on its own.
   *
   * @param env what the platform passes with each request. Handlers get it as `ctx.env`
   * @param context may have a `waitUntil`, for what a handler does after it has answered
   */
  fetch: (request: Request, env?: any, context?: any) => Promise<Response>;
  /** Handles one request, and resolves when its handlers are done. Never rejects. */
  answer(request: HTTPMessage, transport: HTTPTransport): Promise<void>;
}

/** Runs a handler for HTTP requests only. */
export function ifHTTP(handler: Handler): Handler;
/** Runs a handler only for HTTP requests with this method. */
export function ifHTTPMethod(method: string, handler: Handler): Handler;
