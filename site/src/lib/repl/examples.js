const setup = `import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";
import { WebsocketServer } from "@emitterware/websocket/node";

const app = new Emitterware();
`;
const listen = `
const http = new HTTPServer({ app });
new WebsocketServer({ app, server: http.server });
await http.listen(3000);
`;

/** Each one runs on its own, here or in Node. `requests` are sent once its code has run. */
export const examples = [
  {
    id: "one-handler",
    title: "One handler, two sources",
    code: `${setup}
app.on("books", (ctx) => ({ books: ["Emma"], via: ctx.protocol }));
${listen}`,
    requests: ["GET /books", "WS books"],
  },
  {
    id: "guards",
    title: "Guards and order",
    code: `${setup}
const books = ["Emma"];

// Added first, so it runs first.
app.on("*", async (ctx, next) => {
  await next();
  console.log(ctx.protocol, ctx.path);
});

// Without next(), nothing after this runs.
app.on("admin/*", async (ctx, next) => {
  if (ctx.body.token !== "let-me-in") {
    return { status: 401, body: "Not authorized" };
  }
  await next();
});

app.on("admin/books", ({ body }) => {
  books.push(body.title);
  return { status: 201, body: { books } };
});
${listen}`,
    requests: [
      'POST /admin/books {"title":"Persuasion"}',
      'POST /admin/books {"title":"Persuasion","token":"let-me-in"}',
      'WS admin/books {"title":"Sanditon","token":"let-me-in"}',
    ],
  },
  {
    id: "errors",
    title: "Errors",
    code: `${setup}
app.on("report", () => {
  throw new Error("The database password is hunter2");
});

app.on("teapot", () => ({ status: 418, body: "Short and stout" }));

// The sender gets a plain 500. Only you see the error itself.
const onError = (err, ctx) => {
  console.error(ctx.path, err);
};

const http = new HTTPServer({ app, onError });
new WebsocketServer({ app, onError, server: http.server });
await http.listen(3000);
`,
    requests: ["GET /report", "WS report", "GET /teapot", "GET /missing"],
  },
  {
    id: "clients",
    title: "Clients",
    code: `import { Emitterware } from "@emitterware/core";
import { HTTPClient } from "@emitterware/http";
import { HTTPServer } from "@emitterware/http/node";
import { WebsocketClient } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/node";

const app = new Emitterware();
app.on("greet", ({ body }) => ({ hello: body.name ?? "stranger" }));
${listen}
const client = new HTTPClient({ baseUrl: "http://localhost:3000" });
const viaHTTP = await client.fetch("/greet", { method: "POST" }, { name: "Jane" });
console.log("http", viaHTTP.status, viaHTTP.body);

const socket = new WebsocketClient({ url: "ws://localhost:3000" });
await socket.app.promise("connect");
const viaSocket = await socket.fetch("greet", { name: "Cassandra" });
console.log("websocket", viaSocket.status, viaSocket.body);
`,
    requests: [],
  },
  {
    id: "push",
    title: "Messages from the server",
    code: `import { WebsocketClient } from "@emitterware/websocket";
import { WebsocketServer } from "@emitterware/websocket/node";

const server = new WebsocketServer();

// raw() is the transport's own socket. Without an id, a message needs no answer.
server.on("subscribe", (ctx) => {
  const { sock } = ctx.raw();
  let price = 100;
  const timer = setInterval(() => {
    price += 1;
    sock.send(JSON.stringify({ path: "price", body: { price } }));
    if (price === 103) clearInterval(timer);
  }, 200);
  return { subscribed: true };
});
await server.listen(3005);

const client = new WebsocketClient({ url: "ws://localhost:3005" });
client.on("price", ({ body }) => console.log("price is", body.price));
await client.app.promise("connect");

const { body } = await client.fetch("subscribe");
console.log(body);
`,
    requests: [],
  },
  {
    id: "queue",
    title: "Your own input source",
    code: `import { Emitterware, Provider, createContext } from "@emitterware/core";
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
  finish: (response) => console.log("job 1", response),
});

// The same handler, over HTTP.
await new HTTPServer({ app }).listen(3000);
`,
    requests: ['POST /resize {"width":640}'],
  },
  {
    id: "observable",
    title: "Observable data",
    code: `import { Observable } from "@emitterware/core";

const cart = new Observable({ items: [{ title: "Emma", count: 1 }], coupon: "" });
cart.on("change", (patch) => console.log("changed", patch));

cart.items[0].count = 2;
cart.items.push({ title: "Persuasion", count: 1 });
cart.coupon = "BATH";
`,
    requests: [],
  },
];

export const findExample = (id) => examples.find((example) => example.id === id);
