import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { startProcess, startWorker } from "../../test/platforms/start.js";

const script = (name) => new URL(`../${name}`, import.meta.url);

it.each([
  ["Node", () => startProcess("node", script("node.js"), { PORT: 0 })],
  ["Bun", () => startProcess("bun", script("bun.js"), { PORT: 0 })],
  ["Cloudflare Workers", () => startWorker(script("worker.js"))],
])("should run on %s as the README says", { timeout: 30_000 }, async (_, start) => {
  const { url, close } = await start();
  try {
    const env = { ...process.env, PORT: new URL(url).port };
    const client = [fileURLToPath(script("client.js"))];
    const { stdout } = await promisify(execFile)(process.execPath, client, { env });
    expect(stdout.trim().split("\n")).toEqual([
      "http      200 { pong: true }",
      "websocket 200 { pong: true }",
      "http      401 Not authorized",
      "http      201 { id: 2, title: 'Persuasion' }",
      "http      200 { books: [ { id: 1, title: 'Emma' }, { id: 2, title: 'Persuasion' } ] }",
      "websocket 200 { books: [ { id: 1, title: 'Emma' }, { id: 2, title: 'Persuasion' } ] }",
      "http      404 <h1>No such page</h1>",
      "websocket 404 Not found",
    ]);
  } finally {
    await close();
  }
});
