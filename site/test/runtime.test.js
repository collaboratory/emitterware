import { examples } from "../src/lib/repl/examples.js";
import { runInRepl, summarize } from "./run-in-repl.js";

const outputs = {
  "one-handler": [
    "listening on 3000",
    'GET /books -> 200 {"books":["Emma"],"via":"http"}',
    'WS books -> 200 {"books":["Emma"],"via":"websocket"}',
  ],
  guards: [
    "listening on 3000",
    "http /admin/books",
    'POST /admin/books {"title":"Persuasion"} -> 401 Not authorized',
    "http /admin/books",
    'POST /admin/books {"title":"Persuasion","token":"let-me-in"} -> 201 {"books":["Emma","Persuasion"]}',
    "websocket admin/books",
    'WS admin/books {"title":"Sanditon","token":"let-me-in"} -> 201 {"books":["Emma","Persuasion","Sanditon"]}',
  ],
  errors: [
    "listening on 3000",
    "error: /report Error: The database password is hunter2",
    "GET /report -> 500 Internal server error",
    "error: report Error: The database password is hunter2",
    "WS report -> 500 Internal server error",
    "GET /teapot -> 418 Short and stout",
    "GET /missing -> 404 Not found",
  ],
  clients: [
    "listening on 3000",
    'http 200 { hello: "Jane" }',
    'websocket 200 { hello: "Cassandra" }',
  ],
  push: [
    "listening on 3005",
    "{ subscribed: true }",
    "price is 101",
    "price is 102",
    "price is 103",
  ],
  queue: [
    'job 1 { status: 200, headers: {}, body: { width: 400, via: "queue" } }',
    "listening on 3000",
    'POST /resize {"width":640} -> 200 {"width":320,"via":"http"}',
  ],
  observable: [
    'changed { items: { 0: { count: 2 } } }',
    'changed { items: { 1: { title: "Persuasion", count: 1 } } }',
    "changed { items: { length: 2 } }",
    'changed { coupon: "BATH" }',
  ],
};

describe("examples", () => {
  it.each(examples)("$id prints what it should", async ({ id, code, requests }) => {
    const events = await runInRepl(code, requests, { settle: id === "push" ? 800 : 30 });
    expect(summarize(events)).toEqual(outputs[id]);
  });
});

describe("runtime", () => {
  const lines = async (...args) => summarize(await runInRepl(...args));

  it("gives the line of an error in the code", async () => {
    expect(await lines(`const a = 1;\n\nthrow new Error("no");`)).toEqual([
      "failed on line 3: Error: no",
    ]);
  });

  it("gives the line of a syntax error", async () => {
    const [line] = await lines("const a = 1;\nconst = 2;");
    expect(line).toMatch(/^failed on line 2: SyntaxError: /);
    expect(line).not.toContain("(2:");
  });

  it("names the modules it has when one is missing", async () => {
    const [line] = await lines(`import fs from "node:fs";\nfs.readFileSync("a");`);
    expect(line).toMatch(/"node:fs" isn't available here.*@emitterware\/core/);
  });

  it("says so when nothing is listening", async () => {
    const requests = ["GET /", "WS a"];
    expect(await lines("", requests)).toEqual([
      "GET / -> No HTTP server is listening",
      "WS a -> No WebSocket server is listening",
    ]);
  });

  it("keeps the rules of the real transports", async () => {
    const code = `
      import { HTTPServer } from "@emitterware/http/node";
      import { WebsocketServer } from "@emitterware/websocket/node";
      const server = new HTTPServer({ bodyLimit: 10 });
      new WebsocketServer({ app: server.app, server: server.server, maxPayload: 100 });
      server.app.on("empty", () => ({ status: 204 }));
      server.app.on("bad", () => ({ status: 42 }));
      await server.listen(3000);
      await new HTTPServer().listen(3000).catch((err) => console.log(err.code));
      await fetch("http://localhost:4000").catch((err) => console.log(err.cause.message));
    `;
    const events = await runInRepl(code, [
      "POST /empty",
      'POST /empty "more than ten"',
      "POST /empty {",
      "POST /bad",
      `WS empty "${"a".repeat(100)}"`,
      "WS empty",
    ]);
    expect(summarize(events)).toEqual([
      "listening on 3000",
      "EADDRINUSE",
      "connect ECONNREFUSED 127.0.0.1:4000",
      "POST /empty -> 204 ",
      'POST /empty "more than ten" -> 413 Payload too large',
      "POST /empty { -> 400 Invalid JSON body",
      "error: RangeError: Invalid status: 42",
      "POST /bad -> 500 Internal server error",
      expect.stringMatching(/^WS empty .* -> The socket closed with 1009$/),
      "WS empty -> 204 null",
    ]);
  });
});
