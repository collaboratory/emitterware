import { formatRequest, parseRequest } from "../src/lib/repl/requests.js";

/** Runs code as the REPL does, and returns every event that it would show. */
export async function runInRepl(code, requests = [], { settle = 30 } = {}) {
  // As each run in the browser has its own worker, each one here has its own modules.
  vi.resetModules();
  const { createRuntime } = await import("../src/lib/repl/runtime.js");
  const originals = { ...console };
  const { fetch, WebSocket } = globalThis;
  const events = [];
  try {
    await createRuntime((event) => events.push(event)).run(code, requests.map(parseRequest));
    await new Promise((resolve) => setTimeout(resolve, settle));
  } finally {
    Object.assign(console, originals);
    Object.assign(globalThis, { fetch, WebSocket });
  }
  return events;
}

export const compact = (text) => {
  try {
    return JSON.stringify(JSON.parse(text));
  } catch {
    return text;
  }
};

/** One line for each event, with a response on the line of its request. */
export function summarize(events) {
  const requests = new Map();
  return events.flatMap((event) => {
    if (event.type === "log") return event.level === "log" ? event.text : `${event.level}: ${event.text}`;
    if (event.type === "listening") return `listening on ${event.port}`;
    if (event.type === "error") return `failed on line ${event.line}: ${event.text}`;
    if (event.type === "message") return `message: ${event.text}`;
    if (event.type === "request") {
      requests.set(event.id, formatRequest(event));
      return [];
    }
    return `${requests.get(event.id)} -> ${event.failure ?? `${event.status} ${compact(event.text)}`}`;
  });
}
