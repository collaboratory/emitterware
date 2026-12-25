import http from "node:http";
import { Provider } from "@emitterware/core";
import { WebSocketServer } from "ws";
import { receive } from "./messages.js";

const MEBIBYTE = 1024 * 1024;

function createServer() {
  return http.createServer((request, response) => {
    response.writeHead(426, { connection: "Upgrade", upgrade: "websocket" }).end();
  });
}

export class WebsocketServer extends Provider {
  /**
   * @param options.server an HTTP server to share, such as `new HTTPServer().server`
   * Any other option goes to the `WebSocketServer` of the "ws" package.
   */
  constructor({
    app,
    onError,
    id = "websocket",
    port = 3005,
    hostname = "localhost",
    maxPayload = MEBIBYTE,
    server,
    ...config
  } = {}) {
    super({ app, id, onError });
    Object.assign(this, { port, hostname, ownsServer: !server });
    this.http = server || createServer();
    this.server = new WebSocketServer({ ...config, maxPayload, server: this.http });
    this.server.on("connection", this.connectionHandler);
    // "ws" repeats the errors of the HTTP server. listen() reports those before it is ready.
    this.server.on("error", (err) => this.http.listening && console.error(err));
  }

  /** Resolves with the bound address. Not needed on a shared server that already listens. */
  listen(port = this.port, hostname = this.hostname) {
    return new Promise((resolve, reject) => {
      this.http.once("error", reject);
      this.http.listen(port, hostname, () => {
        this.http.off("error", reject);
        resolve(this.http.address());
      });
    });
  }

  /** Disconnects every client. A shared HTTP server is left running. */
  async close() {
    for (const sock of this.server.clients) sock.terminate();
    await new Promise((resolve) => this.server.close(resolve));
    if (this.ownsServer) await new Promise((resolve) => this.http.close(resolve));
  }

  connectionHandler = (sock, { headers }) => {
    // "ws" closes the socket on a protocol error. Unheard, the error would end the process.
    sock.on("error", () => {});
    sock.on("message", (data) => receive(this, sock, data, { headers }));
  };
}
export default WebsocketServer;

/** Runs `handler` for WebSocket messages only. */
export function ifWebsocket(handler) {
  return function ifWebsocketMiddleware(ctx, next, eventName) {
    return ctx.protocol === "websocket" ? handler(ctx, next, eventName) : next();
  };
}
