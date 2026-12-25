# Specification

These are the rules that Emitterware keeps. If the code, the tests and this file disagree, choose the behaviour that serves the people who write handlers, and then make all three agree.

1. **Every rule has a check.** Each section names the model or test that enforces it.
2. **Models run the shipped source.** They import it, and don't restate it.
3. **Every model can fail.** Each has at least one defect in [`scripts/mutants.js`](scripts/mutants.js) that it has to catch.

A model covers every case within its bounds, and says nothing about cases outside them. Each model's first comment says what it covers.

## Events

An `Emitterware` holds handlers, called as `(ctx, next, eventName)`.

- An event runs every handler whose name covers it, and no others. This holds after any sequence of `on` and `off`.
- Handlers run by priority, lowest first, and then in the order they were added. Wildcards follow the same rule, so one added first is a guard, and one added last is a fallback.
- `*` covers every event. A trailing `*` covers every event that starts with what is before it: `admin/*` covers `admin/books`, but not `admin`.
- One leading slash is ignored, so `/books` and `books` are the same event.
- `emit` always returns a promise.

Checked by [`routing.tla.ts`](packages/core/verify/routing.tla.ts).

## Middleware

- A handler decides whether the next one runs, by calling `next()`. A second call rejects.
- The result of a chain is the value of the outermost handler that returned something other than `undefined`. A guard that ends with `await next()` therefore keeps the response of the handler it guards.
- An error rejects the chain, unless a handler further out catches it.

Checked by [`compose.tla.ts`](packages/core/verify/compose.tla.ts).

## Waiting for an event

- `promise(eventName, filter, timeout)` settles once: with the first context that passes the filter, with the filter's error, or with a timeout.
- It only observes. The event still reaches its handlers.
- It leaves no handler or timer behind.

Checked by [`promise.tla.ts`](packages/core/verify/promise.tla.ts).

## Context

Every provider gives its handlers a context with these fields:

| Field | Meaning |
| --- | --- |
| `provider` | The id of the provider that received the request |
| `protocol` | `http`, `https` or `websocket` |
| `id` | The request's id. Null for a WebSocket message without one |
| `method` | The HTTP method, or null |
| `path` | The event's name, as the transport gave it |
| `query` | The query string's values. A repeated key is an array |
| `headers` | The headers of the request, or of the request that opened the socket |
| `body` | The decoded body, or `{}` without one |
| `expectsResponse` | Whether the sender waits for an answer |
| `response` | May be set by a handler, in place of returning a response |
| `responded` | Whether an answer was sent, or is being sent |
| `respond(result)` | Answers now. Returns false if there was an answer already |
| `env` | What the platform passes with a request, such as the bindings on Cloudflare Workers, or `{}` |
| `raw()` | The transport's own objects: `{ request, env, context }`, or `{ req, res }` on Node, or `{ sock }` |

HTTP adds `files`, which holds a `File` for each upload. A binary body is a `Uint8Array`.

## Responses

A handler may return anything. An object made only of `status`, `headers` and `body` is a full response. Any other value is the body of a 200.

- A request gets exactly one answer. If no handler gives one, it is a 404.
- A notification is a WebSocket message without an id. It gets an answer only if a handler gives one.
- If a handler throws, or its response can't be sent, the error goes to the provider's `onError`, and the answer is a 500. The error's details are never sent. `onError` may return a different response.
- Nothing a client sends can end the process.

Checked by [`respond.tla.ts`](packages/core/verify/respond.tla.ts), [`provider.tla.ts`](packages/core/verify/provider.tla.ts), and the tests of each provider.

## WebSocket messages

| Message | Form |
| --- | --- |
| Request | `{ id, path, body }`, or `{ id, path, ...fields }` for short |
| Notification | A request without `id` |
| Response | `{ id, status, body }`, with `headers` if there are any |

- Either peer may send requests.
- A message with a path is a request, and one without is a response. A response is never answered, so two peers can't answer each other forever.
- A message that is neither gets one response with status 400 and no id.

Checked by [`protocol.tla.ts`](packages/websocket/verify/protocol.tla.ts).

## Transports

`HTTPProvider` and `WebsocketProvider` hold the rules above, and use nothing that belongs to one platform. A platform fulfils a contract, and gets the same behaviour as any other.

For HTTP:

- `answer({ url, method, headers, body }, transport)` handles one request. The body is null, or an async iterable of bytes.
- `transport.send({ status, headers, content })` gets an answer that is ready to be written. It throws if it can't deliver that.
- `transport.raw()` returns the platform's own objects. If a handler can answer through those, `transport.isAnswered()` says whether one did.
- `fetch(request, env, context)` is the same for a platform that speaks the standard `Request` and `Response`. It gives the handlers' promise to `context.waitUntil`, so that work after an answer isn't cut short.
- A body over `bodyLimit` gets a 413 without waiting for its end.

For WebSocket:

- A socket has `send`, `close` and `readyState`, as a standard `WebSocket` does.
- `receive(sock, message, { headers, env })` handles one message. The platform closes a socket whose message is over `maxPayload`, with code 1009.
- `attach(sock, { headers, env })` does both for a standard `WebSocket`.

Checked by [`contract.js`](test/platforms/contract.js), which runs against real servers on Node, Bun and workerd, and against the network of the website's REPL.

## Emitter and Observable

- An `Emitter` calls every handler that was registered when the emission began, whatever those handlers add or remove.
- Each write to an `Observable`, at any depth, emits one `change` from the root. Its patch leads to the new value.
- An object that is moved within the data still emits. An object that is removed no longer reaches the root.
- Only plain objects and arrays are observed. Dates, Maps and class instances are returned as they are.
- `on`, `off` and `emit` are the Observable's own, and hide data under the same names.

Checked by [`emitter.tla.ts`](packages/core/verify/emitter.tla.ts) and [`observable.tla.ts`](packages/core/verify/observable.tla.ts).
