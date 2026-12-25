import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const start = (script, env) => {
  const child = spawn(process.execPath, [fileURLToPath(new URL(`../${script}`, import.meta.url))], {
    env: { ...process.env, ...env },
  });
  let output = "";
  child.stdout.on("data", (data) => (output += data));
  child.stderr.on("data", (data) => (output += data));
  const exit = new Promise((resolve) => child.on("exit", (code) => resolve({ code, output })));
  return { child, exit };
};

it("should run as the README says", async () => {
  const server = start("server.js", { PORT: 0 });
  const port = await new Promise((resolve, reject) => {
    server.child.stdout.on("data", (data) => {
      const match = String(data).match(/http:\/\/localhost:(\d+)/);
      if (match) resolve(match[1]);
    });
    server.exit.then(({ output }) => reject(new Error(output)));
  });

  const { code, output } = await start("client.js", { PORT: port }).exit;
  server.child.kill();
  expect(output.trim().split("\n")).toEqual([
    "http      200 { pong: true }",
    "websocket 200 { pong: true }",
    "http      401 Not authorized",
    "http      201 { id: 2, title: 'Persuasion' }",
    "http      200 { books: [ { id: 1, title: 'Emma' }, { id: 2, title: 'Persuasion' } ] }",
    "websocket 200 { books: [ { id: 1, title: 'Emma' }, { id: 2, title: 'Persuasion' } ] }",
    "http      404 <h1>No such page</h1>",
    "websocket 404 Not found",
  ]);
  expect(code).toBe(0);
});
