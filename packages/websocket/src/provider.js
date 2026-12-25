import { Provider } from "@emitterware/core";
import { receive } from "./messages.js";

const MEBIBYTE = 1024 * 1024;
const TOO_BIG = 1009;

/**
 * Serves sockets that a platform opens. A socket is anything with `send`, `close` and
 * `readyState`, and each message from one goes to `receive`. An implementation such as
 * node.js only has to open the sockets, and to pass their messages on.
 */
export class WebsocketProvider extends Provider {
  /** @param options.maxPayload the most bytes of a message to accept */
  constructor({ app, onError, id = "websocket", maxPayload = MEBIBYTE } = {}) {
    super({ app, id, onError });
    this.maxPayload = maxPayload;
  }

  /**
   * Handles one message. The platform has to enforce `maxPayload`.
   *
   * @param request.headers the headers of the request that opened the socket
   * @param request.env what the platform passed with it, such as the bindings on Workers
   */
  receive(sock, data, request) {
    return receive(this, sock, data, request);
  }

  /** Handles every message of a standard `WebSocket`, which has no limit of its own. */
  attach(sock, request) {
    sock.binaryType = "arraybuffer";
    sock.addEventListener("message", ({ data }) => {
      if (new Blob([data]).size > this.maxPayload) sock.close(TOO_BIG, "Message too big");
      else this.receive(sock, data, request);
    });
  }
}

/** Whether a `Request` asks for a WebSocket. */
export function isUpgrade(request) {
  return request.headers.get("upgrade")?.toLowerCase() === "websocket";
}

/** The answer to a `Request` that doesn't. */
export function upgradeRequired() {
  const headers = { connection: "Upgrade", upgrade: "websocket" };
  return new Response(null, { status: 426, headers });
}

/** Runs `handler` for WebSocket messages only. */
export function ifWebsocket(handler) {
  return function ifWebsocketMiddleware(ctx, next, eventName) {
    return ctx.protocol === "websocket" ? handler(ctx, next, eventName) : next();
  };
}
