import { Provider, createContext } from "@emitterware/core";
import { collect, readBody } from "./body.js";

const MEBIBYTE = 1024 * 1024;
const WITHOUT_BODY = [204, 205, 304];

/**
 * HTTP, without a server of its own. A platform that speaks the standard `Request` and
 * `Response` calls `fetch`. Any other transport calls `answer`, as node.js does.
 */
export class HTTPProvider extends Provider {
  /** @param options.bodyLimit the most bytes of a request body to accept */
  constructor({ app, onError, id = "http", bodyLimit = MEBIBYTE } = {}) {
    super({ app, id, onError });
    this.bodyLimit = bodyLimit;
  }

  /**
   * Resolves with the answer to a request. It can be passed on its own, without its provider.
   *
   * @param env what the platform passes with each request, such as the bindings on Workers
   * @param context may have a `waitUntil`, for what a handler does after it has answered
   */
  fetch = (request, env, context) =>
    new Promise((resolve) => {
      const { url, method, headers, body } = request;
      const handled = this.answer(
        { url, method, headers: Object.fromEntries(headers), body },
        {
          env,
          raw: () => ({ request, env, context }),
          send: (answer) => resolve(createResponse(answer)),
        }
      );
      context?.waitUntil?.(handled);
    });

  /**
   * Handles one request, and resolves when its handlers are done. It never rejects.
   *
   * @param request.headers an object of the headers, with lower case names
   * @param request.body null, or an async iterable of bytes
   * @param transport.send delivers `{ status, headers, content }`, and throws if it can't.
   *   A header may be an array, and the content is null, a string or bytes
   * @param transport.raw returns the transport's own objects, for `ctx.raw()`
   * @param transport.isAnswered whether a handler answered through those
   */
  async answer({ url, method, headers, body }, { env = {}, raw, send, isAnswered }) {
    const { protocol, pathname, searchParams } = new URL(url);
    const ctx = createContext(
      {
        provider: this.id,
        protocol: protocol.slice(0, -1),
        id: crypto.randomUUID(),
        method,
        path: pathname,
        query: collect(searchParams),
        headers,
        env,
        files: {},
        raw,
      },
      { send: (response) => send(encode(response)), isAnswered }
    );
    try {
      Object.assign(ctx, await readBody({ headers, body }, this.bodyLimit));
    } catch (err) {
      await ctx.respond({
        status: err.status || 400,
        body: err.status ? err.message : "Bad request",
      });
      return;
    }
    await this.handle(ctx);
  }
}

/** Turns a response into what goes over the wire. A transport only has to send it. */
function encode({ status, headers, body }) {
  // What `Response` accepts, so that a status is as valid on one platform as on the next.
  if (status < 200 || status > 599) throw new RangeError(`Invalid status: ${status}`);
  const fields = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined && value !== null) fields[name.toLowerCase()] = value;
  }
  if (body === null || body === undefined || WITHOUT_BODY.includes(status)) {
    return { status, headers: fields, content: null };
  }
  const isBinary = body instanceof Uint8Array;
  const isText = typeof body === "string";
  fields["content-type"] ??= isText
    ? "text/html; charset=utf-8"
    : isBinary
      ? "application/octet-stream"
      : "application/json";
  return { status, headers: fields, content: isBinary || isText ? body : JSON.stringify(body) };
}

function createResponse({ status, headers: fields, content }) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(fields)) {
    for (const item of [value].flat()) headers.append(name, item);
  }
  return new Response(content, { status, headers });
}

const isHTTP = (ctx) => ctx.protocol === "http" || ctx.protocol === "https";

/** Runs `handler` for HTTP requests only. */
export function ifHTTP(handler) {
  return function ifHTTPMiddleware(ctx, next, eventName) {
    return isHTTP(ctx) ? handler(ctx, next, eventName) : next();
  };
}

/** Runs `handler` only for HTTP requests with this method. */
export function ifHTTPMethod(method, handler) {
  return ifHTTP(function ifHTTPMethodMiddleware(ctx, next, eventName) {
    return ctx.method === method ? handler(ctx, next, eventName) : next();
  });
}
