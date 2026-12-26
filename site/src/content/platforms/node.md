# Node

Emitterware runs on Node 22 or later. Node has no WebSocket server of its own, so that one also needs [ws](https://github.com/websockets/ws).

```shell
npm install @emitterware/core@2 @emitterware/http@2 @emitterware/websocket@2 ws@8
```

## Start a server

Both servers share a port here. The handlers are in `./app.js`.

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

For HTTP alone, leave out `WebsocketServer` and ws. For WebSocket alone, call `listen` on the `WebsocketServer`, and leave out its `server` option.

[http](/docs/http) and [websocket](/docs/websocket) list the options, such as `protocol: "https"`.

## Use handlers written for Node

`convertMiddleware` adapts a plain `(req, res)` handler. If it doesn't answer, the next handler runs.

```js node
import { HTTPServer, convertMiddleware } from "@emitterware/http/node";

const http = new HTTPServer();

http.on("*", convertMiddleware((req, res) => {
  if (req.url === "/old") res.end("From a plain handler");
}));
http.on("new", () => "From Emitterware");

await http.listen(3000);
```

```output
GET /old -> 200 From a plain handler
GET /new -> 200 From Emitterware
```

These run after the body has been read, so they can't read it from `req`.
