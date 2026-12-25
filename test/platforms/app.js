import { Emitterware } from "@emitterware/core";
import { ifWebsocket } from "@emitterware/websocket";

/** What the contract in contract.js is checked with. It is the same on every platform. */
export function createApp() {
  const app = new Emitterware();
  const finished = [];

  app.on("echo", ({ provider, protocol, method, path, query, headers, body, expectsResponse }) => ({
    body: { provider, protocol, method, path, query, body, expectsResponse, key: headers["x-key"] },
  }));
  app.on("text", () => "<p>hi</p>");
  app.on("bytes", () => new Uint8Array([0, 255, 44]));
  app.on("reversed", ({ body }) => body.toReversed());
  app.on("empty", () => ({ status: 204 }));
  app.on("not-modified", () => ({ status: 304, body: "dropped" }));
  app.on("cookies", () => ({ headers: { "set-cookie": ["a=1; Path=/", "b=2"], "x-one": 1 }, body: "" }));
  app.on("upload", async ({ body, files }) => {
    const bytes = new Uint8Array(await files.file.arrayBuffer());
    return { body: { ...body, name: files.file.name, bytes: [...bytes] } };
  });

  app.on("fails", () => {
    throw new Error("secret");
  });
  app.on("circular", () => {
    const circular = {};
    circular.self = circular;
    return circular;
  });
  app.on("bad-header", () => ({ headers: { "x-bad": "line\nbreak" }, body: "" }));
  app.on("bad-status", () => ({ status: 600 }));

  // Goes on working after it has answered.
  app.on("early", async (ctx) => {
    await ctx.respond("answered");
    await new Promise((resolve) => setTimeout(resolve, 50));
    finished.push(ctx.protocol);
    return "too late";
  });
  app.on("finished", () => ({ body: finished }));

  app.on("transport", [ifWebsocket(() => "a socket"), () => "something else"]);
  app.on("close", (ctx) => ctx.raw().sock.close(4000, "Asked to"));
  return app;
}

export const LIMIT = 1000;
export const options = { app: createApp(), onError: () => {} };
