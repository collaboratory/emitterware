import { createContext } from "@emitterware/core";

const OPEN = 1;
const INVALID = { status: 400, headers: {}, body: "Invalid message" };

/**
 * Reads one frame. A message with a path is a request. A message without one is a
 * response, and is never answered, or two peers could answer each other forever.
 */
function parse(data) {
  let message;
  try {
    message = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
  } catch {
    return { kind: "invalid" };
  }
  if (message === null || typeof message !== "object" || Array.isArray(message)) {
    return { kind: "invalid" };
  }
  const { id, path, ...rest } = message;
  if (typeof path === "string") {
    // `{ id, path, ...fields }` is the short form of `{ id, path, body }`.
    return { kind: "request", id, path, body: "body" in rest ? rest.body : rest };
  }
  if (path !== undefined) return { kind: "invalid" };
  const { status = 200, headers = {}, body = null } = rest;
  return { kind: "response", id, response: { status, headers, body } };
}

function formatResponse(id, { status, headers, body }) {
  const message = { id, status, body };
  if (Object.keys(headers).length) message.headers = headers;
  return JSON.stringify(message);
}

/**
 * Handles one frame from a peer: a request goes to the provider's handlers, and a response
 * to `onResponse`.
 */
export function receive(provider, sock, data, { headers, env, onResponse = () => {} } = {}) {
  const message = parse(data);
  if (message.kind === "request") return handleRequest(provider, sock, message, { headers, env });
  if (message.kind === "response") return onResponse(message);
  if (sock.readyState === OPEN) sock.send(formatResponse(undefined, INVALID));
}

/** The provider answers a request that has an id, or whose handler returns something. */
function handleRequest(provider, sock, { id, path, body }, { headers = {}, env = {} }) {
  const ctx = createContext(
    {
      provider: provider.id,
      protocol: "websocket",
      id: id ?? null,
      path,
      headers,
      body,
      env,
      expectsResponse: id !== undefined && id !== null,
      raw: () => ({ sock }),
    },
    {
      send: (response) => {
        const message = formatResponse(id, response);
        // The peer may leave while a handler runs, which is not an error.
        if (sock.readyState === OPEN) sock.send(message);
      },
    }
  );
  return provider.handle(ctx);
}
