import { HTTPServer } from "../network/http.js";
import { WebSocket, fetch } from "../network/index.js";
import { WebsocketServer } from "../network/websocket-server.js";
import { app } from "./app.js";

/** Serves the app on the network in memory, and returns a function to send with each transport. */
export async function start() {
  const http = new HTTPServer({ app });
  new WebsocketServer({ app, server: http.server });
  const { port } = await http.listen(0);

  const socket = new WebSocket(`ws://localhost:${port}`);
  await new Promise((resolve) => socket.addEventListener("open", resolve));

  return {
    async http() {
      const response = await fetch(`http://localhost:${port}/books`);
      return `${response.status} ${await response.text()}`;
    },
    websocket() {
      const reply = new Promise((resolve) =>
        socket.addEventListener("message", ({ data }) => resolve(data), { once: true })
      );
      socket.send('{"id":1,"path":"books"}');
      return reply;
    },
  };
}
