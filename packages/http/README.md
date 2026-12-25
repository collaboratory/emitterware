# @emitterware/http

HTTP server and client for [Emitterware](https://github.com/collaboratory/emitterware).

```shell
npm install @emitterware/core@2 @emitterware/http@2
```

## Server

```js
import { HTTPServer, ifHTTPMethod } from "@emitterware/http";

const http = new HTTPServer({ app });

http.on("/health", () => "ok"); // HTTP only. app.on serves every provider.
app.on("books", ifHTTPMethod("GET", getBooks));

await http.listen(3000);
```

| Option | Default | |
| --- | --- | --- |
| `app` | a new one | The Emitterware to emit requests on |
| `id` | the protocol | Identifies this provider in `ctx.provider` |
| `onError` | logs the error | Called with `(err, ctx)`. May return a response |
| `protocol` | `"http"` | `"https"` takes its `key` and `cert` here too |
| `port`, `hostname` | `4357`, `"localhost"` | What `listen()` uses by default |
| `bodyLimit` | 1 MiB | A larger request body gets a 413 |
| `server` | a new one | An existing server to use |

JSON, forms and uploads are decoded into `ctx.body` and `ctx.files`. `convertMiddleware` adapts plain `(req, res)` handlers. They run after the body has been read.

## Client

```js
import { HTTPClient } from "@emitterware/http/client";

const client = new HTTPClient({ baseUrl: "https://example.com" });
const { status, headers, body } = await client.fetch("/books", { method: "POST" }, { title: "Emma" });
```

It uses the standard `fetch`, and takes the same options. The client's `app` also emits `status`, `response` and `error` for each request. A `status` handler can set `ctx.abort`, or set `ctx.pipeTo` to stream the body elsewhere.
