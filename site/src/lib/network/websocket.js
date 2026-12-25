import { isLocal, serverAt } from "./ports.js";

const NativeWebSocket = globalThis.WebSocket;

/** A `WebSocket` for the servers in memory. */
class LocalWebSocket extends EventTarget {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = LocalWebSocket.CONNECTING;
  #server;

  constructor(url) {
    super();
    this.url = String(url);
    setTimeout(() => this.#connect(new URL(url)));
  }

  #connect(url) {
    const accept = serverAt(url)?.acceptSocket;
    if (!accept) {
      const error = new Error(`connect ECONNREFUSED 127.0.0.1:${url.port}`);
      this.#dispatch(Object.assign(new Event("error"), { error }));
      this.disconnect(1006, "");
      return;
    }
    this.readyState = LocalWebSocket.OPEN;
    this.#server = accept(this, { url: url.pathname + url.search, headers: { host: url.host } });
    this.#dispatch(new Event("open"));
  }

  send(data) {
    if (this.readyState === LocalWebSocket.CONNECTING) {
      throw new DOMException("The connection is not open yet", "InvalidStateError");
    }
    if (this.readyState === LocalWebSocket.OPEN) {
      setTimeout(() => this.#server.message(String(data)));
    }
  }

  close(code = 1000, reason = "") {
    if (this.readyState !== LocalWebSocket.OPEN) return;
    this.readyState = LocalWebSocket.CLOSING;
    setTimeout(() => this.#server.close(code, reason));
  }

  /** Called by the server's end. */
  receive(data) {
    setTimeout(() => {
      if (this.readyState === LocalWebSocket.OPEN) {
        this.#dispatch(Object.assign(new Event("message"), { data }));
      }
    });
  }

  /** Called by the server's end. */
  disconnect(code, reason) {
    // After any message that was sent before it.
    setTimeout(() => {
      this.readyState = LocalWebSocket.CLOSED;
      this.#dispatch(Object.assign(new Event("close"), { code, reason }));
    });
  }

  #dispatch(event) {
    this.dispatchEvent(event);
    this[`on${event.type}`]?.(event);
  }
}

/** Connects to the servers in memory for localhost, and to the real network for the rest. */
export const WebSocket = new Proxy(LocalWebSocket, {
  construct: (target, [url, protocols]) =>
    isLocal(new URL(url)) ? new LocalWebSocket(url) : new NativeWebSocket(url, protocols),
});
