import http from "node:http";
import { Writable } from "node:stream";
import { vi } from "vitest";
import { Emitterware } from "@emitterware/core";
import { HTTPClient } from "../src/index.js";

let server;
let baseUrl;
beforeAll(async () => {
  server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const { pathname, search } = new URL(req.url, "http://localhost");
    const send = (type, ...parts) => {
      res.setHeader("content-type", type);
      parts.forEach((part) => res.write(part));
      res.end();
    };
    if (pathname === "/echo") {
      const { method, headers } = req;
      const body = Buffer.concat(chunks).toString();
      return send("application/json", JSON.stringify({ method, search, type: headers["content-type"], key: headers["x-key"], body }));
    }
    if (pathname === "/chunks") return send("text/plain", "one ", "two ", "three");
    if (pathname === "/bad-json") return send("application/json", "{nope");
    if (pathname === "/cut-off") {
      res.writeHead(200, { "content-length": 100 });
      return res.write("partial", () => res.destroy());
    }
    res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "localhost", resolve));
  baseUrl = `http://localhost:${server.address().port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

describe("HTTPClient", () => {
  it("should send the query, headers and data", async () => {
    const client = new HTTPClient({ baseUrl, headers: { "x-key": "default" } });
    const response = await client.fetch("/echo?a=1", { method: "POST", headers: { "x-key": "own" } }, { b: 2 });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      method: "POST",
      search: "?a=1",
      type: "application/json",
      key: "own",
      body: '{"b":2}',
    });
  });

  it("should not declare a content type without a body", async () => {
    const { body } = await new HTTPClient({ baseUrl }).fetch("/echo");
    expect(body.type).toBe(undefined);
  });

  it("should join a body that arrives in parts", async () => {
    const { body } = await new HTTPClient({ baseUrl }).fetch("/chunks");
    expect(body).toBe("one two three");
  });

  it("should return malformed JSON as text", async () => {
    const { body } = await new HTTPClient({ baseUrl }).fetch("/bad-json");
    expect(body).toBe("{nope");
  });

  it("should emit a request's events in order, by name and by id", async () => {
    const app = new Emitterware();
    const events = [];
    app.on("*", (ctx, next, eventName) => {
      events.push(String(eventName));
    });
    const client = new HTTPClient({ app, baseUrl });
    const id = client.request("/chunks");
    await app.promise(id);
    expect(events.slice(0, 3)).toEqual(["status", `status.${id}`, "response"]);
  });

  it.each([
    ["a refused connection", () => ["http://localhost:1/"]],
    ["an invalid URL", () => ["http://"]],
    ["a response that is cut off", () => [`${baseUrl}/cut-off`]],
    ["a timeout", () => [`${baseUrl}/chunks`, { signal: AbortSignal.abort() }]],
  ])("should reject and emit one error for %s", async (_, args) => {
    const client = new HTTPClient();
    const onError = vi.fn();
    const onResponse = vi.fn();
    client.app.on("error", onError);
    client.app.on("response", onResponse);
    await expect(client.fetch(...args())).rejects.toThrow();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onResponse).not.toHaveBeenCalled();
  });

  it("should reject when a status handler aborts", async () => {
    const client = new HTTPClient({ baseUrl });
    client.app.on("status", (ctx) => {
      ctx.abort = true;
    });
    await expect(client.fetch("/chunks")).rejects.toThrow("aborted");
  });

  it("should pipe the body where a status handler asks", async () => {
    const chunks = [];
    const destination = new Writable({
      write(chunk, _, done) {
        chunks.push(chunk);
        done();
      },
    });
    const client = new HTTPClient({ baseUrl });
    client.app.on("status", (ctx) => {
      ctx.pipeTo = destination;
    });
    const response = await client.fetch("/chunks");
    expect(response.body).toBe(null);
    expect(Buffer.concat(chunks).toString()).toBe("one two three");
  });

  it("should not leave handlers behind", async () => {
    const client = new HTTPClient({ baseUrl });
    await client.fetch("/chunks");
    expect(client.app.size()).toBe(0);
  });
});
