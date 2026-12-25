# Add an input source

HTTP and WebSocket are two sources. A queue, a timer or a serial port can be another, and your handlers stay as they are.

## Extend Provider

A provider turns each input into a context, and passes it to `handle`. That emits the event and answers once, by calling `send`.

```js repl
import { Emitterware, Provider, createContext } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";

class QueueWorker extends Provider {
  receive(job) {
    const ctx = createContext(
      { provider: this.id, protocol: "queue", id: job.id, path: job.name, body: job.data },
      { send: (response) => job.finish(response) }
    );
    return this.handle(ctx);
  }
}

const app = new Emitterware();
app.on("resize", ({ body, protocol }) => ({ width: body.width / 2, via: protocol }));

const worker = new QueueWorker({ app, id: "jobs" });
await worker.receive({
  id: 1,
  name: "resize",
  data: { width: 800 },
  finish: ({ status, body }) => console.log("job 1:", status, body),
});

await new HTTPServer({ app }).listen(3000);
```

```output
job 1: 200 { width: 400, via: "queue" }
POST /resize {"width":640} -> 200 {"width":320,"via":"http"}
```

## What you give createContext

The first argument has the request's fields. Leave out what your source doesn't have, and the context has a default for it.

- `path` is the event's name.
- `expectsResponse` is true by default. Set it to false for an input that nobody waits on.
- `raw` is a function that returns the source's own objects, for a handler that needs them.

The second has `send(response)`, which delivers `{ status, headers, body }`. If it can't, it must throw or reject. Then the error goes to `onError`, and `send` is called once more with a 500.

## What you get

- `worker.on(name, handler)` adds a handler for this source only.
- `ctx.provider` is the `id`, so a shared handler can tell its sources apart.
- `handle` never rejects. An error in a handler can't end the process.
