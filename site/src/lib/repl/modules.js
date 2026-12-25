import * as core from "@emitterware/core";
import * as http from "@emitterware/http";
import * as websocket from "@emitterware/websocket";
import * as httpServer from "../network/http.js";
import * as websocketServer from "../network/websocket-server.js";

/** What code in the REPL can import. All but the network is the packages' own source. */
export const modules = {
  "@emitterware/core": core,
  "@emitterware/http": http,
  "@emitterware/http/node": httpServer,
  "@emitterware/websocket": websocket,
  "@emitterware/websocket/node": websocketServer,
};
