import { fileURLToPath } from "node:url";

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const packages = file("../../packages/");
const replacements = {
  "node:http": file("../src/lib/network/node-http.js"),
  "node:https": file("../src/lib/network/node-http.js"),
  "node:crypto": file("../src/lib/network/node-crypto.js"),
  ws: file("../src/lib/network/ws.js"),
};

/**
 * Lets the servers in `packages/` run in a browser. Only what they import from Node, and
 * from "ws", is replaced, by a network in memory. The rest of their source is untouched.
 */
export function inMemoryNetwork() {
  return {
    name: "emitterware:in-memory-network",
    enforce: "pre",
    // Vite resolves Node's own modules before it asks plugins, so this rewrites the imports.
    transform(code, id) {
      if (!id.startsWith(packages)) return;
      const replaced = code.replace(/^(import .* from )"([^"]+)";$/gm, (statement, start, source) =>
        Object.hasOwn(replacements, source)
          ? `${start}${JSON.stringify(replacements[source])};`
          : statement
      );
      return { code: replaced, map: null };
    },
  };
}
