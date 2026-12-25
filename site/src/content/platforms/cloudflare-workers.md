# Cloudflare Workers

Workers have WebSockets of their own, so there is nothing else to install. You don't need `nodejs_compat` either, because nothing here uses Node.

```shell
npm install @emitterware/core@2 @emitterware/http@2 @emitterware/websocket@2
```

## Write a Worker

Requests that open a WebSocket go to one provider, and all others go to the other. The handlers are in `./app.js`.

```js
import { HTTPProvider } from "@emitterware/http";
import { isUpgrade } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/workers";
import { createApp } from "./app.js";

const app = createApp();
const http = new HTTPProvider({ app });
const websocket = new WebsocketServer({ app });

export default {
  fetch(request, env, context) {
    if (isUpgrade(request)) return websocket.fetch(request, env);
    return http.fetch(request, env, context);
  },
};
```

This is its `wrangler.jsonc`. `npx wrangler dev` then runs it on your computer.

```json
{
  "name": "emitterware-example",
  "main": "worker.js",
  "compatibility_date": "2026-12-01",
  "dev": { "port": 3000 }
}
```

## Use bindings

Handlers find the Worker's bindings in `ctx.env`. This one has `"vars": { "GREETING": "Hello" }` in its configuration. It only takes HTTP, so `http.fetch` is all that it needs.

```js worker
import { HTTPProvider } from "@emitterware/http";

const http = new HTTPProvider();
http.on("greet", ({ env, query }) => `${env.GREETING}, ${query.name}`);

export default { fetch: http.fetch };
```

```output
GET /greet?name=Jane -> 200 Hello, Jane
```

## Know what is different here

- **Memory isn't shared.** Your Worker may run in many places at once, and can restart at any time. Keep what has to last in a binding, such as KV or D1.
- **Sockets are apart for the same reason.** A handler can't count on reaching other clients. That takes a [Durable Object](https://developers.cloudflare.com/durable-objects/), which the tests don't cover yet.
- **Work after an answer goes on.** If a handler calls `ctx.respond()` and continues, `context.waitUntil` keeps the Worker alive until it is done. This is for HTTP.
