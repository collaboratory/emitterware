# @emitterware/websocket

WebSocket server and client for [Emitterware](https://github.com/collaboratory/emitterware).

```shell
npm install @emitterware/core@2 @emitterware/websocket@2
```

## Server

```js
import { WebsocketServer } from "@emitterware/websocket";

const websocket = new WebsocketServer({ app });
await websocket.listen(3005);
```

To share a port with `@emitterware/http`, pass its server instead of calling `listen`:

```js
new WebsocketServer({ app, server: http.server });
```

It takes `app`, `id`, `onError`, `port` and `hostname`, like the HTTP server. Other options go to [ws](https://github.com/websockets/ws). Messages are limited to 1 MiB, unless you set `maxPayload`.

## Client

```js
import { WebsocketClient } from "@emitterware/websocket/client";

const client = new WebsocketClient({ url: "ws://localhost:3005" });
await client.app.promise("connect");

const { status, body } = await client.fetch("books", { title: "Emma" });
client.on("news", ({ body }) => console.log(body)); // The server can send requests too.
```

It uses the standard `WebSocket`, so it runs in browsers. It emits `connect`, `disconnect` and `error`.

## Messages

Any WebSocket client can take part. A request is `{ id, path, body }`, and its response is `{ id, status, body }`. Leave out `id` if you don't need an answer.
