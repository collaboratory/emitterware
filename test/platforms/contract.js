import { LIMIT } from "./app.js";

const json = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body),
});

/**
 * What a handler and a client can rely on, whatever platform is between them.
 *
 * @param start serves app.js, and resolves with `{ url, close }`. A platform that isn't on
 *   the network also gives a `fetch` and a `WebSocket` that reach it.
 * @param options.isStreaming whether a server hears of a request before all of it was sent
 */
export function describeContract(name, start, { isStreaming = true } = {}) {
  describe(name, () => {
    let platform;
    beforeAll(async () => {
      platform = { fetch, WebSocket, ...(await start()) };
    }, 30_000);
    afterAll(() => platform?.close());

    const request = (path, init) => platform.fetch(platform.url + path, init);
    const text = async (path, init) => (await request(path, init)).text();

    describe("HTTP requests", () => {
      it("are described to their handlers", async () => {
        const response = await request("/echo?a=1&b=2&b=3&c=4?&__proto__=5", {
          headers: { "X-Key": "one" },
        });
        expect(await response.text()).toBe(
          '{"provider":"http","protocol":"http","method":"GET","path":"/echo",' +
            '"query":{"a":"1","b":["2","3"],"c":"4?","__proto__":"5"},' +
            '"body":{},"expectsResponse":true,"key":"one"}'
        );
      });

      it("keep an encoded path as it is", async () => {
        expect((await request("/ech%6F")).status).toBe(404);
      });

      it.each([
        ["JSON", json({ a: [1] }), { a: [1] }],
        ["a form", { method: "POST", body: new URLSearchParams("a=1&b=2&b=3") }, { a: "1", b: ["2", "3"] }],
        ["text", { method: "PUT", body: "héllo" }, "héllo"],
        ["nothing", { method: "DELETE" }, {}],
      ])("bring %s", async (_, init, expected) => {
        expect(JSON.parse(await text("/echo", init)).body).toEqual(expected);
      });

      it("bring bytes", async () => {
        const init = { method: "POST", body: new Uint8Array([1, 0, 255]) };
        const response = await request("/reversed", init);
        expect([...(await response.bytes())]).toEqual([255, 0, 1]);
      });

      it("bring files", async () => {
        const form = new FormData();
        form.set("title", "Notes");
        form.set("file", new File([new Uint8Array([0, 255, 44])], "notes.bin"));
        const response = await request("/upload", { method: "POST", body: form });
        expect(await response.json()).toEqual({ title: "Notes", name: "notes.bin", bytes: [0, 255, 44] });
      });

      it.each([
        ["malformed JSON", json("{nope"), 400, "Invalid JSON body"],
        [
          "a malformed upload",
          { method: "POST", headers: { "content-type": "multipart/form-data" }, body: "x" },
          400,
          "Invalid multipart body",
        ],
        ["a body over the limit", json("1".repeat(LIMIT + 1)), 413, "Payload too large"],
      ])("are refused with %s", async (_, init, status, message) => {
        const response = await request("/echo", init);
        expect([response.status, await response.text()]).toEqual([status, message]);
        expect(await text("/text")).toBe("<p>hi</p>");
      });

      it.runIf(isStreaming)("are refused as soon as they pass the limit, before they end", async () => {
        const body = new ReadableStream({
          start: (controller) => controller.enqueue(new Uint8Array(LIMIT + 1)),
        });
        const response = await request("/echo", { method: "POST", body, duplex: "half" });
        expect([response.status, await response.text()]).toEqual([413, "Payload too large"]);
      });
    });

    describe("HTTP answers", () => {
      it.each([
        ["/text", 200, "text/html; charset=utf-8", "<p>hi</p>"],
        ["/bytes", 200, "application/octet-stream", new Uint8Array([0, 255, 44])],
        ["/finished", 200, "application/json", expect.any(Uint8Array)],
        ["/empty", 204, null, ""],
        ["/not-modified", 304, null, ""],
        ["/missing", 404, "text/html; charset=utf-8", "Not found"],
        ["/fails", 500, "text/html; charset=utf-8", "Internal server error"],
        ["/circular", 500, "text/html; charset=utf-8", "Internal server error"],
        ["/bad-header", 500, "text/html; charset=utf-8", "Internal server error"],
        ["/bad-status", 500, "text/html; charset=utf-8", "Internal server error"],
      ])("to %s are %i with the type %s", async (path, status, type, body) => {
        const response = await request(path);
        expect(response.status).toBe(status);
        expect(response.headers.get("content-type")).toBe(type);
        expect(await (typeof body === "string" ? response.text() : response.bytes())).toEqual(body);
      });

      it("keep each cookie apart", async () => {
        const { headers } = await request("/cookies");
        expect(headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2"]);
        expect(headers.get("x-one")).toBe("1");
      });

      it("have no body for a HEAD request", async () => {
        const response = await request("/text", { method: "HEAD" });
        expect([response.status, await response.text()]).toEqual([200, ""]);
      });

      it("don't wait for what a handler does afterwards, or cut it short", async () => {
        expect(await text("/early")).toBe("answered");
        expect(JSON.parse(await text("/finished"))).not.toContain("http");
        await expect.poll(async () => JSON.parse(await text("/finished"))).toContain("http");
      });
    });

    describe("WebSocket messages", () => {
      const open = [];
      afterEach(() => open.splice(0).forEach((sock) => sock.close()));

      async function connect() {
        const sock = new platform.WebSocket(platform.url.replace("http", "ws"));
        sock.binaryType = "arraybuffer";
        open.push(sock);
        const replies = [];
        sock.addEventListener("message", ({ data }) => replies.push(JSON.parse(data)));
        const closed = new Promise((resolve) => sock.addEventListener("close", resolve));
        await new Promise((resolve, reject) => {
          sock.addEventListener("open", resolve);
          sock.addEventListener("error", reject);
        });
        return { sock, replies, closed };
      }

      /** Sends messages, and resolves with the first `count` replies. */
      async function exchange(messages, count = messages.length) {
        const { sock, replies } = await connect();
        for (const message of messages) sock.send(message);
        await expect.poll(() => replies.length).toBeGreaterThanOrEqual(count);
        return replies;
      }

      it("are described to their handlers", async () => {
        const [reply] = await exchange(['{"id":7,"path":"echo","body":{"a":1}}']);
        expect(reply).toEqual({
          id: 7,
          status: 200,
          body: {
            provider: "websocket",
            protocol: "websocket",
            method: null,
            path: "echo",
            query: {},
            body: { a: 1 },
            expectsResponse: true,
          },
        });
      });

      it("may be binary", async () => {
        const replies = await exchange([new TextEncoder().encode('{"id":1,"path":"text"}')]);
        expect(replies).toEqual([{ id: 1, status: 200, body: "<p>hi</p>" }]);
      });

      it("get one answer each, and none if they don't ask", async () => {
        const replies = await exchange(
          [
            '{"path":"missing"}',
            '{"id":0,"path":"missing"}',
            '{"id":1,"path":"fails"}',
            '{"id":2,"status":200,"body":"unasked"}',
            '{"id":3,"path":"early"}',
            '{"id":4,"path":"text"}',
          ],
          4
        );
        expect(replies.toSorted((a, b) => a.id - b.id)).toEqual([
          { id: 0, status: 404, body: "Not found" },
          { id: 1, status: 500, body: "Internal server error" },
          { id: 3, status: 200, body: "answered" },
          { id: 4, status: 200, body: "<p>hi</p>" },
        ]);
      });

      it.each(["not json", "null", "[]", '{"path":5}'])("are refused as %s", async (message) => {
        expect(await exchange([message, '{"id":1,"path":"text"}'])).toEqual([
          { status: 400, body: "Invalid message" },
          { id: 1, status: 200, body: "<p>hi</p>" },
        ]);
      });

      it("end the connection over the limit", async () => {
        const { sock, closed } = await connect();
        sock.send("1".repeat(LIMIT + 1));
        expect([1006, 1009]).toContain((await closed).code);
        expect(await text("/text")).toBe("<p>hi</p>");
      });

      it("stop when the client leaves", async () => {
        const { sock, closed } = await connect();
        sock.close(1000, "Done");
        expect((await closed).wasClean).toBe(true);
      });

      it("reach a handler that can close the socket itself", async () => {
        const { sock, closed } = await connect();
        sock.send('{"path":"close"}');
        expect(await closed).toMatchObject({ code: 4000, reason: "Asked to" });
      });

      it("share their handlers with HTTP", async () => {
        const [reply] = await exchange(['{"id":1,"path":"transport"}']);
        expect(reply.body).toBe("a socket");
        expect(await text("/transport")).toBe("something else");
      });
    });
  });
}
