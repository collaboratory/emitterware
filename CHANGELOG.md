# Changelog

## 2.1.0

This release repairs the 2021 ESM rewrite, which couldn't be installed from a clone. Versions 2.0.x were never published, so changes are listed against the code in this repository. All packages now share one version.

### Security

- A POST request, a WebSocket message that isn't JSON, or an error in a handler no longer ends the process.
- The WebSocket message `{"path": "constructor"}` no longer returns the server's internal state.
- Request bodies and WebSocket messages are limited to 1 MiB. Change this with `bodyLimit` and `maxPayload`.
- `ifWebsocket` and `ifHTTPMethod` run their handlers. They always skipped them, so a guard inside one did nothing.

### Changed

- Handlers run in the order they were added, wildcards included. Later ones ran first, in most cases.
- Every provider takes one options object, and starts with `await provider.listen()`. `new WebsocketServer()` returns the server, and no longer its `app`.
- HTTP and WebSocket handlers receive the same context. `ctx.request` and `ctx.response()` are replaced by its fields and `ctx.raw()`. See [SPEC.md](SPEC.md).
- WebSocket responses have the form `{ id, status, body }`.
- Nothing depends on Node except the servers for it, which moved to `@emitterware/http/node` and `@emitterware/websocket/node`. They fulfil the same contracts as any other platform.
- `ws` is no longer a dependency of `@emitterware/websocket`. Install it yourself for the Node server, which is all that uses it.
- Binary bodies are a `Uint8Array`.
- `emit` always returns a promise.
- `HTTPClient` uses `fetch`. It supports HTTPS and browsers, and follows redirects.
- `WebsocketClient` uses the standard `WebSocket`, so it runs in browsers.
- An Observable's patch for a deleted key is `{ key: undefined }`. It was the whole object.
- Node 22 or later is required.

### Added

- Prefix wildcards such as `admin/*`, which the README described but nothing supported.
- Support for Bun and Cloudflare Workers, through `HTTPProvider.fetch`, `@emitterware/websocket/bun` and `@emitterware/websocket/workers`.
- `HTTPProvider` and `WebsocketProvider`, which serve any other platform or transport.
- `WebsocketClient.fetch`, `listen`, `close`, `Provider`, `ifHTTP`, `ifProvider`, `convertMiddleware`, `isUpgrade` and `ctx.env`.
- Types for every entry point.
- The MIT license, for every package. Only `@emitterware/websocket` declared it.
- Models of the core and the WebSocket protocol, checked by tla-ts.
- A website with the docs, and a REPL that runs the packages in the browser.

### Fixed

- `on("*")` and `off("*")` apply to events that already have handlers.
- `promise()` no longer keeps an event from its handlers.
- A guard that ends with `await next()` no longer loses the response.
- `provider.off` removes what `provider.on` added.
- `HTTPClient` keeps the query string, joins bodies without adding line breaks, parses JSON, rejects when a response is cut off, and leaves no handlers behind.
- `HTTPServer` uses the content type that a handler sets, and matches paths that have a query string.
- `Observable` emits for writes at any depth, keeps listeners on nested objects, and can hold null, dates and Maps.
- `Emitter` reaches every handler when one removes itself.

### Removed

- The unused `qs` and `body-parser` dependencies, the empty `crypto.js`, and `TRANSFORM_JSON` with its HMAC variant.

## core 1.0.1 (2021-07-09)

Published to npm, but never committed until now.

- Exported `attachEmitter` and `detachEmitter`. As published, neither worked. They do now.
- Added `toJSON` to `Observable`.
