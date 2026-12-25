import { Events } from "./events.js";

const FIRST_FREE_PORT = 49152;
const servers = new Map();

/** Emits "listen" with `{ port }` whenever a server starts. */
export const ports = new Events();

/** Takes a port for a server, and returns it. Port 0 takes any that is free. */
export function bind(wanted, server) {
  let port = Number(wanted);
  if (port === 0) {
    port = FIRST_FREE_PORT;
    while (servers.has(port)) port += 1;
  }
  if (servers.has(port)) {
    throw Object.assign(new Error(`listen EADDRINUSE: address already in use 127.0.0.1:${port}`), {
      code: "EADDRINUSE",
      port,
    });
  }
  servers.set(port, server);
  ports.emit("listen", { port });
  return port;
}

export function unbind(port) {
  servers.delete(port);
}

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];
export const isLocal = (url) => LOCAL.includes(url.hostname);

const DEFAULT_PORTS = { "http:": 80, "ws:": 80, "https:": 443, "wss:": 443 };

export function serverAt(url) {
  return servers.get(Number(url.port || DEFAULT_PORTS[url.protocol]));
}

/** The port to use for `transport`, which is "http" or "websocket", if anything serves it. */
export function findPort(transport) {
  const all = [...servers];
  const [port] =
    transport === "websocket"
      ? (all.find(([, server]) => server.acceptSocket) ?? [])
      : // A server that only takes sockets answers HTTP too, but just to refuse it.
        (all.find(([, server]) => !server.acceptSocket) ?? all[0] ?? []);
  return port;
}
