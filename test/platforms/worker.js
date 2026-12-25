import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/workers";
import { LIMIT, options } from "./app.js";

const http = new HTTPProvider({ ...options, bodyLimit: LIMIT });
const websocket = new WebsocketServer({ ...options, maxPayload: LIMIT });
options.app.on("env", (ctx) => ({ greeting: ctx.env.GREETING }));

export default {
  fetch: (request, env, context) =>
    (isUpgrade(request) ? websocket : http).fetch(request, env, context),
};
