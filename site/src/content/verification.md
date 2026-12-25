# How it is checked

Tests run the cases that someone thought of. Emitterware also has models, which run every case within a set of bounds.

## Models run the shipped source

Each model in `packages/*/verify` imports the code that you would install. It says which steps can happen, such as a handler being added, a message arriving or a timer firing, and what must always hold. [tla-ts](https://github.com/aidenybai/tla-ts) then runs them in every order.

| Model | What it checks |
| --- | --- |
| [routing](packages/core/verify/routing.tla.ts) | Which handlers run for an event, and in what order |
| [compose](packages/core/verify/compose.tla.ts) | What `next()` does, and which value a chain returns |
| [promise](packages/core/verify/promise.tla.ts) | That waiting for an event settles once, and leaves nothing behind |
| [respond](packages/core/verify/respond.tla.ts) | That a context answers at most once |
| [provider](packages/core/verify/provider.tla.ts) | That each request gets one answer, whatever its handlers do |
| [emitter](packages/core/verify/emitter.tla.ts) | That handlers can add and remove handlers while an event is sent |
| [observable](packages/core/verify/observable.tla.ts) | That each write emits one change, wherever the data has moved |
| [protocol](packages/websocket/verify/protocol.tla.ts) | That WebSocket peers get their answers, and never answer each other forever |

## The models are checked too

A model that can't fail proves nothing. So [mutants.js](scripts/mutants.js) lists known defects, and `pnpm verify --mutants` puts each one into a copy of the source. The run fails if any model misses its defect. Some of them are bugs that this repository really had.

## What this doesn't show

- A model says nothing about cases outside its bounds. The first comment in each file gives them.
- The models use stand-ins for the network. The tests cover real HTTP and WebSocket connections, on Node, Bun and Cloudflare's runtime.
- Types, speed and memory use aren't modelled.

## Run it

```shell
pnpm test               # tests
pnpm verify             # every model
pnpm verify --mutants   # every known defect
```

These docs are checked as well. Each example with an output here runs in the tests, and its output has to match.
