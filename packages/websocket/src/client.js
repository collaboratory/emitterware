import { Provider } from "@emitterware/core";
import { receive } from "./messages.js";

/**
 * Connects at once, and emits "connect", "disconnect" and "error". Requests from the
 * server are emitted under their path, and its responses as "response" and under their id.
 */
export class WebsocketClient extends Provider {
  constructor({ url = "ws://localhost:3005/", protocols, app, onError, id = "ws.client" } = {}) {
    super({ app, id, onError });
    this.client = new WebSocket(url, protocols);
    this.client.binaryType = "arraybuffer";
    this.client.addEventListener("open", this.openHandler);
    this.client.addEventListener("message", this.messageHandler);
    this.client.addEventListener("close", ({ code, reason }) =>
      this.app.emit("disconnect", this.createContext({ code, reason }))
    );
    this.client.addEventListener("error", (event) =>
      this.app.emit("error", this.createContext({ error: event.error ?? event }))
    );
  }

  send(message) {
    this.client.send(JSON.stringify(message));
  }

  /** Sends a request, and resolves with its `{ status, headers, body }`. */
  async fetch(path, body, { timeout = 10000 } = {}) {
    const id = crypto.randomUUID();
    this.send({ id, path, body });
    const { response } = await this.app.promise(id, false, timeout);
    return response;
  }

  close(code, reason) {
    this.client.close(code, reason);
  }

  createContext(fields) {
    return {
      provider: this.id,
      protocol: "websocket",
      response: null,
      respond: (message) => this.send(message),
      ...fields,
    };
  }

  /** A "connect" handler may return the first message to send, or set it as `ctx.response`. */
  openHandler = async () => {
    const ctx = this.createContext();
    const message = (await this.app.emit("connect", ctx)) ?? ctx.response;
    if (message) this.send(message);
  };

  messageHandler = ({ data }) =>
    receive(this, this.client, data, { onResponse: this.responseHandler });

  responseHandler = async ({ id, response }) => {
    const ctx = this.createContext({ id, response });
    await this.app.emit("response", ctx);
    if (id !== undefined) await this.app.emit(id, ctx);
  };
}
