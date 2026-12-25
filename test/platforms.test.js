import { describeContract } from "./platforms/contract.js";
import { startProcess, startWorker } from "./platforms/start.js";

const script = (name) => new URL(`./platforms/${name}.js`, import.meta.url);

describeContract("Node", () => startProcess("node", script("node")));
describeContract("Bun", () => startProcess("bun", script("bun")));
describeContract("Cloudflare Workers", () => startWorker(script("worker")));

it("a Worker's bindings reach its handlers", async () => {
  const { url, close } = await startWorker(script("worker"), { GREETING: "Hello" });
  try {
    expect(await (await fetch(`${url}/env`)).json()).toEqual({ greeting: "Hello" });
    const sock = new WebSocket(url.replace("http", "ws"));
    const reply = new Promise((resolve) => sock.addEventListener("message", resolve));
    sock.addEventListener("open", () => sock.send('{"id":1,"path":"env"}'));
    expect(JSON.parse((await reply).data).body).toEqual({ greeting: "Hello" });
    sock.close();
  } finally {
    await close();
  }
});
