import { Emitterware } from "@emitterware/core";

const isData = (body) =>
  Array.isArray(body) || Object.getPrototypeOf(Object(body)) === Object.prototype;

/** JSON is the default for data and strings. Forms and binary bodies set their own type. */
function encode(body, headers) {
  if (body === null || body === undefined) return undefined;
  if (!isData(body) && typeof body !== "string") return body;
  if (!headers.has("content-type")) headers.set("content-type", "application/json");
  return typeof body === "string" ? body : JSON.stringify(body);
}

/** A body that claims to be JSON but isn't comes back as text. */
async function decode(response) {
  const text = await response.text();
  if (!response.headers.get("content-type")?.includes("json")) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function pipe(response, destination) {
  if (!response.body) return;
  if (destination instanceof WritableStream) return response.body.pipeTo(destination);
  const { pipeline } = await import("node:stream/promises");
  return pipeline(response.body, destination);
}

/**
 * Makes requests with `fetch`, and emits each one's progress: "status" once the headers
 * arrive, then either "response" or "error".
 */
export class HTTPClient {
  constructor({ app, id = "fetch", baseUrl, headers = {} } = {}) {
    this.app = app ?? new Emitterware();
    Object.assign(this, { id, baseUrl, headers });
  }

  /**
   * Starts a request and returns its id. Each event is also emitted for that one request,
   * as `status.<id>`, `<id>` for its response, and `error.<id>`.
   */
  request(url, options, body) {
    const ctx = this.createContext();
    this.run(ctx, url, options, body);
    return ctx.requestId;
  }

  /** Resolves with `{ status, headers, body }`, and rejects if there is no response. */
  async fetch(url, options, body) {
    const ctx = this.createContext();
    await this.run(ctx, url, options, body);
    if (ctx.error) throw ctx.error;
    return ctx.response;
  }

  createContext() {
    return {
      provider: this.id,
      requestId: crypto.randomUUID(),
      abort: false,
      pipeTo: null,
      response: null,
      error: null,
    };
  }

  async run(ctx, url, options = {}, body = null) {
    const { app } = this;
    try {
      const headers = new Headers({ ...this.headers, ...options.headers });
      const response = await fetch(new URL(url, this.baseUrl), {
        ...options,
        headers,
        body: encode(body, headers),
      });
      ctx.response = {
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: null,
      };
      await app.emit("status", ctx);
      await app.emit(`status.${ctx.requestId}`, ctx);

      // A "status" handler may set either of these before the body is read.
      if (ctx.abort) {
        await response.body?.cancel();
        throw new DOMException("The request was aborted", "AbortError");
      }
      if (ctx.pipeTo) await pipe(response, ctx.pipeTo);
      else ctx.response.body = await decode(response);
    } catch (error) {
      ctx.error = error;
      await app.emit("error", ctx);
      await app.emit(`error.${ctx.requestId}`, ctx);
      return;
    }
    await app.emit("response", ctx);
    await app.emit(ctx.requestId, ctx);
  }
}
export default HTTPClient;
