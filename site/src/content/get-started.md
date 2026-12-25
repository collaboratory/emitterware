# Get started

An HTTP request and a WebSocket message have the same parts: something that says what it is for, some metadata, a body, and an expected answer. Emitterware turns each into the same context, emits it as an event, and sends back what your handler returns.

## A first server

One handler, and two sources that share a port:

```js repl
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http";
import { WebsocketServer } from "@emitterware/websocket";

const app = new Emitterware();
app.on("books", (ctx) => ({ books: ["Emma"], via: ctx.protocol }));

const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server });
await http.listen(3000);
```

```output
GET /books -> 200 {"books":["Emma"],"via":"http"}
WS books -> 200 {"books":["Emma"],"via":"websocket"}
```

`WS books` stands for the message `{"id": 1, "path": "books"}`. A leading slash is ignored, so `/books` and `books` are the same event.

## Run it on your machine

The current versions are not on npm yet, and the older ones there work differently. Until they are published, use a clone. You need Node 22 or later, and pnpm.

```shell
git clone https://github.com/collaboratory/emitterware
cd emitterware
pnpm install
node example/server.js
```

Then, in another terminal:

```shell
node example/client.js
```

The [REPL](/repl) needs no setup. It runs the same source in your browser.

## Next

- [Handlers and order](/docs/handlers) covers guards, fallbacks and wildcards.
- [Answers and errors](/docs/errors) says what the sender gets, whatever happens.
- [Add an input source](/docs/input-sources) connects something new to the handlers you have.
