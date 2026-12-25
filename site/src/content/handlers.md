# Handlers and order

A handler is a function of `(ctx, next, eventName)`. What it returns is the response.

## Add handlers

`app.on(name, handler)` adds a handler for an event. The name of the event is the request's path.

| Name | Covers |
| --- | --- |
| `books` | `books` and `/books` |
| `admin/*` | Every event that starts with `admin/`, but not `admin` |
| `*` | Every event |

`app.on` serves every source. To serve only one, use the source's own `on`, such as `http.on("health", …)`.

## Handlers run in the order you add them

Each handler decides whether the next one runs, by calling `next()`. So a guard comes first, and a fallback comes last. Wildcards follow the same rule.

```js repl
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";

const app = new Emitterware();

app.on("admin/*", async (ctx, next) => {
  if (ctx.body.token !== "let-me-in") return { status: 401, body: "Not authorized" };
  ctx.user = "Jane";
  await next();
});

app.on("admin/books", (ctx) => ({ owner: ctx.user }));

app.on("*", (ctx) => ({ status: 404, body: `Nothing at ${ctx.path}` }));

await new HTTPServer({ app }).listen(3000);
```

```output
POST /admin/books -> 401 Not authorized
POST /admin/books {"token":"let-me-in"} -> 200 {"owner":"Jane"}
GET /missing -> 404 Nothing at /missing
```

The guard adds `ctx.user` for the handlers after it. It doesn't have to return their response: a handler that returns nothing keeps the value from further in.

To place a handler before others that are already there, give it a lower priority, as in `app.on("*", handler, -1)`. The default is 0.

## Do something afterwards

Code after `await next()` runs once the rest of the chain is done.

```js repl
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";

const app = new Emitterware();

app.on("*", async (ctx, next) => {
  console.log("start", ctx.path);
  await next();
  console.log("end", ctx.path);
});

app.on("books", () => {
  console.log("find books");
  return { books: ["Emma"] };
});

await new HTTPServer({ app }).listen(3000);
```

```output
start /books
find books
end /books
GET /books -> 200 {"books":["Emma"]}
```

Call `next()` once at most. A second call rejects.

The [specification](/docs/specification#events) has the exact rules, and lists every field of `ctx`.
