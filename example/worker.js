import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/workers";
import { createApp } from "./app.js";

const app = createApp();
const http = new HTTPProvider({ app });
const websocket = new WebsocketServer({ app });

export default {
  fetch: (request, env, context) =>
    isUpgrade(request) ? websocket.fetch(request, env) : http.fetch(request, env, context),
};
