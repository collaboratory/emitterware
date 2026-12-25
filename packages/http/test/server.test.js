import net from "node:net";
import { vi } from "vitest";
import { Emitterware } from "@emitterware/core";
import { ifHTTP, ifHTTPMethod } from "../src/index.js";
import { HTTPServer, convertMiddleware } from "../src/node.js";

const servers = [];
async function serve(options = {}) {
  const onError = vi.fn();
  const http = new HTTPServer({ onError, ...options });
  servers.push(http);
  const { port } = await http.listen(0);
  const request = (path, init) => fetch(`http://localhost:${port}${path}`, init);
  return { http, port, request, onError };
}
afterEach(() => Promise.all(servers.splice(0).map((http) => http.close())));

const json = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body),
});

describe("HTTPServer responses", () => {
  it.each([
    ["data", { pong: true }, 200, "application/json", '{"pong":true}'],
    ["a string", "<p>hi</p>", 200, "text/html; charset=utf-8", "<p>hi</p>"],
    ["bytes", new Uint8Array([104, 105]), 200, "application/octet-stream", "hi"],
    ["a status alone", { status: 204 }, 204, null, ""],
    [
      "its own content type",
      { headers: { "Content-Type": "text/plain" }, body: "hi" },
      200,
      "text/plain",
      "hi",
    ],
    [
      "its own content type for data",
      { headers: { "Content-Type": "application/problem+json" }, body: { a: 1 } },
      200,
      "application/problem+json",
      '{"a":1}',
    ],
  ])("should send %s", async (_, result, status, type, text) => {
    const { http, request } = await serve();
    http.on("/test", () => result);
    const response = await request("/test");
    expect(response.status).toBe(status);
    expect(response.headers.get("content-type")).toBe(type);
    expect(await response.text()).toBe(text);
  });

  it("should answer 404 when nothing handles a request", async () => {
    const { request } = await serve();
    expect((await request("/missing")).status).toBe(404);
  });

  it("should answer 500 and keep serving when a handler throws", async () => {
    const { http, request, onError } = await serve();
    http.on("/boom", async () => {
      throw new Error("secret");
    });
    http.on("/ping", () => "pong");
    const response = await request("/boom");
    expect([response.status, await response.text()]).toEqual([500, "Internal server error"]);
    expect(onError.mock.calls[0][0].message).toBe("secret");
    expect(await (await request("/ping")).text()).toBe("pong");
  });

  it("should answer 500 when a response can't be written", async () => {
    const { http, request } = await serve();
    const circular = {};
    circular.self = circular;
    http.on("/body", () => circular);
    http.on("/header", () => ({ headers: { "x-bad": "line\nbreak" }, body: "" }));
    expect((await request("/body")).status).toBe(500);
    expect((await request("/header")).status).toBe(500);
  });
});

describe("HTTPServer requests", () => {
  it("should describe the request to its handlers", async () => {
    const { http, request } = await serve();
    http.on("/echo", ({ provider, protocol, method, path, query }) => ({
      body: { provider, protocol, method, path, query },
    }));
    const response = await request("/echo?a=1&b=2&b=3&c=4?&__proto__=5");
    expect(await response.text()).toBe(
      '{"provider":"http","protocol":"http","method":"GET","path":"/echo",' +
        '"query":{"a":"1","b":["2","3"],"c":"4?","__proto__":"5"}}'
    );
  });

  it.each([
    ["no body", { method: "GET" }, {}],
    ["JSON", json({ a: [1] }), { a: [1] }],
    ["a form", { method: "POST", body: new URLSearchParams("a=1&b=2&b=3") }, { a: "1", b: ["2", "3"] }],
    ["text", { method: "PUT", body: "hello" }, "hello"],
  ])("should read %s", async (_, init, expected) => {
    const { http, request } = await serve();
    http.on("/echo", (ctx) => ({ body: ctx.body }));
    const text = await (await request("/echo", init)).text();
    expect(typeof expected === "string" ? text : JSON.parse(text)).toEqual(expected);
  });

  it("should read an upload", async () => {
    const { http, request } = await serve();
    http.on("/upload", async ({ body, files }) => ({
      body: { ...body, name: files.file.name, bytes: [...(await files.file.bytes())] },
    }));
    const form = new FormData();
    form.set("title", "Notes");
    form.set("file", new File([new Uint8Array([0, 255, 44])], "notes.bin"));
    const response = await request("/upload", { method: "POST", body: form });
    expect(await response.json()).toEqual({ title: "Notes", name: "notes.bin", bytes: [0, 255, 44] });
  });

  it.each([
    ["malformed JSON", json("{nope"), 400],
    ["a malformed upload", { method: "POST", headers: { "content-type": "multipart/form-data" }, body: "x" }, 400],
    ["a body over the limit", json({ text: "x".repeat(200) }), 413],
  ])("should refuse %s without running a handler", async (_, init, status) => {
    const { http, request } = await serve({ bodyLimit: 100 });
    const handler = vi.fn();
    http.on("*", handler);
    expect((await request("/", init)).status).toBe(status);
    expect(handler).not.toHaveBeenCalled();
  });

  /** Sends text as it is, and resolves with the reply once the server ends the connection. */
  const send = (port, text) =>
    new Promise((resolve, reject) => {
      const socket = net.connect(port, "localhost", () => socket.write(text));
      let reply = "";
      socket.on("data", (data) => (reply += data));
      socket.on("close", () => resolve(reply));
      socket.on("error", reject);
    });

  it.each([
    ["declared", "content-length: 1000\r\n\r\n01234567890123456789"],
    ["undeclared", "transfer-encoding: chunked\r\n\r\n14\r\n01234567890123456789\r\n"],
  ])("should end the connection of a body over the limit, %s and unfinished", async (_, body) => {
    const { port } = await serve({ bodyLimit: 10 });
    const reply = await send(port, `POST / HTTP/1.1\r\nhost: localhost\r\n${body}`);
    expect(reply).toMatch(/^HTTP\/1\.1 413 /);
  });

  it("should take the path from the target alone, and the protocol from the server", async () => {
    const { http, port } = await serve();
    http.on("*", ({ protocol, path, query }) => ({ body: [protocol, path, query] }));
    const get = async (target, host) => {
      const reply = await send(port, `GET ${target} HTTP/1.1\r\nhost: ${host}\r\nconnection: close\r\n\r\n`);
      return JSON.parse(reply.split("\r\n\r\n")[1]);
    };
    expect(await get("/a?b=1", "x/admin?")).toEqual(["http", "/a", { b: "1" }]);
    expect(await get("https://elsewhere:1/a?b=1", "localhost")).toEqual(["http", "/a", { b: "1" }]);
    expect(await get("//a", "localhost")).toEqual(["http", "//a", {}]);
    expect((await get("ftp://elsewhere/a", "localhost"))[0]).toBe("http");
  });
});

describe("HTTPServer handlers", () => {
  it("should run a guard before what it protects, and keep the handler's response", async () => {
    const { http, request } = await serve();
    http.on("/protected/*", async (ctx, next) => {
      if (ctx.headers.authorization !== "yes") return { status: 401, body: "Not authorized" };
      await next();
    });
    http.on("/protected/profile", () => ({ name: "Ada" }));
    expect((await request("/protected/profile")).status).toBe(401);
    const response = await request("/protected/profile", { headers: { authorization: "yes" } });
    expect(await response.json()).toEqual({ name: "Ada" });
  });

  it("should remove a handler", async () => {
    const { http, request } = await serve();
    const handler = () => "found";
    http.on("/test", handler);
    http.off("/test", handler);
    expect((await request("/test")).status).toBe(404);
  });

  it("should restrict a handler to HTTP, or to one method", async () => {
    const app = new Emitterware();
    const { request } = await serve({ app });
    app.on("test", [ifHTTPMethod("GET", () => "got"), ifHTTP(() => "other")]);
    expect(await (await request("/test")).text()).toBe("got");
    expect(await (await request("/test", { method: "DELETE" })).text()).toBe("other");
    const elsewhere = { protocol: "websocket" };
    expect(await app.emit("test", elsewhere)).toBe(undefined);
  });

  it("should adapt plain (req, res) handlers", async () => {
    const { http, request } = await serve();
    http.on("*", convertMiddleware([
      (req, res) => res.setHeader("x-seen", req.url),
      (req, res) => req.url === "/raw" && res.end("raw"),
    ]));
    http.on("/next", () => "next");
    const raw = await request("/raw");
    expect([raw.headers.get("x-seen"), await raw.text()]).toEqual(["/raw", "raw"]);
    expect(await (await request("/next")).text()).toBe("next");
  });

  it("should reject listen() when the port is taken", async () => {
    const { port } = await serve();
    await expect(new HTTPServer().listen(port)).rejects.toThrow("EADDRINUSE");
  });
});
