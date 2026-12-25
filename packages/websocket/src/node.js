import http from "node:http";
import { WebSocketServer } from "ws";
import { WebsocketProvider } from "./provider.js";

function createServer() {
  return http.createServer((request, response) => {
    response.writeHead(426, { connection: "Upgrade", upgrade: "websocket" }).end();
  });
}

/** Serves a `WebsocketProvider` with the "ws" package, as Node has no server of its own. */
export class WebsocketServer extends WebsocketProvider {
  /**
   * @param options.server an HTTP server to share, such as `new HTTPServer().server`
   * Any option that isn't named here goes to the `WebSocketServer` of the "ws" package.
   */
  constructor({
    app,
    onError,
    id,
    maxPayload,
    port = 3005,
    hostname = "localhost",
    server,
    ...config
  } = {}) {
    super({ app, id, onError, maxPayload });
    Object.assign(this, { port, hostname, ownsServer: !server });
    this.http = server || createServer();
    this.server = new WebSocketServer({ ...config, maxPayload: this.maxPayload, server: this.http });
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
    sock.on("message", (data) => this.receive(sock, data, { headers }));
  };
}
