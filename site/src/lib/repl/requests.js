/**
 * A request as text is its method, or WS for a WebSocket message, then its path, and then
 * its JSON body if it has one: `POST /books {"title":"Emma"}`.
 */
export function parseRequest(text) {
  const [, method, path, body = ""] = text.match(/^([A-Z]+) (\S+)(?: (.+))?$/s);
  return method === "WS"
    ? { transport: "websocket", method: "GET", path, body }
    : { transport: "http", method, path, body };
}

export function formatRequest({ transport, method, path, body }) {
  return [transport === "websocket" ? "WS" : method, path, body].filter(Boolean).join(" ");
}
