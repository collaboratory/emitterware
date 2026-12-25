# Any other platform

`HTTPProvider` and `WebsocketProvider` need nothing from a platform but a few functions. The servers for Node, Bun and Workers are written against the same contracts.

## With Request and Response

If your platform speaks the standard `Request` and `Response`, call `fetch`. Deno and many frameworks do, though the tests don't cover them. It also makes tests short, because it needs no server.

```js repl
import { HTTPProvider } from "@emitterware/http";

const http = new HTTPProvider();
http.on("books", ({ query }) => ({ books: ["Emma"], sort: query.sort }));

const request = new Request("http://localhost/books?sort=title");
const response = await http.fetch(request);
console.log(response.status, await response.text());
```

```output
200 {"books":["Emma"],"sort":"title"}
```

## With anything else

`answer` takes the parts of a request, and a transport. The body is null, or an async iterable of bytes. `send` gets an answer that is ready to be written, and `raw` returns whatever `ctx.raw()` should.

```js repl
import { HTTPProvider } from "@emitterware/http";

const http = new HTTPProvider();
http.on("books", () => ({ books: ["Emma"] }));

await http.answer(
  { url: "http://localhost/books", method: "GET", headers: {}, body: null },
  {
    raw: () => ({}),
    send({ status, headers, content }) {
      console.log(status, headers["content-type"]);
      console.log(content);
    },
  }
);
```

```output
200 application/json
{"books":["Emma"]}
```

The [Node server](packages/http/src/node.js) does this with `req` and `res`.

## With your own sockets

A socket is anything with `send`, `close` and `readyState`, which is 1 while it is open. Pass each of its messages to `receive`.

```js repl
import { WebsocketProvider } from "@emitterware/websocket";

const websocket = new WebsocketProvider();
websocket.on("books", () => ({ books: ["Emma"] }));

const sock = {
  readyState: 1,
  send: (message) => console.log(message),
  close: () => {},
};
await websocket.receive(sock, '{"id":1,"path":"books"}');
```

```output
{"id":1,"status":200,"body":{"books":["Emma"]}}
```

Your platform has to refuse messages over `maxPayload`. If the socket is a standard `WebSocket`, call `websocket.attach(sock)` once instead, and that does both. The [Workers server](packages/websocket/src/workers.js) is an example.

The [REPL](/repl) is built like this. It has a network of its own, inside your browser. The [specification](/docs/specification#transports) has the exact rules.
