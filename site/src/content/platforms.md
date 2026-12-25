# Platforms

Your handlers don't know what runs them. So the same app works on Node, on Bun and on Cloudflare Workers, and only the file that starts it differs.

In each of these, `./app.js` is where the handlers are.

## Node

Install [ws](https://github.com/websockets/ws) for the WebSocket server, because Node has none: `npm install ws@8`.

```js
import { HTTPServer } from "@emitterware/http/node";
import { WebsocketServer } from "@emitterware/websocket/node";
import { createApp } from "./app.js";

const app = createApp();
const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server }); // On the same port.

const { port } = await http.listen(process.env.PORT ?? 3000);
console.log(`Listening on http://localhost:${port} and ws://localhost:${port}`);
```

## Bun

Bun has a server for both.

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

## Cloudflare Workers

```js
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
```

A Worker may run in many places at once, and they don't share memory. Keep what has to last in a binding, such as KV or D1. Handlers find the bindings in `ctx.env`.

## What is the same

Each request gets the same answer on every platform, down to the limits and errors. One [suite](test/platforms/contract.js) checks that against a real server on each. These parts do differ:

| | Node | Bun and Workers |
| --- | --- | --- |
| `ctx.raw()`, for HTTP | `{ req, res }` | `{ request, env, context }` |
| `ctx.raw()`, for WebSocket | `{ sock }` from ws | `{ sock }` from the platform |
| `ctx.env` | `{}` | The bindings on Workers. On Bun, what you give `http.fetch` after the request |
| `convertMiddleware` | Adapts `(req, res)` handlers | Isn't there |

## Somewhere else

Anything that speaks the standard `Request` and `Response` can call `http.fetch(request)`. Deno and most frameworks do, though the tests don't cover them.

For the rest, there are two small contracts, and the servers above are written against them:

- `HTTPProvider` has `answer(request, transport)`. The transport's part is `send({ status, headers, content })`. The [Node server](packages/http/src/node.js) is an example.
- `WebsocketProvider` has `receive(sock, message)`. A `sock` is anything with `send`, `close` and `readyState`. If it is a standard `WebSocket`, then `attach(sock)` is all you need. The [Workers server](packages/websocket/src/workers.js) is an example.

This is how the [REPL](/repl) works. It has a network of its own, inside your browser. The [specification](/docs/specification#transports) has the exact rules.
