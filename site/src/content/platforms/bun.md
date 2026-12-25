# Bun

Bun has a server for HTTP and WebSocket, so there is nothing else to install. The tests use Bun 1.5.

```shell
bun add @emitterware/core@2 @emitterware/http@2 @emitterware/websocket@2
```

## Start a server

Requests that open a WebSocket go to one provider, and all others go to the other. The handlers are in `./app.js`.

```js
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
```

For HTTP alone, `http.fetch` is all that Bun needs:

```js bun
import { HTTPProvider } from "@emitterware/http";

const http = new HTTPProvider();
http.on("ping", () => ({ pong: true }));

Bun.serve({ port: 3000, fetch: http.fetch });
```

```output
GET /ping -> 200 {"pong":true}
```

## Set Bun's own options

`websocket.websocket` is a plain object, with the `message` and `maxPayloadLength` that Bun takes. Add others next to them.

```js bun
import { Emitterware } from "@emitterware/core";
import { WebsocketServer } from "@emitterware/websocket/bun";

const app = new Emitterware();
app.on("ping", () => ({ pong: true }));

const websocket = new WebsocketServer({ app });

Bun.serve({
  port: 3000,
  fetch: websocket.fetch,
  websocket: { ...websocket.websocket, idleTimeout: 60 },
});
```

```output
WS ping -> 200 {"pong":true}
```

Used alone like this, `websocket.fetch` answers any other request with a 426.
