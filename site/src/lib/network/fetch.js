import { Buffer } from "buffer/";
import { isLocal, serverAt } from "./ports.js";

const nativeFetch = globalThis.fetch;
const WITHOUT_BODY = [101, 204, 205, 304];

/** A `fetch` whose requests to localhost go to the servers in memory. */
export async function fetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : input);
  if (!isLocal(url)) return nativeFetch(input, init);

  const server = serverAt(url);
  if (!server) {
    throw new TypeError("fetch failed", {
      cause: new Error(`connect ECONNREFUSED 127.0.0.1:${url.port}`),
    });
  }
  const request = new Request(input, init);
  const body = Buffer.from(await request.arrayBuffer());
  const incoming = {
    method: request.method,
    url: url.pathname + url.search,
    headers: { host: url.host, ...Object.fromEntries(request.headers) },
    async *[Symbol.asyncIterator]() {
      if (body.length) yield body;
    },
  };
  return new Promise((resolve) => server.emit("request", incoming, new ServerResponse(resolve)));
}

/** The part of Node's class of this name that the servers use, and that raw handlers may. */
class ServerResponse {
  statusCode = 200;
  headersSent = false;
  #headers = {};
  #chunks = [];
  #send;

  constructor(send) {
    this.#send = send;
  }

  setHeader(name, value) {
    this.#headers[name.toLowerCase()] = value;
    return this;
  }

  writeHead(status, headers = {}) {
    if (this.headersSent) {
      throw Object.assign(
        new Error("Cannot write headers after they are sent to the client"),
        { code: "ERR_HTTP_HEADERS_SENT" }
      );
    }
    if (!Number.isInteger(status) || status < 100 || status > 999) {
      throw Object.assign(new RangeError(`Invalid status code: ${status}`), {
        code: "ERR_HTTP_INVALID_STATUS_CODE",
      });
    }
    for (const [name, value] of Object.entries(headers)) this.setHeader(name, value);
    this.statusCode = status;
    this.headersSent = true;
    return this;
  }

  write(chunk) {
    if (!this.headersSent) this.writeHead(this.statusCode);
    this.#chunks.push(chunk);
    return true;
  }

  end(chunk) {
    if (chunk !== undefined && chunk !== null) this.#chunks.push(chunk);
    if (!this.headersSent) this.writeHead(this.statusCode);
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.#headers)) {
      for (const item of [value].flat()) headers.append(name, item);
    }
    const body = WITHOUT_BODY.includes(this.statusCode) ? null : new Blob(this.#chunks);
    this.#send(new Response(body, { status: this.statusCode, headers }));
    return this;
  }
}
