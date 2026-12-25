import { Events } from "./events.js";

const OPEN = 1;
const CLOSED = 3;
const TOO_BIG = 1009;

/** The server's end of a connection. The other end is the `WebSocket` in websocket.js. */
class Socket extends Events {
  readyState = OPEN;
  #client;

  constructor(client) {
    super();
    this.#client = client;
  }

  send(data) {
    this.#client.receive(String(data));
  }

  close(code = 1005, reason = "") {
    if (this.readyState === CLOSED) return;
    this.readyState = CLOSED;
    this.#client.disconnect(code, reason);
    this.emit("close", code, reason);
  }

  terminate() {
    this.close(1006);
  }
}

/** Stands in for the server of the "ws" package. */
export class WebSocketServer extends Events {
  clients = new Set();
  #http;
  #maxPayload;

  constructor({ server, maxPayload = Infinity }) {
    super();
    this.#http = server;
    this.#maxPayload = maxPayload;
    server.acceptSocket = this.#accept;
  }

  /** Called with the client's end. Returns the functions it reaches the server through. */
  #accept = (client, request) => {
    const socket = new Socket(client);
    this.clients.add(socket);
    socket.on("close", () => this.clients.delete(socket));
    this.emit("connection", socket, request);
    return {
      message: (data) => {
        if (new Blob([data]).size > this.#maxPayload) socket.close(TOO_BIG);
        else socket.emit("message", data);
      },
      close: (code, reason) => socket.close(code, reason),
    };
  };

  close(onClosed) {
    delete this.#http.acceptSocket;
    queueMicrotask(() => onClosed?.());
  }
}
