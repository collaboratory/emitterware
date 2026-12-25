# Platforms

Your handlers don't know what runs them. The same app works on every platform, and only the file that starts it differs.

| Platform | For HTTP | For WebSocket |
| --- | --- | --- |
| [Node](/docs/node) | `@emitterware/http/node` | `@emitterware/websocket/node`, and ws |
| [Bun](/docs/bun) | `@emitterware/http` | `@emitterware/websocket/bun` |
| [Cloudflare Workers](/docs/cloudflare-workers) | `@emitterware/http` | `@emitterware/websocket/workers` |
| [Any other](/docs/other-platforms) | `@emitterware/http` | `@emitterware/websocket` |

## What is the same

Each request gets the same answer on every platform, down to the limits and errors. One [suite](test/platforms/contract.js) checks that against a real server on Node, on Bun, and in the runtime of Cloudflare Workers.

## What differs

| Platform | `ctx.raw()`, for HTTP | `ctx.raw()`, for WebSocket | `ctx.env` |
| --- | --- | --- | --- |
| Node | `{ req, res }` | `{ sock }` from ws | `{}` |
| Bun | `{ request, env, context }` | `{ sock }` from Bun | What you give `http.fetch` after the request |
| Cloudflare Workers | `{ request, env, context }` | `{ sock }`, a standard `WebSocket` | The Worker's bindings |

A handler that uses these is tied to its platform. The others can move.
