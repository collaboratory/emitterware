# Roadmap

## Where this is going

**One handler, any input source.** This goal has lasted through every version. In 2018 it was "context contracts" ([issue 7](https://github.com/collaboratory/emitterware/issues/7)), and in 2021 it became the README's reason for the project to exist.

The way there has changed. The 2018 to 2020 branches hold a full-stack framework of 17 packages, with auth, sessions, a bundler and a CLI. The 2021 rewrite reduced it to three. The first README called the project opinionated, and the current one says "unopinionated and simple tools".

So the direction is a small core with a strict contract, and more things that can plug into it. A change belongs here if it makes a handler work in more places, or makes the contract easier to trust.

## Now: decisions for a maintainer

1. **Release.** npm has `core` 1.0.1, `http` 0.1.1 and `websocket` 0.0.1. The 2.0.x versions in this repository were never published. Suggested: publish all three together as 2.1.0.
2. **License.** `@emitterware/websocket` declares MIT. The other packages declare nothing, and there is no license file, so nobody else can safely use them.
3. **Leftovers.** Pull requests 17 to 21 update `packages/bundler`, which isn't on this branch, and can be closed. The repository's description still says "opinionated full-stack framework".

## Next: make the contract worth relying on

1. **A third input source.** Two could agree by luck. A queue is the best test, because it has no connection to answer on, and it was planned from the start (issues [3](https://github.com/collaboratory/emitterware/issues/3) and [5](https://github.com/collaboratory/emitterware/issues/5)).
2. **Path parameters.** `books/:id` with `ctx.params`. The `develop` branch has a router to learn from.
3. **Validation.** Handlers check `ctx.body` by hand. A guard could take a schema instead, and answer 400 for them. If it accepts any [Standard Schema](https://standardschema.dev), it works with Zod, Valibot and Effect, and core still depends on nothing.
4. **Cancellation.** A `ctx.signal` that aborts when the client leaves, so that handlers can stop working for nobody.
5. **Streaming.** HTTP bodies are read and written whole, up to 1 MiB for requests. Large uploads and server-sent events need streams.

## Later

- **Observables over a socket.** Both halves exist. A patch first has to say whether it replaces an object or changes part of it: `{ a: { b: 1 } }` can mean either today.
- **Sessions and cookies**, which older READMEs promised as `@emitterware/session`.
- **WebSocket upkeep**: heartbeats, reconnecting, and an allowlist of origins. Until then, check `ctx.headers.origin` if you authenticate sockets by cookie.
- **Signed messages.** An empty `TRANSFORM_JSON_HMAC_SHA256` was removed. The idea is worth a design.

## Not planned

The bundler, CLI, ORM and bundled auth of the older branches. Other projects do these well, and they pull against a small core.
