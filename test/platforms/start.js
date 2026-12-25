import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { build } from "vite";

const require = createRequire(import.meta.url);
const executables = { node: process.execPath, bun: require.resolve("bun/bin/bun.exe") };

/** Starts a script that prints its URL. Resolves with `{ url, close }`. */
export async function startProcess(runtime, script, env = {}) {
  const child = spawn(executables[runtime], [fileURLToPath(script)], {
    env: { ...process.env, ...env },
  });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  let output = "";
  const url = await new Promise((resolve, reject) => {
    const read = (data) => {
      output += data;
      const [found] = output.match(/http:\/\/localhost:\d+/) ?? [];
      if (found) resolve(found);
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    exited.then(() => reject(new Error(output)));
  });
  return {
    url,
    async close() {
      child.kill();
      await exited;
    },
  };
}

/** From before Workers had any of Node's modules, so a Worker that needs one can't start. */
const COMPATIBILITY_DATE = "2024-01-01";

/** Runs a Worker in workerd, the runtime of Cloudflare Workers. */
export async function startWorker(script, bindings = {}) {
  const { output } = await build({
    configFile: false,
    logLevel: "error",
    ssr: { noExternal: true, target: "webworker" },
    build: { ssr: fileURLToPath(script), write: false },
  });
  const miniflare = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: output[0].code,
      compatibilityDate: COMPATIBILITY_DATE,
      bindings,
    })
  );
  const url = String(await miniflare.ready).replace(/\/$/, "");
  return { url, close: () => miniflare.dispose() };
}
