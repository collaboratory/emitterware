import * as core from "@emitterware/core";
import * as http from "@emitterware/http";
import * as httpClient from "@emitterware/http/client";
import * as httpServer from "@emitterware/http/server";
import * as websocket from "@emitterware/websocket";
import * as websocketClient from "@emitterware/websocket/client";
import * as websocketServer from "@emitterware/websocket/server";

/** What code in the REPL can import. */
export const modules = {
  "@emitterware/core": core,
  "@emitterware/http": http,
  "@emitterware/http/client": httpClient,
  "@emitterware/http/server": httpServer,
  "@emitterware/websocket": websocket,
  "@emitterware/websocket/client": websocketClient,
  "@emitterware/websocket/server": websocketServer,
};
