import { HTTPServer } from "@emitterware/http/node";
import { WebsocketServer } from "@emitterware/websocket/node";
import { LIMIT, options } from "./app.js";

const http = new HTTPServer({ ...options, bodyLimit: LIMIT });
new WebsocketServer({ ...options, maxPayload: LIMIT, server: http.server });
const { port } = await http.listen(0);
console.log(`http://localhost:${port}`);
