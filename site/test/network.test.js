import { LIMIT, options } from "../../test/platforms/app.js";
import { describeContract } from "../../test/platforms/contract.js";
import { HTTPServer } from "../src/lib/network/http.js";
import { WebSocket, fetch } from "../src/lib/network/index.js";
import { WebsocketServer } from "../src/lib/network/websocket-server.js";

async function start() {
  const http = new HTTPServer({ ...options, bodyLimit: LIMIT });
  new WebsocketServer({ ...options, maxPayload: LIMIT, server: http.server });
  const { port } = await http.listen(0);
  return { url: `http://localhost:${port}`, close: () => http.close(), fetch, WebSocket };
}

describeContract("The network of the REPL", start, { isStreaming: false });
