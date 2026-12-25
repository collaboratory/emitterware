import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/bun";
import { createApp } from "./app.js";

const app = createApp();
const http = new HTTPProvider({ app });
const websocket = new WebsocketServer({ app });

const { port } = Bun.serve({
  port: process.env.PORT ?? 3000,
  fetch: (request, server) =>
    isUpgrade(request) ? websocket.fetch(request, server) : http.fetch(request),
  websocket: websocket.websocket,
});
console.log(`Listening on http://localhost:${port} and ws://localhost:${port}`);
