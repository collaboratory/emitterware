# Answers and errors

A request gets exactly one answer, whatever your handlers do.

## What the sender gets

| Your handler | The answer |
| --- | --- |
| Returns `{ status, headers, body }`, or some of these | That response |
| Returns anything else | A 200 with it as the body |
| Returns nothing, and neither does any other | A 404 |
| Throws, or returns something that can't be sent | A 500, without the details |

An object with any other key is a body. So `{ status: "active", name: "Jane" }` is sent as data.

## Hear about errors

`onError` receives each error with its context. By default, it logs the error. The sender never sees the details.

```js repl
import { HTTPServer } from "@emitterware/http/node";

const http = new HTTPServer({
  onError(err, ctx) {
    console.log(ctx.path, "failed:", err.message);
    if (err.code === "BUSY") return { status: 503, body: "Try again soon" };
  },
});

http.on("report", () => {
  throw new Error("The database password is hunter2");
});
http.on("busy", () => {
  throw Object.assign(new Error("Too many jobs"), { code: "BUSY" });
});

await http.listen(3000);
```

```output
/report failed: The database password is hunter2
GET /report -> 500 Internal server error
/busy failed: Too many jobs
GET /busy -> 503 Try again soon
```

If `onError` returns something, that is the answer in place of the 500.

## Messages that need no answer

A WebSocket message without an `id` is a notification. Its sender isn't waiting, so it gets an answer only if a handler returns something. That includes errors: `onError` hears about them, and the sender doesn't.

## Answer early

`ctx.respond(result)` answers at once, and the handler can go on working. It returns false if there was an answer already.

```js repl
import { HTTPServer } from "@emitterware/http/node";

const http = new HTTPServer();

http.on("import", async (ctx) => {
  await ctx.respond({ status: 202, body: "Started" });
  console.log("importing");
  console.log("answered again?", await ctx.respond("Done"));
});

await http.listen(3000);
```

```output
importing
answered again? false
POST /import -> 202 Started
```
