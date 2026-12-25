import { Emitterware } from "@emitterware/core";
import { ifHTTP } from "@emitterware/http";

/** The application. Nothing here knows which transport a request came from, unless it asks. */
export function createApp() {
  const app = new Emitterware();
  const books = [{ id: 1, title: "Emma" }];

  // Runs first, because it was added first.
  app.on("*", async (ctx, next) => {
    const started = performance.now();
    await next();
    console.log(`${ctx.protocol} ${ctx.path} ${(performance.now() - started).toFixed(1)}ms`);
  });

  app.on("ping", () => ({ pong: true }));

  app.on("books", () => ({ books }));

  app.on("admin/*", async (ctx, next) => {
    if (ctx.headers.authorization !== "Bearer let-me-in") {
      return { status: 401, body: "Not authorized" };
    }
    await next();
  });
  app.on("admin/books", ({ body: { title } }) => {
    if (!title) return { status: 400, body: "A book needs a title" };
    const book = { id: books.length + 1, title };
    books.push(book);
    return { status: 201, body: book };
  });

  // Runs last, for anything that hasn't been answered.
  app.on("*", ifHTTP(() => ({ status: 404, body: "<h1>No such page</h1>" })));

  return app;
}
