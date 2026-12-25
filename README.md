# Emitterware

Write a handler once, and call it from any input source.

An HTTP request and a WebSocket message have the same parts: something that says what it is for, some metadata, a body, and an expected answer. Emitterware turns each into the same context, emits it as an event, and sends back what your handler returns.

```js
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http";
import { WebsocketServer } from "@emitterware/websocket";

const app = new Emitterware();
app.on("books", () => ({ books: ["Emma"] }));

const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server });
await http.listen(3000);
```

`GET /books` and the message `{"id": 1, "path": "books"}` now run the same handler.

| Package | What it does |
| --- | --- |
| [`@emitterware/core`](packages/core) | Events with middleware, the context, and the base of every provider |
| [`@emitterware/http`](packages/http) | HTTP server and client |
| [`@emitterware/websocket`](packages/websocket) | WebSocket server and client |

[SPEC.md](SPEC.md) defines how they behave, and [ROADMAP.md](ROADMAP.md) says where they are going. The versions in this repository are not on npm yet.

## Try it

You need Node 22 or later, and pnpm.

```shell
pnpm install
node example/server.js
```

Then, in another terminal:

```shell
node example/client.js
```

## Develop

```shell
pnpm test               # tests
pnpm verify             # model checks the source with tla-ts
pnpm verify --mutants   # checks that the models catch known defects
```

[tla-ts](https://github.com/aidenybai/tla-ts) runs the shipped source through every order of events within a model's bounds. Use Node 26 for it, because it takes much longer to start on older versions.
