import { Events } from "./events.js";
import { bind, unbind } from "./ports.js";

/** Stands in for `http.Server`, and serves a port of the network in memory. */
export class Server extends Events {
  listening = false;
  #address = null;

  listen(port, hostname, onListening) {
    queueMicrotask(() => {
      try {
        this.#address = { port: bind(port, this), address: "127.0.0.1", family: "IPv4" };
      } catch (err) {
        this.emit("error", err);
        return;
      }
      this.listening = true;
      onListening?.();
    });
    return this;
  }

  address() {
    return this.#address;
  }

  close(onClosed) {
    if (!this.listening) {
      const error = Object.assign(new Error("Server is not running."), {
        code: "ERR_SERVER_NOT_RUNNING",
      });
      queueMicrotask(() => onClosed?.(error));
      return this;
    }
    unbind(this.#address.port);
    this.listening = false;
    queueMicrotask(() => onClosed?.());
    return this;
  }
}

export function createServer(config, onRequest = config) {
  const server = new Server();
  if (typeof onRequest === "function") server.on("request", onRequest);
  return server;
}

export default { Server, createServer };
