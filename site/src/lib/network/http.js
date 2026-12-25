/**
 * Stands in for "@emitterware/http/node". It serves the same `HTTPProvider`, on the network
 * in memory instead of Node's.
 */
import { HTTPProvider } from "@emitterware/http";
import { Listener } from "./listener.js";

export class HTTPServer extends HTTPProvider {
  constructor({ port = 4357, server = new Listener(), ...options } = {}) {
    super(options);
    Object.assign(this, { port, server });
    server.http = this;
  }

  listen(port = this.port) {
    return this.server.listen(port);
  }

  close() {
    return this.server.close();
  }
}

export function convertMiddleware() {
  throw new Error("There is no `req` or `res` here. They only exist on Node.");
}
