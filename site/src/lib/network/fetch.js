import { isLocal, serverAt } from "./ports.js";

const nativeFetch = globalThis.fetch;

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
  if (!server.http) return new Response(null, { status: 426 });

  const request = new Request(input, init);
  // Read whole, because not every browser can stream the body of a `Request`.
  const body = new Uint8Array(await request.arrayBuffer());
  return new Promise((resolve) => {
    server.http.answer(
      {
        url: request.url,
        method: request.method,
        headers: Object.fromEntries(request.headers),
        body: [body],
      },
      {
        raw: () => ({ request }),
        send({ status, headers, content }) {
          const fields = Object.entries(headers).flatMap(([name, value]) =>
            [value].flat().map((item) => [name, item])
          );
          const sent = request.method === "HEAD" ? null : content;
          resolve(new Response(sent, { status, headers: fields }));
        },
      }
    );
  });
}
