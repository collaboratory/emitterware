/**
 * Stands in for "@emitterware/websocket/node". It serves the same `WebsocketProvider`, on
 * the network in memory instead of with the "ws" package.
 */
import { WebsocketProvider } from "@emitterware/websocket";
import { Listener } from "./listener.js";

export class WebsocketServer extends WebsocketProvider {
  constructor({ port = 3005, server, ...options } = {}) {
    super(options);
    Object.assign(this, { port, ownsServer: !server, http: server ?? new Listener() });
    this.http.websocket = this;
  }

  listen(port = this.port) {
    return this.http.listen(port);
  }

  async close() {
    this.http.websocket = null;
    if (this.ownsServer) await this.http.close();
  }
}
