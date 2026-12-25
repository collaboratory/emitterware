# @emitterware/core

Write a handler once, and call it from any input source.

```shell
npm install @emitterware/core@2
```

## What is Emitterware?

Most input sources have the same parts:

- **An input** has something that says what it is for, such as a URL, type or channel. It may also have metadata, such as headers or an id, and a body.
- **An output** answers one input. It has a status and a body, and may have metadata.

Emitterware gives them all one shape, so that one handler can serve every source. [`@emitterware/http`](https://github.com/collaboratory/emitterware/tree/main/packages/http) and [`@emitterware/websocket`](https://github.com/collaboratory/emitterware/tree/main/packages/websocket) are such sources, and `Provider` is the base for your own.

## Handlers

A handler takes a context, and returns the response. An object made only of `status`, `headers` and `body` is a full response. Anything else is the body of a 200.

```js
export async function getBooks(ctx) {
  const { conditions = {} } = ctx.body;
  return { books: await Books.where(conditions).fetchAll() };
}

export async function requireUser(ctx, next) {
  ctx.user = await Users.findByToken(ctx.headers.authorization);
  if (!ctx.user) return { status: 401, body: "Not authorized" };
  await next();
}
```

## Events

Handlers run in the order you add them, so put guards first and fallbacks last.

```js
import { Emitterware } from "@emitterware/core";

const app = new Emitterware();

app.on("protected/*", requireUser);
app.on("protected/books", getBooks);
app.on("*", () => ({ status: 404, body: "Not found" }));

await app.emit("protected/books", { headers: {}, body: {} }); // { status: 401, ... }
```

- `app.on(name, handler | handlers, priority = 0)` adds handlers. Lower priorities run first.
- `app.off(name, handler)` removes one. Leave out the handler to remove them all.
- `app.promise(name, filter, timeout = 10000)` resolves with the next matching context, without keeping it from its handlers.
- `attachEmitter(from, to, name = "*")` forwards events to another Emitterware, and `detachEmitter` stops it.

## Your own input source

A provider turns each input into a context, and hands it to `handle`, which emits it and answers once.

```js
import { Provider, createContext } from "@emitterware/core";

class QueueWorker extends Provider {
  receive(job) {
    const ctx = createContext(
      { provider: this.id, protocol: "queue", id: job.id, path: job.name, body: job.data },
      { send: (response) => job.finish(response) }
    );
    return this.handle(ctx);
  }
}

const worker = new QueueWorker({ app, id: "jobs", onError: (err, ctx) => log(err, ctx.path) });
```

`worker.on` adds a handler that runs only for this provider's events, while `app.on` serves every provider.

## Also included

- `Observable` wraps plain data, and emits `change` with a patch for each write, at any depth.
- `Emitter` is a plain emitter, where every handler receives every event.
- `Middleware` composes a list of handlers into one function.

[SPEC.md](https://github.com/collaboratory/emitterware/blob/main/SPEC.md) defines the exact behaviour.
