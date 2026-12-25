import crypto from "node:crypto";
import http from "node:http";
import https from "node:https";
import { Provider, createContext } from "@emitterware/core";
import { collect, readBody } from "./body.js";

const MEBIBYTE = 1024 * 1024;

export class HTTPServer extends Provider {
  /**
   * @param options.server an existing server to serve on, in place of a new one
   * @param options.bodyLimit the most bytes of a request body to accept
   * Any other option goes to `http.createServer`, or `https.createServer`.
   */
  constructor({
    app,
    onError,
    protocol = "http",
    id = protocol,
    port = 4357,
    hostname = "localhost",
    bodyLimit = MEBIBYTE,
    server,
    ...serverConfig
  } = {}) {
    super({ app, id, onError });
    Object.assign(this, { protocol, port, hostname, bodyLimit });
    this.server = server || (protocol === "https" ? https : http).createServer(serverConfig);
    this.server.on("request", this.requestHandler);
  }

  /** Resolves with the bound address, or rejects if the port can't be used. */
  listen(port = this.port, hostname = this.hostname) {
    return new Promise((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, hostname, () => {
        this.server.off("error", reject);
        resolve(this.server.address());
      });
    });
  }

  close() {
    return new Promise((resolve, reject) => {
      this.server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  requestHandler = async (request, response) => {
    const [path, search = ""] = request.url.split(/\?(.*)/s);
    const ctx = createContext(
      {
        provider: this.id,
        protocol: this.protocol,
        id: crypto.randomUUID(),
        method: request.method,
        path,
        query: collect(new URLSearchParams(search)),
        headers: request.headers,
        files: {},
        raw: () => ({ req: request, res: response }),
      },
      {
        send: (result) => writeResponse(response, result),
        isAnswered: () => response.headersSent,
      }
    );

    try {
      Object.assign(ctx, await readBody(request, this.bodyLimit));
    } catch (err) {
      // The rest of the body is unread, so this connection can't carry another request.
      return ctx.respond({
        status: err.status || 400,
        headers: { connection: "close" },
        body: err.status ? err.message : "Bad request",
      });
    }
    return this.handle(ctx);
  };
}
export default HTTPServer;

function writeResponse(response, { status, headers, body }) {
  const isBinary = body instanceof Uint8Array;
  const isText = typeof body === "string";
  const isEmpty = body === null || body === undefined;
  // Encoded before anything is written, so a body that can't be encoded can still be a 500.
  const content = isEmpty ? undefined : isBinary || isText ? body : JSON.stringify(body);

  const hasType = Object.keys(headers).some((name) => name.toLowerCase() === "content-type");
  const defaultType = isText
    ? "text/html; charset=utf-8"
    : isBinary
      ? "application/octet-stream"
      : "application/json";
  response.writeHead(
    status,
    isEmpty || hasType ? headers : { ...headers, "content-type": defaultType }
  );
  response.end(content);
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

/** Adapts one or more plain `(req, res)` handlers. The chain goes on if none of them answers. */
export function convertMiddleware(handler) {
  if (Array.isArray(handler)) return handler.map(convertMiddleware);
  return async function rawMiddleware(ctx, next) {
    const { req, res } = ctx.raw();
    await handler(req, res);
    if (!ctx.responded) return next();
  };
}
