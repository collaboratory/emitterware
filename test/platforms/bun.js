import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/bun";
import { LIMIT, options } from "./app.js";

const http = new HTTPProvider({ ...options, bodyLimit: LIMIT });
const websocket = new WebsocketServer({ ...options, maxPayload: LIMIT });
const { port } = Bun.serve({
  port: 0,
  fetch: (request, server) => (isUpgrade(request) ? websocket : http).fetch(request, server),
  websocket: websocket.websocket,
});
console.log(`http://localhost:${port}`);
