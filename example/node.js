import { HTTPServer } from "@emitterware/http/node";
import { WebsocketServer } from "@emitterware/websocket/node";
import { createApp } from "./app.js";

const app = createApp();
const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server }); // On the same port.

const { port } = await http.listen(process.env.PORT ?? 3000);
console.log(`Listening on http://localhost:${port} and ws://localhost:${port}`);
