import http from "node:http";
import https from "node:https";
import { HTTPProvider } from "./provider.js";

/** Serves an `HTTPProvider` with Node's own server. */
export class HTTPServer extends HTTPProvider {
  /**
   * @param options.server an existing server to serve on, in place of a new one
   * Any option that isn't named here goes to `http.createServer`, or `https.createServer`.
   */
  constructor({
    app,
    onError,
    bodyLimit,
    protocol = "http",
    id = protocol,
    port = 4357,
    hostname = "localhost",
    server,
    ...serverConfig
  } = {}) {
    super({ app, id, onError, bodyLimit });
    Object.assign(this, { protocol, port, hostname });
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

  requestHandler = (req, res) =>
    this.answer(
      {
        url: createURL(this.protocol, req.url),
        method: req.method,
        headers: req.headers,
        body: req,
      },
      {
        raw: () => ({ req, res }),
        isAnswered: () => res.headersSent,
        send({ status, headers, content }) {
          if (content !== null) headers["content-length"] = Buffer.byteLength(content);
          // With some of the request unread, this connection can't carry another.
          if (!req.complete) headers.connection = "close";
          res.writeHead(status, headers).end(content);
        },
      }
    );
}

/** A client may send a whole URL. Its scheme and host are only claims, so they are ignored. */
function createURL(protocol, target) {
  const path = target.replace(/^https?:\/\/[^/?]*/i, "");
  return `${protocol}://localhost${path.startsWith("/") ? "" : "/"}${path}`;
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
