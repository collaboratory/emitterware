import { vi } from "vitest";
import WS from "ws";
import { Emitterware } from "@emitterware/core";
import { HTTPServer } from "@emitterware/http/node";
import { WebsocketClient, ifWebsocket } from "../src/index.js";
import { WebsocketServer } from "../src/node.js";

const open = [];
afterEach(async () => {
  for (const peer of open.splice(0).reverse()) await peer.close();
});

async function serve(options = {}) {
  const onError = vi.fn();
  const websocket = new WebsocketServer({ onError, ...options });
  open.push(websocket);
  const { port } = await websocket.listen(0);
  return { websocket, port, onError, url: `ws://localhost:${port}` };
}

async function connect(url, options = {}) {
  const client = new WebsocketClient({ url, ...options });
  open.push(client);
  await client.app.promise("connect");
  return client;
}

/** A client that isn't ours, to send what ours never would. */
async function connectRaw(url) {
  const sock = new WS(url);
  open.push(sock);
  const replies = [];
  sock.on("message", (data) => replies.push(JSON.parse(data)));
  await new Promise((resolve, reject) => sock.on("open", resolve).on("error", reject));
  const replied = (count) => vi.waitFor(() => expect(replies).toHaveLength(count));
  return { sock, replies, replied };
}

describe("WebsocketServer", () => {
  it("should answer a request under its id", async () => {
    const { websocket, url } = await serve();
    websocket.on("books", ({ body }) => ({ found: body.title }));
    const client = await connect(url);
    expect(await client.fetch("books", { title: "Emma" })).toEqual({
      status: 200,
      headers: {},
      body: { found: "Emma" },
    });
  });

  it("should match concurrent requests with their own responses", async () => {
    const { websocket, url } = await serve();
    websocket.on("wait", async ({ body }) => {
      await new Promise((resolve) => setTimeout(resolve, body.ms));
      return body.ms;
    });
    const client = await connect(url);
    const responses = await Promise.all([15, 1, 8].map((ms) => client.fetch("wait", { ms })));
    expect(responses.map(({ body }) => body)).toEqual([15, 1, 8]);
  });

  it("should answer 404 for a request, and nothing for a notification", async () => {
    const { url } = await serve();
    const { sock, replies, replied } = await connectRaw(url);
    sock.send('{"path":"missing"}');
    sock.send('{"path":"missing","id":0}');
    await replied(1);
    expect(replies).toEqual([{ id: 0, status: 404, body: "Not found" }]);
  });

  it("should accept a body in either form", async () => {
    const { websocket, url } = await serve();
    websocket.on("echo", ({ body }) => ({ body }));
    const { sock, replies, replied } = await connectRaw(url);
    sock.send('{"id":1,"path":"echo","title":"Emma"}');
    sock.send('{"id":2,"path":"echo","body":["Emma"]}');
    await replied(2);
    expect(replies.map(({ body }) => body)).toEqual([{ title: "Emma" }, ["Emma"]]);
  });

  it.each(["not json", "null", "[]", "5", '{"path":5}'])(
    "should refuse the message %s and keep serving",
    async (message) => {
      const { websocket, url } = await serve();
      websocket.on("ping", () => "pong");
      const { sock, replies, replied } = await connectRaw(url);
      sock.send(message);
      sock.send('{"id":1,"path":"ping"}');
      await replied(2);
      expect(replies).toEqual([
        { status: 400, body: "Invalid message" },
        { id: 1, status: 200, body: "pong" },
      ]);
    }
  );

  it("should not run anything inherited from Object.prototype", async () => {
    const { url } = await serve();
    const { sock, replies, replied } = await connectRaw(url);
    sock.send('{"id":1,"path":"constructor"}');
    await replied(1);
    expect(replies).toEqual([{ id: 1, status: 404, body: "Not found" }]);
  });

  it("should never answer a response", async () => {
    const { websocket, url } = await serve();
    const handler = vi.fn(() => "answer");
    websocket.on("*", handler);
    const { sock, replies, replied } = await connectRaw(url);
    sock.send('{"id":1,"status":200,"body":"unasked"}');
    sock.send('{"id":2,"path":"ping"}');
    await replied(1);
    expect(replies[0].id).toBe(2);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should survive a frame that breaks the protocol", async () => {
    const { websocket, url } = await serve();
    websocket.on("ping", () => "pong");
    const { sock } = await connectRaw(url);
    const closed = new Promise((resolve) => sock.on("close", resolve));
    sock._socket.write(Buffer.from([0xff, 0xff, 0xff]));
    await closed;
    const client = await connect(url);
    expect((await client.fetch("ping")).body).toBe("pong");
  });

  it("should not report an error when a client leaves before its answer", async () => {
    const { websocket, url, onError } = await serve();
    let finish;
    const handled = new Promise((resolve) => (finish = resolve));
    websocket.on("slow", async (ctx) => {
      ctx.raw().sock.on("close", finish);
      await handled;
      return "too late";
    });
    const { sock } = await connectRaw(url);
    sock.send('{"id":1,"path":"slow"}');
    await vi.waitFor(() => expect(websocket.server.clients.size).toBe(1));
    sock.close();
    await handled;
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(onError).not.toHaveBeenCalled();
  });
});

describe("listen", () => {
  it("should reject when the port is taken, on its own server or a shared one", async () => {
    const { port } = await serve();
    const own = new WebsocketServer();
    await expect(own.listen(port)).rejects.toThrow("EADDRINUSE");
    const http = new HTTPServer();
    new WebsocketServer({ server: http.server });
    await expect(http.listen(port)).rejects.toThrow("EADDRINUSE");
  });
});

describe("WebsocketClient", () => {
  it("should send what a connect handler returns or sets", async () => {
    const { websocket, url } = await serve();
    const init = websocket.app.promise("init");
    const client = new WebsocketClient({ url });
    open.push(client);
    client.on("connect", (ctx) => {
      ctx.response = { path: "init", user: 1 };
    });
    expect((await init).body).toEqual({ user: 1 });
  });

  it("should answer a request from the server", async () => {
    const { websocket, url } = await serve();
    const sockets = [];
    websocket.on("hello", (ctx) => {
      sockets.push(ctx.raw().sock);
      return "hi";
    });
    const client = await connect(url);
    client.on("version", () => "2");
    await client.fetch("hello");
    const reply = new Promise((resolve) => sockets[0].on("message", (data) => resolve(JSON.parse(data))));
    sockets[0].send('{"id":"s1","path":"version"}');
    expect(await reply).toEqual({ id: "s1", status: 200, body: "2" });
  });

  it("should emit an error and a disconnect when it can't connect", async () => {
    const client = new WebsocketClient({ url: "ws://localhost:1/" });
    const [failed] = await Promise.all([client.app.promise("error"), client.app.promise("disconnect")]);
    expect(failed.error).toBeTruthy();
  });

  it("should reject a request that gets no response in time", async () => {
    const { websocket, url } = await serve();
    websocket.on("never", () => new Promise(() => {}));
    const client = await connect(url);
    await expect(client.fetch("never", {}, { timeout: 5 })).rejects.toThrow("Timed out");
    expect(client.app.size()).toBe(0);
  });
});

describe("one application, two transports", () => {
  it("should serve one handler over both, on one port", async () => {
    const app = new Emitterware();
    const http = new HTTPServer({ app });
    open.push(http);
    const websocket = new WebsocketServer({ app, server: http.server });
    open.push(websocket);
    const { port } = await http.listen(0);

    app.on("books", ({ body: { title = "any" } }) => ({ found: title }));
    app.on("transport", [ifWebsocket(() => "a socket"), () => "something else"]);

    const client = await connect(`ws://localhost:${port}`);
    const viaHTTP = async (path) => (await fetch(`http://localhost:${port}/${path}`)).text();
    expect(await viaHTTP("books")).toBe('{"found":"any"}');
    expect((await client.fetch("books", {})).body).toEqual({ found: "any" });
    expect(await viaHTTP("transport")).toBe("something else");
    expect((await client.fetch("transport")).body).toBe("a socket");
  });
});
