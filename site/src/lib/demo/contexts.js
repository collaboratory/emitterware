import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "../network/http.js";
import { WebSocket, fetch } from "../network/index.js";
import { WebsocketServer } from "../network/websocket-server.js";
import { inspect } from "../repl/inspect.js";

const FIELDS = ["protocol", "method", "path", "body", "expectsResponse"];

/** Sends one request over each transport, and returns what the handler was given. */
export async function compareContexts() {
  const app = new Emitterware();
  const http = new HTTPServer({ app });
  new WebsocketServer({ app, server: http.server });
  const { port } = await http.listen(0);

  const viaHTTP = app.promise("books");
  await fetch(`http://localhost:${port}/books`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: '{"by":"Austen"}',
  });
  const viaWebsocket = app.promise("books");
  const socket = new WebSocket(`ws://localhost:${port}`);
  socket.addEventListener("open", () => socket.send('{"id":1,"path":"books","body":{"by":"Austen"}}'));

  const contexts = [await viaHTTP, await viaWebsocket];
  socket.close();
  await http.close();
  return FIELDS.map((name) => ({ name, values: contexts.map((ctx) => inspect(ctx[name])) }));
}
