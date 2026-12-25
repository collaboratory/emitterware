import type { Emitterware } from "@emitterware/core";

export interface HTTPClientOptions {
  app?: Emitterware;
  id?: string;
  /** What relative URLs are resolved against. */
  baseUrl?: string | URL;
  /** Sent with every request. */
  headers?: Record<string, string>;
}

export interface HTTPResponse {
  status: number;
  headers: Record<string, string>;
  /** Parsed if it is JSON, and otherwise text. */
  body: any;
}

/** Makes requests with `fetch`, and emits `status`, then `response` or `error`. */
export class HTTPClient {
  constructor(options?: HTTPClientOptions);
  app: Emitterware;
  /** Rejects if there is no response. An error status is still a response. */
  fetch(url: string | URL, options?: Omit<RequestInit, "body">, body?: any): Promise<HTTPResponse>;
  /** Starts a request, and returns the id that its events are also emitted under. */
  request(url: string | URL, options?: Omit<RequestInit, "body">, body?: any): string;
}
export default HTTPClient;
