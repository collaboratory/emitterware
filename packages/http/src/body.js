/** An error in the request itself, which its sender should hear about. */
export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Collects entries into an object. A repeated key becomes an array. */
export function collect(entries) {
  const values = new Map();
  for (const [key, value] of entries) {
    values.set(key, values.has(key) ? [values.get(key), value].flat() : value);
  }
  return Object.fromEntries(values);
}

async function read(request, limit) {
  const tooLarge = () => new RequestError(413, "Payload too large");
  if (Number(request.headers["content-length"]) > limit) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Reads a request into `{ body, files }`, decoded by its content type. */
export async function readBody(request, limit) {
  const contentType = request.headers["content-type"] || "";
  const [type] = contentType.toLowerCase().split(";");
  const raw = await read(request, limit);

  if (!raw.length) return { body: {}, files: {} };
  if (type.endsWith("/json") || type.endsWith("+json")) {
    try {
      return { body: JSON.parse(raw), files: {} };
    } catch {
      throw new RequestError(400, "Invalid JSON body");
    }
  }
  if (type === "application/x-www-form-urlencoded") {
    return { body: collect(new URLSearchParams(raw.toString())), files: {} };
  }
  if (type === "multipart/form-data") {
    try {
      const form = await new Response(raw, {
        headers: { "content-type": contentType },
      }).formData();
      const entries = [...form];
      return {
        body: collect(entries.filter(([, value]) => typeof value === "string")),
        files: collect(entries.filter(([, value]) => typeof value !== "string")),
      };
    } catch {
      throw new RequestError(400, "Invalid multipart body");
    }
  }
  return { body: type.startsWith("text/") ? raw.toString() : raw, files: {} };
}
