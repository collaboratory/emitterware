import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import * as httpNode from "@emitterware/http/node";
import * as websocketBun from "@emitterware/websocket/bun";
import * as websocketNode from "@emitterware/websocket/node";
import * as websocketWorkers from "@emitterware/websocket/workers";
import { findExamples } from "../src/lib/docs/examples.js";
import { pages } from "../src/lib/docs/pages.js";
import { examples } from "../src/lib/repl/examples.js";
import { modules } from "../src/lib/repl/modules.js";
import { files } from "../src/lib/repl/types.js";

const site = join(import.meta.dirname, "..");
/** Every entry point. The REPL replaces two of them, whose own exports are checked apart. */
const entries = [
  ...Object.entries(modules),
  ["@emitterware/http/node", httpNode],
  ["@emitterware/websocket/bun", websocketBun],
  ["@emitterware/websocket/node", websocketNode],
  ["@emitterware/websocket/workers", websocketWorkers],
];

/** Fails to compile unless the types declare exactly what the entry point exports. */
function compareExports(name, module) {
  const keys = Object.keys(module).map((key) => `${JSON.stringify(key)}: true`);
  return `import * as entry from "${name}";
export const names: Record<keyof typeof entry, true> = { ${keys.join(", ")} };\n`;
}

/** Compiles every example, and a list of each entry point's exports, in one go. */
it("the types accept every example, and declare every export", { timeout: 30_000 }, async () => {
  // It has to be inside the site, for the compiler to find the packages.
  const directory = await mkdtemp(join(site, "node_modules/types-"));
  const write = (name, text) => writeFile(join(directory, name), text);
  try {
    await write("node.d.ts", files.find(({ path }) => path === "file:///node.d.ts").content);
    for (const { id, code } of examples) await write(`example-${id}.ts`, `${code}\nexport {};`);
    for (const { slug, source } of pages) {
      const found = findExamples(await readFile(join(site, "..", source), "utf8"));
      for (const [i, { code }] of found.entries()) await write(`docs-${slug}-${i}.ts`, `${code}\nexport {};`);
    }
    for (const [i, [name, module]] of entries.entries()) {
      await write(`exports-${i}.ts`, compareExports(name, module));
    }
    const options = { target: "esnext", module: "esnext", moduleResolution: "bundler", strict: false, noEmit: true, types: [] };
    await write("tsconfig.json", JSON.stringify({ compilerOptions: options }));

    const tsc = join(site, "node_modules/typescript/bin/tsc");
    const output = await promisify(execFile)(process.execPath, [tsc, "-p", directory]).then(
      ({ stdout }) => stdout,
      ({ stdout, message }) => stdout || message
    );
    expect(output).toBe("");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
