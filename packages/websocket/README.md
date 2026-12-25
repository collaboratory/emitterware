# @emitterware/websocket

WebSockets for [Emitterware](https://github.com/collaboratory/emitterware), on Node, Bun, Cloudflare Workers, and anything else that has a socket to give.

```shell
npm install @emitterware/core@2 @emitterware/websocket@2
```

## On Node

Node has no WebSocket server, so this one uses [ws](https://github.com/websockets/ws). Install it too, with `npm install ws@8`.

```js
import { WebsocketServer } from "@emitterware/websocket/node";

const websocket = new WebsocketServer({ app });
await websocket.listen(3005);
```

To share a port with `@emitterware/http`, pass its server instead of calling `listen`:

```js
new WebsocketServer({ app, server: http.server });
```

It takes `app`, `id`, `onError`, `port` and `hostname`, like the HTTP server. Messages are limited to 1 MiB, unless you set `maxPayload`. Other options go to ws.

## On Bun and Cloudflare Workers

These have sockets of their own. Each platform's `WebsocketServer` has a `fetch` for the requests that open one, and takes `app`, `id`, `onError` and `maxPayload`.

```js
import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/bun";

const http = new HTTPProvider({ app });
const websocket = new WebsocketServer({ app });

Bun.serve({
  port: 3000,
  fetch: (request, server) =>
    isUpgrade(request) ? websocket.fetch(request, server) : http.fetch(request),
  websocket: websocket.websocket,
});
```

```js
import { WebsocketServer } from "@emitterware/websocket/workers";

export default {
  fetch(request, env, context) {
    if (isUpgrade(request)) return websocket.fetch(request, env);
    return http.fetch(request, env, context);
  },
};
```

## With your own sockets

`WebsocketProvider` needs only something with `send`, `close` and `readyState`. Pass each message to `receive`, or call `attach` once for a standard `WebSocket`:

```js
import { WebsocketProvider } from "@emitterware/websocket";

const websocket = new WebsocketProvider({ app });
websocket.attach(sock, { headers }); // Or websocket.receive(sock, message, { headers })
```

[SPEC.md](https://github.com/collaboratory/emitterware/blob/main/SPEC.md#transports) has the contract.

## Client

```js
import { WebsocketClient } from "@emitterware/websocket";

const client = new WebsocketClient({ url: "ws://localhost:3005" });
await client.app.promise("connect");

const { status, body } = await client.fetch("books", { title: "Emma" });
client.on("news", ({ body }) => console.log(body)); // The server can send requests too.
```

It uses the standard `WebSocket`, so it runs in browsers. It emits `connect`, `disconnect` and `error`.

## Messages

Any WebSocket client can take part. A request is `{ id, path, body }`, and its response is `{ id, status, body }`. Leave out `id` if you don't need an answer.
