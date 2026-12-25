import { bind, unbind } from "./ports.js";

/** What listens on a port of the network in memory, for up to one provider of each kind. */
export class Listener {
  http = null;
  websocket = null;
  #port = null;

  async listen(port) {
    this.#port = bind(port, this);
    return { port: this.#port, address: "127.0.0.1", family: "IPv4" };
  }

  async close() {
    if (this.#port === null) throw new Error("Server is not running.");
    unbind(this.#port);
    this.#port = null;
  }
}
