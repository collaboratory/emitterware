import { transform } from "sucrase";
import { WebSocket, fetch, findPort, ports } from "../network/index.js";
import { formatError, formatLog } from "./inspect.js";
import { modules } from "./modules.js";

const FILE = "repl.ts";
const HEADER_LINES = 2; // What the Function constructor puts before the code.
const AsyncFunction = (async () => {}).constructor;

function require(name) {
  if (!Object.hasOwn(modules, name)) {
    const available = Object.keys(modules).filter((key) => key.split("/").length === 2);
    throw new Error(`"${name}" isn't available here. You can import ${available.join(", ")}.`);
  }
  return { __esModule: true, ...modules[name] };
}

/**
 * Runs code from the editor, and sends requests to the servers it starts. Everything that
 * happens is passed to `post`. See worker.js, which gives it a thread of its own.
 *
 * It takes over the global console, `fetch` and `WebSocket`, so create one for each thread.
 */
export function createRuntime(post) {
  for (const level of ["debug", "log", "info", "warn", "error"]) {
    console[level] = (...values) => {
      post({ type: "log", level, text: formatLog(values) });
    };
  }
  Object.assign(globalThis, { fetch, WebSocket });
  ports.on("listen", ({ port }) => post({ type: "listening", port }));

  const fail = (error) => post({ type: "error", text: describe(error), line: findLine(error) });
  const send = createSender(post);

  return {
    fail,
    send,
    async run(code, requests = []) {
      try {
        const compiled = transform(code, { transforms: ["typescript", "imports"], filePath: FILE });
        const body = `${compiled.code}\n//# sourceURL=${FILE}`;
        const module = { exports: {} };
        const main = new AsyncFunction("require", "module", "exports", "process", body);
        await main(require, module, module.exports, { env: {} });
      } catch (error) {
        fail(error);
        return;
      }
      for (const request of requests) await send(request);
    },
  };
}

/** Sends `{ transport, method, path, body }`, whose body is JSON text or empty. */
function createSender(post) {
  let nextId = 1;
  let connection = null;
  const waiting = new Map();

  function connect() {
    const socket = new WebSocket(`ws://localhost:${findPort("websocket")}`);
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.path === undefined && waiting.has(message.id)) waiting.get(message.id)(message);
      else post({ type: "message", text: data });
    });
    socket.addEventListener("close", ({ code }) => {
      connection = null;
      for (const answer of waiting.values()) answer({ failure: `The socket closed with ${code}` });
      waiting.clear();
    });
    return new Promise((resolve) => socket.addEventListener("open", () => resolve(socket)));
  }

  const transports = {
    async http(id, { method, path, body }) {
      const response = await fetch(`http://localhost:${findPort("http")}${path}`, {
        method,
        body: body || undefined,
        headers: body ? { "content-type": "application/json" } : {},
      });
      const text = await response.text();
      const isJSON = response.headers.get("content-type")?.includes("json");
      return { status: response.status, body: isJSON ? JSON.parse(text) : text };
    },
    async websocket(id, { path, body }) {
      connection ??= connect();
      const socket = await connection;
      const answer = new Promise((resolve) => waiting.set(id, resolve));
      socket.send(JSON.stringify({ id, path, body: body ? JSON.parse(body) : undefined }));
      const { failure, status, body: result } = await answer;
      waiting.delete(id);
      if (failure) throw new Error(failure);
      return { status, body: result };
    },
  };

  return async function send(request) {
    const id = nextId++;
    post({ type: "request", id, ...request });
    const started = performance.now();
    try {
      if (findPort(request.transport) === undefined) {
        const kind = request.transport === "http" ? "HTTP" : "WebSocket";
        throw new Error(`No ${kind} server is listening`);
      }
      const { status, body } = await transports[request.transport](id, request);
      const text = typeof body === "string" ? body : JSON.stringify(body, null, 2);
      post({ type: "response", id, status, text, ms: performance.now() - started });
    } catch (error) {
      post({ type: "response", id, failure: error.message });
    }
  };
}

/** Sucrase puts the file and position in its messages, but the position is shown apart. */
function describe(error) {
  if (!(error instanceof Error)) return formatLog([error]);
  if (!error.loc) return formatError(error);
  return `SyntaxError: ${error.message.replace(/^Error transforming [^:]+: /, "").replace(/ \(\d+:\d+\)$/, "")}`;
}

/** The line of the user's code that threw, if the error passed through it. */
function findLine(error) {
  if (error?.loc) return error.loc.line;
  const [, line] = String(error?.stack).match(new RegExp(`${FILE}:(\\d+)`)) ?? [];
  return line && Number(line) - HEADER_LINES;
}
