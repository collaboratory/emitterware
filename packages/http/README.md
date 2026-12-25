# @emitterware/http

HTTP for [Emitterware](https://github.com/collaboratory/emitterware), on Node, Bun, Cloudflare Workers, and anything else that speaks the standard `Request` and `Response`.

```shell
npm install @emitterware/core@2 @emitterware/http@2
```

## On Node

```js
import { ifHTTPMethod } from "@emitterware/http";
import { HTTPServer } from "@emitterware/http/node";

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
| `bodyLimit` | 1 MiB | A larger request body gets a 413 |
| `protocol` | `"http"` | `"https"` takes its `key` and `cert` here too |
| `port`, `hostname` | `4357`, `"localhost"` | What `listen()` uses by default |
| `server` | a new one | An existing server to use |

JSON, forms and uploads are decoded into `ctx.body` and `ctx.files`. `convertMiddleware` adapts plain `(req, res)` handlers. They run after the body has been read.

## On Bun and Cloudflare Workers

`HTTPProvider` takes the first four options. Its `fetch` turns a `Request` into a `Response`, and works on its own, without a platform.

```js
import { HTTPProvider } from "@emitterware/http";

const http = new HTTPProvider({ app });

Bun.serve({ port: 3000, fetch: http.fetch }); // Bun
export default { fetch: http.fetch }; // Cloudflare Workers

const response = await http.fetch(new Request("http://localhost/books")); // A test
```

On Workers, handlers find the bindings in `ctx.env`.

## On another transport

`answer(request, { send, raw })` handles a request from anywhere else. [`node.js`](https://github.com/collaboratory/emitterware/blob/main/packages/http/src/node.js) is an implementation, and [SPEC.md](https://github.com/collaboratory/emitterware/blob/main/SPEC.md#transports) has the contract.

## Client

```js
import { HTTPClient } from "@emitterware/http";

const client = new HTTPClient({ baseUrl: "https://example.com" });
const { status, headers, body } = await client.fetch("/books", { method: "POST" }, { title: "Emma" });
```

It uses the standard `fetch`, and takes the same options. The client's `app` also emits `status`, `response` and `error` for each request. A `status` handler can set `ctx.abort`, or set `ctx.pipeTo` to a `WritableStream` that receives the body.
